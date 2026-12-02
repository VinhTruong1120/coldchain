#!/usr/bin/env python3
"""Test TC01-TC15 cho Cold Chain.
Thiet bi ESP32 duoc mo phong bang cong Python y het logic sketch.ino (loc 5 mau,
hysteresis, rise 2C/10s, cmd/ack, LWT, netDown). Node-RED that chay trong Docker,
broker = mosquitto local (cong 1884). Ket qua doc tu /data/events.log cua Node-RED.
Dung: python3 tests/run_tests.py [--long]   (--long: TC15 chay 15 phut)
"""
import json, math, subprocess, sys, threading, time
import paho.mqtt.client as mqtt

P = "dacn/cc28-7351/truck01"
T_RISE_WIN = 10.0
results = []


class Esp:
    def __init__(self):
        self.sensor = 4.0           # nhiet do DS18B20 gia lap
        self.sim_fault = False
        self.net_down = False
        self.state = "NORMAL"
        self.main_on, self.backup_on, self.muted, self.force_backup = True, False, False, False
        self.buf, self.prev, self.last = [], None, None
        self.t_rise = -99.0
        self.t_pub = -99.0
        self.sensor_fault = False
        self.relay = True
        self.led_blue = False
        self.buzzer_allowed = False
        self.connected = False
        self.c = None
        self.log = []
        self.t0 = time.time()

    # ---- MQTT ----
    def connect(self):
        c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, "esp32-sim")
        c.will_set(f"{P}/lwt", "offline", 1, True)
        c.on_message = self.on_msg
        c.connect("localhost", 1884, 60)
        c.loop_start()
        c.publish(f"{P}/lwt", "online", 1, True)
        c.subscribe(f"{P}/cmd")
        self.c, self.connected = c, True

    def drop(self):                       # mat mang dot ngot -> broker phat LWT
        self.net_down = True
        self.c.loop_stop()
        self.c._sock.close() if self.c._sock else None  # ngat TCP khong gui DISCONNECT
        self.connected = False

    def restore(self):
        self.net_down = False
        self.connect()

    def online(self):
        return (not self.net_down) and self.connected

    def pub(self, topic, obj):
        if self.online():
            self.c.publish(topic, json.dumps(obj))

    def event(self, typ, t):
        d = {"type": typ}
        if t is not None and not math.isnan(t):
            d["temp"] = t
        self.pub(f"{P}/event", d)

    def on_msg(self, c, u, m):
        d = json.loads(m.payload)
        old = self.main_on
        if "mute" in d: self.muted = bool(d["mute"])
        if "backup" in d: self.force_backup = bool(d["backup"])
        if "main" in d: self.main_on = bool(d["main"])
        if old and not self.main_on: self.event("MAIN_COOLING_OFF", self.last)
        if not old and self.main_on: self.event("MAIN_COOLING_ON", self.last)
        self.pub(f"{P}/ack", {"id": d.get("id", 0), "ok": True, "main": self.main_on,
                              "backup": self.force_backup, "mute": self.muted})

    # ---- logic y het sketch.ino ----
    def filtered(self, v):
        self.buf.append(v); self.buf = self.buf[-5:]
        return sum(self.buf) / len(self.buf)

    def update_state(self, t, rise):
        old = self.state
        if self.state == "NORMAL":
            if t > 8 or rise >= 2: self.state = "ALARM"
            elif t > 7: self.state = "WARNING"
        elif self.state == "WARNING":
            if t > 8 or rise >= 2: self.state = "ALARM"
            elif t < 6: self.state = "NORMAL"
        else:
            if t < 6 and not self.force_backup: self.state = "NORMAL"
        if self.state != old:
            if self.state == "ALARM": self.muted = False
            self.event(self.state, t)

    def tick(self):                       # moi 1 giay
        now = time.time() - self.t0
        raw = -127.0 if self.sim_fault else self.sensor
        if raw > -100:
            if self.sensor_fault:
                self.sensor_fault = False; self.event("SENSOR_OK", raw)
            t = self.filtered(raw)
            self.last = t
            if self.prev is None: self.prev = t
            rise = t - self.prev
            if now - self.t_rise >= T_RISE_WIN:
                self.t_rise, self.prev = now, t
            self.update_state(t, rise)
        else:
            if not self.sensor_fault:
                self.sensor_fault = True; self.event("SENSOR_FAULT", None)
        if now - self.t_pub >= 3 and self.online() and self.last is not None:
            self.t_pub = now
            self.pub(f"{P}/telemetry", {"temp": round(self.last, 1), "state": self.state,
                     "main": self.main_on, "backup": self.backup_on,
                     "alarm": self.state == "ALARM" and not self.muted,
                     "sensor_ok": not self.sensor_fault})
        self.backup_on = self.state == "ALARM" or self.force_backup
        self.relay = self.main_on
        self.led_blue = self.backup_on
        self.buzzer_allowed = self.state == "ALARM" and not self.muted


esp = Esp()
stop = False


def runner():
    while not stop:
        esp.tick(); time.sleep(1)


def settle(temp, secs=8):
    esp.sensor = temp
    time.sleep(secs)


def nr_log():
    return subprocess.run(["docker", "exec", "nodered", "sh", "-c", "cat /data/events.log 2>/dev/null"],
                          capture_output=True, text=True).stdout


def clear_log():
    subprocess.run(["docker", "exec", "nodered", "sh", "-c", ": > /data/events.log"])


def has(rule, since=0):
    return any(f"| {rule} |" in l for l in nr_log().splitlines()[since:])


def count():
    return len(nr_log().splitlines())


def tc(no, name, cond, detail=""):
    results.append((no, name, bool(cond), detail))
    print(f"TC{no} {'PASS' if cond else 'FAIL'} - {name} {detail}", flush=True)


def reset_esp():
    esp.sensor = 4.0; esp.buf = []; esp.prev = None; esp.state = "NORMAL"
    esp.force_backup = False; esp.main_on = True; esp.muted = False; esp.sim_fault = False
    time.sleep(8)


def main():
    long_run = "--long" in sys.argv
    esp.connect()
    threading.Thread(target=runner, daemon=True).start()
    clear_log()
    time.sleep(6)

    # TC01 4C -> NORMAL, khong coi
    settle(4.0, 8)
    tc("01", "4C -> NORMAL, khong coi", esp.state == "NORMAL" and not esp.buzzer_allowed)

    # TC06 telemetry moi 3s
    got = []
    sub = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, "tc-sub")
    sub.on_message = lambda c, u, m: got.append(time.time())
    sub.connect("localhost", 1884); sub.subscribe(f"{P}/telemetry"); sub.loop_start()
    time.sleep(16); sub.loop_stop()
    gaps = [b - a for a, b in zip(got, got[1:])]
    tc("06", "Telemetry moi 3s", len(got) >= 4 and all(2.5 <= g <= 3.6 for g in gaps),
       f"(nhan {len(got)} goi, khoang cach {[round(g,1) for g in gaps]})")

    # TC02 7.5C -> WARNING
    # tang tu tu (moi buoc <=1C/10s) de khong kich hoat luat tang nhanh; nhay bac 4->7.5C se vao ALARM
    settle(5.0, 12); settle(6.0, 12); settle(7.0, 12); settle(7.5, 14)
    tc("02", "7.5C -> WARNING (LED do nhay)", esp.state == "WARNING")

    # TC03 9C -> ALARM, LED xanh + coi
    settle(9.0, 8)
    tc("03", "9C -> ALARM, LED xanh + coi", esp.state == "ALARM" and esp.led_blue and esp.buzzer_allowed)

    # TC09 R1 > 8C 3 mau (da giu 9C >= 9s)
    since = count()
    time.sleep(6)
    tc("09", "R1 >8C 3 mau -> R1_OVER_TEMP, backup bat", has("R1_OVER_TEMP") and esp.force_backup and esp.backup_on)

    # TC07 tat coi -> CMD_ACK
    since = count()
    inject_ui("btn_mute")
    time.sleep(3)
    tc("07", "Tat coi -> coi tat, CMD_ACK", (not esp.buzzer_allowed) and has("CMD_ACK", since) and esp.backup_on)

    # TC04 ve 5C -> NORMAL (R1 tat lenh -> ALARM thoat)
    settle(5.0, 18)
    tc("04", "Ve 5C -> NORMAL (hysteresis)", esp.state == "NORMAL")

    # TC10 R1 < 6C 3 mau
    tc(10, "R1 <6C 3 mau -> R1_RECOVERED", has("R1_RECOVERED") and not esp.force_backup)
    reset_esp()

    # TC05 tang >=2C/10s -> ALARM (4 -> 7)
    settle(4.0, 12)
    esp.t_rise = time.time() - esp.t0  # bat dau cua so 10s tu bay gio
    esp.prev = esp.last
    esp.sensor = 7.0
    st = []
    for _ in range(9):
        time.sleep(1); st.append(esp.state)
    tc("05", "Tang >=2C/10s (4->7C) -> ALARM", "ALARM" in st, f"(trang thai: {st})")
    reset_esp()

    # TC08 ep bat backup -> LED xanh + CMD_ACK
    since = count()
    inject_ui("btn_bk_on"); time.sleep(3)
    tc("08", "Ep bat backup -> LED xanh, CMD_ACK", esp.led_blue and has("CMD_ACK", since))
    inject_ui("btn_bk_off"); time.sleep(3)

    # TC11 may lanh chinh hong
    since = count()
    inject_ui("btn_main_off"); time.sleep(3)
    tc(11, "May lanh chinh hong -> relay tat, MAIN_COOLING_OFF",
       (not esp.relay) and has("DEVICE_MAIN_COOLING_OFF", since))
    inject_ui("btn_main_on"); time.sleep(3)

    # TC12 loi cam bien
    since = count()
    esp.sim_fault = True; time.sleep(5)
    tc(12, "Loi cam bien -> SENSOR_FAULT", esp.sensor_fault and has("DEVICE_SENSOR_FAULT", since))
    esp.sim_fault = False; time.sleep(3)

    # TC13 mat mang
    since = count()
    esp.sensor = 9.0
    esp.drop()
    time.sleep(2)
    for _ in range(10):  # esp van tu xu ly
        time.sleep(1)
    local_ok = esp.state == "ALARM" and esp.backup_on
    time.sleep(24)   # tong >30s khong co telemetry
    tc(13, "Mat mang -> ESP32 tu bat backup, R2_NO_SIGNAL", local_ok and has("R2_NO_SIGNAL", since))

    # TC14 lenh khi mat mang -> timeout 5s
    since = count()
    inject_ui("btn_mute"); time.sleep(7)
    tc(14, "Lenh khi mat mang -> R4_CMD_TIMEOUT sau 5s", has("R4_CMD_TIMEOUT", since))
    esp.sensor = 4.0
    esp.restore(); time.sleep(8)
    tc("13b", "Bam lai -> DEVICE_ONLINE", has("DEVICE_ONLINE", since))

    # TC15 chay lien tuc
    dur = 900 if long_run else 90
    t_end = time.time() + dur
    n_tele = 0
    sub2 = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, "tc-sub2")
    last = [time.time()]; maxgap = [0.0]
    def cb(c, u, m):
        now = time.time(); maxgap[0] = max(maxgap[0], now - last[0]); last[0] = now
    sub2.on_message = cb; sub2.connect("localhost", 1884); sub2.subscribe(f"{P}/telemetry"); sub2.loop_start()
    esp.sensor = 5.0
    time.sleep(dur); sub2.loop_stop()
    tc(15, f"Chay lien tuc {dur//60 if dur>=60 else dur} {'phut' if dur>=60 else 'giay'} khong rot ket noi",
       maxgap[0] < 10, f"(khoang cach lon nhat giua 2 goi: {maxgap[0]:.1f}s)")

    global stop
    stop = True
    print("\n=== EVENTS.LOG ===")
    print(nr_log())
    json.dump([{"tc": r[0], "name": r[1], "pass": r[2], "detail": r[3]} for r in results],
              open("tests/results.json", "w"), ensure_ascii=False, indent=1)
    open("tests/events.log", "w").write(nr_log())
    print("\nTONG:", sum(r[2] for r in results), "/", len(results), "dat")


def inject_ui(node_id):
    """Mo phong bam nut dashboard: dung Node-RED admin API khong co endpoint bam nut,
    nen goi thang socket.io cua dashboard."""
    subprocess.run(["python3", "tests/press_button.py", node_id], check=True)


if __name__ == "__main__":
    main()
