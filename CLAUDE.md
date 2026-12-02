# Cold Chain Monitoring – Đồ án IoT (Đề tài 28)

Tài liệu bàn giao cho Claude Code. Đọc hết file này trước khi sửa code.

## 1. Đề tài

**Giám sát chuỗi cung ứng lạnh (Cold Chain) trên xe tải vận chuyển** vắc xin / thực phẩm đông lạnh.

- Giám sát nhiệt độ thùng lạnh và vị trí xe theo thời gian thực.
- Nhiệt độ tăng đột ngột hoặc vượt ngưỡng: tự bật máy làm mát dự phòng và cảnh báo tài xế.
- Phạm vi chốt: 1 xe (`truck01`), hàng vắc xin (dải an toàn 2–8°C).
- **Làm hoàn toàn bằng mô phỏng**: Wokwi (ESP32) + Node-RED. Không có phần cứng thật.
- Đề gốc: ESP32 → MQTT → Node-RED → Adafruit IO. Adafruit IO là tùy chọn (đã có node, đang tắt).

## 2. Cấu trúc thư mục

```
coldchain/
├── CLAUDE.md                 # file này
├── wokwi/
│   ├── sketch.ino            # firmware ESP32 V2
│   ├── diagram.json          # mạch Wokwi (có 2 nút mô phỏng sự cố)
│   └── libraries.txt         # PubSubClient, OneWire, DallasTemperature, ArduinoJson
├── node-red/
│   └── flows.json            # flow V2: 4 rule, event log, dashboard, worldmap, Adafruit IO (tắt)
└── docs/
    ├── Bao_cao_tuan_6-13_ColdChain.xlsx   # báo cáo tiến độ 8 tab, tuần 6–13
    ├── T6_03_so_do_4_tang.png             # sơ đồ 4 tầng V1
    └── T12_so_do_4_tang_final.png         # sơ đồ 4 tầng final (V2)
```

## 3. Kiến trúc 4 tầng

| Tầng | Thành phần |
|---|---|
| 1. Thiết bị (Wokwi) | ESP32, DS18B20, relay (máy lạnh chính), LED xanh dương (máy nén dự phòng, thay động cơ DC vì Wokwi không có), buzzer (còi cabin), LED đỏ (đèn cảnh báo), nút vàng (lỗi cảm biến), nút xám (mất mạng) |
| 2. Mạng | WiFi `Wokwi-GUEST`, MQTT broker công cộng `broker.hivemq.com:1883` (dự phòng `broker.emqx.io`) |
| 3. Middleware | Node-RED: R1 ngưỡng, R2 watchdog/LWT, R3 GPS theo lịch, R4 timeout lệnh, event log |
| 4. Ứng dụng | Node-RED Dashboard (`/ui`, nhóm Tài xế + Nhân viên), Worldmap (`/worldmap`), Adafruit IO (tùy chọn) |

Lý do dùng broker công cộng: Wokwi bản miễn phí không kết nối được broker trong mạng LAN.

## 4. Chân GPIO (ESP32)

| Chân | Thiết bị |
|---|---|
| D4 | DS18B20 DQ (điện trở kéo lên 4.7kΩ lên 3V3) |
| D26 | Relay IN – máy lạnh chính (`RELAY_ON = HIGH`) |
| D27 | LED xanh dương – máy nén dự phòng |
| D25 | Buzzer (dùng `tone()`) |
| D2 | LED đỏ – đèn cảnh báo |
| D15 | Nút vàng – mô phỏng lỗi cảm biến (INPUT_PULLUP, nối GND) |
| D13 | Nút xám – mô phỏng mất mạng (INPUT_PULLUP, nối GND) |

## 5. MQTT topic map

Prefix: `dacn/cc28-7351/truck01` (mã riêng để không trùng nhóm khác trên broker công cộng). **Phải giống nhau ở sketch.ino và flows.json.** Đổi prefix thì đổi ở cả hai nơi (trong flows.json có nhiều chỗ: node mqtt in và các function).

| Topic | Hướng | Payload |
|---|---|---|
| `/telemetry` | ESP32 → | `{"temp":4.5,"state":"NORMAL","main":true,"backup":false,"alarm":false,"sensor_ok":true}` mỗi 3s |
| `/event` | ESP32 → | `{"type":"ALARM|WARNING|NORMAL|SENSOR_FAULT|SENSOR_OK|MAIN_COOLING_OFF|MAIN_COOLING_ON","temp":8.6}` |
| `/ack` | ESP32 → | `{"id":3,"ok":true,"main":true,"backup":true,"mute":false}` |
| `/lwt` | ESP32/broker → | `online` / `offline` (QoS 1, retain) |
| `/cmd` | → ESP32 | `{"id":3,"mute":1}` / `{"id":4,"backup":1}` / `{"id":5,"main":0}` |
| `/gps` | Node-RED → | `{"lat":10.77,"lon":106.70}` |

## 6. Firmware (wokwi/sketch.ino)

- Đọc DS18B20 mỗi 1s, lọc trung bình trượt 5 mẫu, `CAL_OFFSET` hiệu chỉnh. Giá trị -127 = lỗi cảm biến, bỏ mẫu, giữ trạng thái cũ.
- State machine `NORMAL / WARNING / ALARM`, hysteresis: WARNING > 7°C, ALARM > 8°C hoặc tăng ≥ 2°C trong 10s, về NORMAL khi < 6°C.
- ALARM: bật máy nén dự phòng, còi kêu ngắt quãng, LED đỏ sáng. Lệnh `mute` chỉ tắt còi, dự phòng vẫn chạy.
- **Logic an toàn chạy tại ESP32**, không phụ thuộc Node-RED: mất mạng vẫn tự bật dự phòng.
- Reconnect MQTT không chặn, thử lại mỗi 5s. LWT `offline`.
- Mỗi lệnh `/cmd` → trả `/ack` có cùng `id`.
- Nút vàng: bật/tắt giả lập lỗi cảm biến (đèn đỏ nháy nhanh, publish `SENSOR_FAULT`).
- Nút xám: bật/tắt giả lập mất mạng (`WiFi.disconnect`), ESP32 vẫn điều khiển tại chỗ.

## 7. Node-RED (node-red/flows.json)

Palette cần cài: `node-red-dashboard`, `node-red-contrib-web-worldmap`. Chạy bằng Docker:

```bash
docker run -d -p 1880:1880 -v node_red_data:/data --name nodered nodered/node-red
```

| Rule | Loại | Logic |
|---|---|---|
| R1 | Ngưỡng | 3 mẫu liên tiếp > 8°C → gửi `{backup:1}`; 3 mẫu < 6°C → gửi `{backup:0}`. Dùng biến context `forced` để không gửi lặp |
| R2 | Trạng thái | Node `trigger` 30s (extend) không có telemetry → `R2_NO_SIGNAL`; topic `/lwt` = offline → `R2_DEVICE_OFFLINE` |
| R3 | Lịch | Inject mỗi 5s, tọa độ tuyến TP.HCM → Long An, publish `/gps` + worldmap |
| R4 | Timeout | Mọi lệnh đi qua node `fn_cmd` (gán `id`, lưu `flow.pending`). Delay 5s → `fn_timeout`: chưa có ACK → `R4_CMD_TIMEOUT`. `fn_ack` xóa pending, log `CMD_ACK` kèm độ trễ ms |

- Event log: node `fn_log` gom log mọi rule → file `/data/events.log` (append) + debug + `ui_text` + `ui_toast`.
- Dashboard tab "Cold Chain": nhóm **Tài xế** (gauge, trạng thái, nút Tắt còi), nhóm **Nhân viên giám sát** (đồ thị, sự kiện gần nhất, Ép bật / Tắt dự phòng, Mô phỏng máy lạnh chính hỏng / Bật lại).
- Adafruit IO: node `out_aio` đang **disabled**. Muốn bật: sửa `YOUR_AIO_USERNAME` trong `fn_aio_t` và `fn_aio_g`, điền username + AIO key vào broker `brk_aio`, tạo feed `temperature` và `location`, bật node. Đã có delay 1 tin/10s để không vượt giới hạn gói free.

Xem log: `docker exec nodered cat /data/events.log`

## 8. Trạng thái hiện tại

| Hạng mục | Trạng thái |
|---|---|
| flows.json V2 | Đã load thử trên Node-RED, không lỗi; mọi function qua kiểm tra cú pháp; logic cmd/ack/timeout đã test bằng script |
| sketch.ino V2 | **Chưa biên dịch thử.** Cần chạy trên Wokwi để xác nhận |
| diagram.json V2 | Tên chân nút `btnS:1.r` / `btnN:1.r` **chưa kiểm tra** trên Wokwi. Sai thì nối tay: nút vàng D15–GND, nút xám D13–GND |
| Tuần 6–9 | V1 đã chạy được trên Wokwi (`MQTT connected`). Chưa xác nhận đủ ảnh minh chứng |
| HiveMQ Web Client | Từng báo "Not connected". Thay thế: dùng Node-RED debug làm minh chứng pub/sub, hoặc MQTTX Web (`wss://broker.hivemq.com:8884/mqtt`) |
| Tuần 10–13 | Code và kế hoạch xong; chưa chạy, chưa có minh chứng |

## 9. Tiến độ tuần (môn học, 6h/SV/tuần, nhóm giả định 3 SV)

| Tuần | Mục tiêu | Deliverable bắt buộc |
|---|---|---|
| 6 | Khởi động & chốt scope | Problem statement, BOM, sơ đồ 4 tầng, phân công |
| 7 | Simulation sensing/actuator | Link Wokwi, circuit, ảnh/video test I/O |
| 8 | Firmware + MQTT | Source V1, test matrix, topic map, log pub/sub |
| 9 | Middleware/Automation | flows.json, ≥2 rule, event log |
| 10 | Application & đủ 4 tầng | Dashboard, ảnh/video 4 tầng, command/alert |
| 11 | Kịch bản bất thường & E2E | ≥1 abnormal scenario, test evidence, demo E2E nháp |
| 12 | System test & tối ưu | Test report, kiến trúc final, source, flow, video nháp |
| 13 | Hoàn thiện | Regression, video demo, báo cáo kỹ thuật, slide, rehearsal Q&A |

Báo cáo Excel `docs/Bao_cao_tuan_6-13_ColdChain.xlsx`: mỗi tab có bảng task (cột "Cách kiểm tra hoàn thành"), bảng kiểm tra 4 tầng, tổng kết. Ô nền vàng do nhóm tự điền. Tiến độ % tự tính theo số task "Hoàn thành". Cột "Đạt?" đang là kết quả **dự kiến**, phải sửa theo thực tế.

## 10. Kịch bản bất thường (tuần 11)

1. **Máy lạnh chính hỏng**: nút dashboard → relay tắt, `MAIN_COOLING_OFF`; kéo > 8°C → R1 bật dự phòng.
2. **Lỗi cảm biến**: nút vàng → `SENSOR_FAULT`, đèn đỏ nháy nhanh, dashboard `⚠ LỖI CẢM BIẾN`.
3. **Mất mạng**: nút xám → ESP32 tự xử lý; Node-RED `R2_NO_SIGNAL` / `R2_DEVICE_OFFLINE`; bấm lại → `DEVICE_ONLINE`.
4. **Lệnh timeout**: đang mất mạng, bấm Tắt còi → 5s sau `R4_CMD_TIMEOUT`.
5. **Tăng đột ngột**: 4 → 7°C trong < 10s → ALARM.

## 11. Test case (tuần 12)

| TC | Nội dung | Kỳ vọng |
|---|---|---|
| 01 | 4°C | NORMAL, không còi |
| 02 | 7.5°C | WARNING, LED đỏ nháy |
| 03 | 9°C | ALARM, LED xanh + còi |
| 04 | Về 5°C | NORMAL (hysteresis) |
| 05 | Tăng ≥2°C/10s | ALARM |
| 06 | Telemetry | Node-RED nhận mỗi 3s |
| 07 | Tắt còi | Còi tắt, `CMD_ACK` |
| 08 | Ép bật dự phòng | LED xanh sáng, `CMD_ACK` |
| 09 | R1 > 8°C 3 mẫu | `R1_OVER_TEMP`, dự phòng bật |
| 10 | R1 < 6°C 3 mẫu | `R1_RECOVERED` |
| 11 | Máy lạnh chính hỏng | Relay tắt, `MAIN_COOLING_OFF` |
| 12 | Lỗi cảm biến | `SENSOR_FAULT`, dashboard cảnh báo |
| 13 | Mất mạng | ESP32 tự xử lý, `R2_NO_SIGNAL` |
| 14 | Lệnh khi mất mạng | `R4_CMD_TIMEOUT` sau 5s |
| 15 | Chạy liên tục 15 phút | Không rớt kết nối lâu |

## 12. Việc tiếp theo cho Claude Code

1. Biên dịch `wokwi/sketch.ino` (arduino-cli, core esp32) và sửa lỗi nếu có. Có thể `tone()` lệch theo phiên bản core.
2. Kiểm tra `diagram.json` hợp lệ với Wokwi (tên chân pushbutton).
3. Viết báo cáo kỹ thuật (Markdown) theo dàn ý: bài toán → mục tiêu/phạm vi → kiến trúc 4 tầng → từng tầng → 4 rule → kịch bản bất thường → kết quả test → hạn chế/hướng phát triển.
4. Dàn ý slide 10–12 trang theo cùng thứ tự.
5. Bộ câu hỏi Q&A (mục 13) để mỗi SV giải thích được 4 tầng.
6. Không mở rộng scope (tuần 12 yêu cầu đóng băng scope). Không thêm tính năng mới ngoài sửa lỗi.

## 13. Q&A rehearsal

1. Vì sao hysteresis 6°C/8°C? Tránh relay bật/tắt liên tục quanh ngưỡng.
2. Vì sao ESP32 tự xử lý, không chờ Node-RED? Mất mạng vẫn bảo vệ hàng.
3. LWT là gì? Broker tự báo `offline` khi thiết bị rớt đột ngột.
4. Vì sao R1 cần 3 mẫu? Chống báo giả do nhiễu một mẫu.
5. ACK + timeout để làm gì? Biết lệnh có thật sự tới thiết bị.
6. Vì sao topic có `cc28-7351`? Broker công cộng, tránh trùng nhóm khác.
7. Lọc 5 mẫu đánh đổi gì? Bớt nhiễu nhưng phát hiện chậm vài giây.
8. -127°C nghĩa là gì? DS18B20 mất kết nối, firmware bỏ mẫu.
9. Uplink/downlink là topic nào? telemetry/event/ack/lwt lên, cmd xuống.
10. Hạn chế? Broker công cộng không bảo mật, không xác thực; GPS mô phỏng; LED thay động cơ DC.

## 14. Quy ước

- Người dùng muốn nội dung trả lời trực tiếp trong chat để tự review và copy, **không tạo file .docx**.
- Ngôn ngữ trao đổi: tiếng Việt.
- Broker công cộng: không gửi dữ liệu thật hoặc nhạy cảm.
