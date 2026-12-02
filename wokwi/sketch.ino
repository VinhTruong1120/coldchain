// Cold Chain Monitoring - ESP32 (Wokwi) - V2
// V2: ACK cho moi lenh, 2 nut mo phong su co (loi cam bien, mat mang)
#include <WiFi.h>
#include <PubSubClient.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <ArduinoJson.h>

#define PIN_DS18B20    4
#define PIN_RELAY      26   // may lanh chinh
#define PIN_BACKUP     27   // may nen du phong (LED xanh duong)
#define PIN_BUZZER     25   // coi cabin
#define PIN_LED        2    // den canh bao (LED do)
#define PIN_BTN_SENSOR 15   // nut vang: mo phong loi cam bien
#define PIN_BTN_NET    13   // nut xam: mo phong mat mang
#define RELAY_ON       HIGH

const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASS = "";
const char* MQTT_HOST = "broker.hivemq.com";   // du phong: broker.emqx.io
#define TOPIC_PREFIX "dacn/cc28-7351/truck01"

const String T_TELE = String(TOPIC_PREFIX) + "/telemetry";
const String T_EVT  = String(TOPIC_PREFIX) + "/event";
const String T_CMD  = String(TOPIC_PREFIX) + "/cmd";
const String T_LWT  = String(TOPIC_PREFIX) + "/lwt";
const String T_ACK  = String(TOPIC_PREFIX) + "/ack";

const float TEMP_WARN = 7.0, TEMP_HIGH = 8.0, TEMP_OK = 6.0;  // hysteresis
const float RISE_LIMIT = 2.0;                                 // tang >= 2 do C trong 10 giay
const float CAL_OFFSET = 0.0;                                 // hieu chinh cam bien

enum State { NORMAL, WARNING, ALARM };
State state = NORMAL;
const char* stateName(State s) { return s == ALARM ? "ALARM" : s == WARNING ? "WARNING" : "NORMAL"; }

OneWire ow(PIN_DS18B20);
DallasTemperature ds(&ow);
WiFiClient wifi;
PubSubClient mqtt(wifi);

float buf[5]; int bi = 0; bool filled = false;
float prevTemp = NAN, lastTemp = NAN;
bool mainOn = true, backupOn = false, muted = false, forceBackup = false, buzzing = false;
bool simSensorFault = false, sensorFault = false, netDown = false;
int lastBtnS = HIGH, lastBtnN = HIGH;
unsigned long tRead = 0, tPub = 0, tRise = 0, tMqtt = 0;

bool online() { return !netDown && mqtt.connected(); }

float filtered(float v) {                  // trung binh truot 5 mau
  buf[bi] = v; bi = (bi + 1) % 5; if (bi == 0) filled = true;
  int n = filled ? 5 : bi; float s = 0;
  for (int i = 0; i < n; i++) s += buf[i];
  return s / n;
}

void publishEvent(const char* type, float t) {
  if (!online()) return;
  StaticJsonDocument<128> d; d["type"] = type; if (!isnan(t)) d["temp"] = t;
  char out[128]; serializeJson(d, out); mqtt.publish(T_EVT.c_str(), out);
}

void onMsg(char* topic, byte* p, unsigned int len) {
  StaticJsonDocument<160> d;
  if (deserializeJson(d, p, len)) { Serial.println("CMD loi JSON"); return; }
  bool oldMain = mainOn;
  if (d.containsKey("mute"))   muted = d["mute"];
  if (d.containsKey("backup")) forceBackup = d["backup"];
  if (d.containsKey("main"))   mainOn = d["main"];
  long id = d["id"] | 0;
  Serial.printf("CMD nhan (id=%ld): mute=%d backup=%d main=%d\n", id, muted, forceBackup, mainOn);
  if (oldMain && !mainOn) publishEvent("MAIN_COOLING_OFF", lastTemp);
  if (!oldMain && mainOn) publishEvent("MAIN_COOLING_ON", lastTemp);
  // ACK: bao Node-RED lenh da duoc thuc hien
  StaticJsonDocument<160> a;
  a["id"] = id; a["ok"] = true;
  a["main"] = mainOn; a["backup"] = forceBackup; a["mute"] = muted;
  char out[160]; serializeJson(a, out); mqtt.publish(T_ACK.c_str(), out);
}

void mqttReconnect() {                      // khong chan loop
  if (mqtt.connected() || millis() - tMqtt < 5000) return;
  tMqtt = millis();
  Serial.println("Dang ket noi MQTT...");
  String id = "esp32-cc28-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  if (mqtt.connect(id.c_str(), nullptr, nullptr, T_LWT.c_str(), 1, true, "offline")) {
    mqtt.publish(T_LWT.c_str(), "online", true);
    mqtt.subscribe(T_CMD.c_str());
    Serial.println("MQTT connected");
  } else {
    Serial.printf("MQTT loi rc=%d, thu lai sau 5s\n", mqtt.state());
  }
}

void checkButtons() {                       // nut nhan -> doi trang thai mo phong
  int bs = digitalRead(PIN_BTN_SENSOR), bn = digitalRead(PIN_BTN_NET);
  if (bs == LOW && lastBtnS == HIGH) {
    simSensorFault = !simSensorFault;
    Serial.printf(">> Mo phong loi cam bien: %s\n", simSensorFault ? "BAT" : "TAT");
  }
  if (bn == LOW && lastBtnN == HIGH) {
    netDown = !netDown;
    Serial.printf(">> Mo phong mat mang: %s\n", netDown ? "BAT (ESP32 van tu dieu khien tai cho)" : "TAT");
    if (netDown) WiFi.disconnect(true);      // mat ket noi dot ngot -> broker phat LWT offline
    else WiFi.begin(WIFI_SSID, WIFI_PASS, 6);
  }
  lastBtnS = bs; lastBtnN = bn;
}

void updateState(float t, float rise) {
  State old = state;
  switch (state) {
    case NORMAL:  if (t > TEMP_HIGH || rise >= RISE_LIMIT) state = ALARM;
                  else if (t > TEMP_WARN) state = WARNING; break;
    case WARNING: if (t > TEMP_HIGH || rise >= RISE_LIMIT) state = ALARM;
                  else if (t < TEMP_OK) state = NORMAL; break;
    case ALARM:   if (t < TEMP_OK && !forceBackup) state = NORMAL; break;
  }
  if (state != old) {
    if (state == ALARM) muted = false;
    Serial.printf("STATE -> %s (%.1f C)\n", stateName(state), t);
    publishEvent(stateName(state), t);
  }
}

void applyOutputs() {
  backupOn = (state == ALARM) || forceBackup;
  digitalWrite(PIN_RELAY, mainOn ? RELAY_ON : !RELAY_ON);
  digitalWrite(PIN_BACKUP, backupOn);
  // loi cam bien: den do nhay nhanh de bao tai xe
  digitalWrite(PIN_LED, sensorFault ? (millis() / 150) % 2 :
               state == ALARM ? HIGH : state == WARNING ? (millis() / 500) % 2 : LOW);
  bool want = (state == ALARM) && !muted && ((millis() / 400) % 2);
  if (want && !buzzing)  { tone(PIN_BUZZER, 2000); buzzing = true; }
  if (!want && buzzing)  { noTone(PIN_BUZZER);     buzzing = false; }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RELAY, OUTPUT); pinMode(PIN_BACKUP, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT); pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BTN_SENSOR, INPUT_PULLUP); pinMode(PIN_BTN_NET, INPUT_PULLUP);
  ds.begin(); ds.setResolution(10);
  Serial.println("Cold Chain V2 - khoi dong");
  WiFi.begin(WIFI_SSID, WIFI_PASS, 6);
  mqtt.setServer(MQTT_HOST, 1883);
  mqtt.setCallback(onMsg);
}

void loop() {
  checkButtons();
  if (!netDown && WiFi.status() == WL_CONNECTED) { mqttReconnect(); mqtt.loop(); }

  if (millis() - tRead >= 1000) {
    tRead = millis();
    ds.requestTemperatures();
    float raw = simSensorFault ? -127.0 : ds.getTempCByIndex(0);
    if (raw > -100) {
      if (sensorFault) { sensorFault = false; Serial.println("DS18B20 hoat dong lai"); publishEvent("SENSOR_OK", raw); }
      float t = filtered(raw + CAL_OFFSET);
      lastTemp = t;
      if (isnan(prevTemp)) prevTemp = t;
      float rise = t - prevTemp;
      if (millis() - tRise >= 10000) { tRise = millis(); prevTemp = t; }
      updateState(t, rise);
      Serial.printf("Temp: %.1f C | %s | main=%d | backup=%d | coi=%d%s\n", t, stateName(state),
                    mainOn, backupOn, (state == ALARM && !muted), netDown ? " | OFFLINE" : "");
    } else {
      Serial.println("DS18B20 loi (-127) - bo qua mau, giu trang thai cu");
      if (!sensorFault) { sensorFault = true; publishEvent("SENSOR_FAULT", NAN); }
    }

    if (millis() - tPub >= 3000 && online() && !isnan(lastTemp)) {
      tPub = millis();
      StaticJsonDocument<192> d;
      d["temp"] = round(lastTemp * 10) / 10.0;
      d["state"] = stateName(state);
      d["main"] = mainOn; d["backup"] = backupOn;
      d["alarm"] = (state == ALARM && !muted);
      d["sensor_ok"] = !sensorFault;
      char out[192]; serializeJson(d, out);
      mqtt.publish(T_TELE.c_str(), out);
    }
  }
  applyOutputs();
}
