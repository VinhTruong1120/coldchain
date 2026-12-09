# Hệ thống Giám sát Chuỗi cung ứng lạnh (Cold Chain) trên Xe tải Vận chuyển

**Đồ án học phần Internet of Things – Đề tài 28**  
Trường Đại học Công Thương TP. Hồ Chí Minh – Khoa Công nghệ Thông tin (HK I, 2026–2027)

- **WebApp Demo trực tuyến (PWA):** https://coldchain.accesswear.me  
- **Màn hình Tài xế (điện thoại):** `https://coldchain.accesswear.me/#driver=truck01`

---

## Nhóm thực hiện

| STT | Họ và tên | MSSV |
| :---: | :--- | :---: |
| 1 | Trương Hoàng Phước Vinh | 2001231043 |
| 2 | Đinh Xuân Hoàng | 2033230095 |
| 3 | Dương Trọng Nguyên | 2001215990 |

---

## 1. Tổng quan bài toán & Kiến trúc 4 tầng

Hệ thống giám sát nhiệt độ thùng lạnh (dải an toàn chuẩn vắc xin **2–8 °C**, cho phép đổi ngưỡng linh hoạt từ web) và vị trí xe theo thời gian thực. Khi nhiệt độ vượt ngưỡng hoặc tăng đột ngột, **ESP32 tự xử lý tại chỗ** (kích hoạt máy nén dự phòng, còi cabin, đèn cảnh báo ngay cả khi mất mạng) và đồng bộ trạng thái về trung tâm điều phối.

| Tầng | Thành phần | Vai trò |
| :--- | :--- | :--- |
| **1. Thiết bị (Sensing & Actuator)** | Vietduino ESP32 (WROOM-32E), DS18B20 (IO4), Relay máy lạnh chính (IO26), MOSFET máy nén dự phòng (IO27), Còi (IO25), LED đỏ (IO2) | Đo nhiệt độ mỗi 1 s, lọc trung bình trượt 5 mẫu, máy trạng thái `NORMAL / WARNING / ALARM` có hysteresis (6°C / 8°C) và luật tăng nhanh; hỗ trợ cả mạch thật V6 và mô phỏng Wokwi. |
| **2. Mạng (Network)** | WiFi + MQTT Broker `broker.hivemq.com` (TCP `:1883`, WSS `:8884`; dự phòng `broker.emqx.io`) | Truyền tin Pub/Sub hai chiều (uplink telemetry/event/ack/lwt và downlink cmd), giữ LWT `offline` (QoS 1, retain). Hỗ trợ thêm USB Web Serial & WiFi AP cấu hình. |
| **3. Middleware (Automation)** | Node-RED (Docker `:1880`) | Chạy **4 luật tự động (R1–R4)**: ngưỡng 3 mẫu chống nhiễu, Watchdog 30 s + LWT, mô phỏng GPS 5 s, quản lý lệnh `id` + ACK + Timeout 5 s, và ghi Event Log (`/data/events.log`). |
| **4. Ứng dụng (Application)** | WebApp PWA (`coldchain.accesswear.me`) & Node-RED Dashboard (`/ui`, `/worldmap`) | Giao diện Tài xế (cài như app điện thoại) + Dashboard Điều phối (bản đồ vệ tinh Esri, đồ thị, nhật ký sự kiện, điều khiển & đổi ngưỡng từ xa). |

### Sơ đồ kiến trúc 4 tầng
![Sơ đồ kiến trúc 4 tầng](docs/T12_so_do_4_tang_final.png)

### Sơ đồ lắp mạch thật Vietduino ESP32 (V6)
![Sơ đồ lắp mạch thật V6](docs/V6_so_do_lap_mach_ESP32.jpg)

---

## 2. Cấu trúc thư mục

```text
coldchain/
├── wokwi/                      # Firmware ESP32 & sơ đồ mô phỏng Wokwi
│   ├── sketch.ino              # Firmware đọc DS18B20, lọc 5 mẫu, hysteresis, MQTT, ACK
│   ├── diagram.json            # Mạch Wokwi kèm 2 nút mô phỏng lỗi cảm biến & mất mạng
│   └── libraries.txt           # Danh sách thư viện Arduino
├── node-red/
│   └── flows.json              # Flow Node-RED: 4 rules (R1–R4), Event Log, Dashboard, Worldmap
├── webapp/                     # WebApp PWA triển khai tại https://coldchain.accesswear.me
│   ├── index.html              # Dashboard nhân viên + màn hình tài xế + kết nối USB/WiFi
│   ├── manifest.webmanifest    # Cấu hình cài đặt PWA trên điện thoại
│   ├── sw.js                   # Service Worker
│   └── HUONG_DAN_DEPLOY.txt    # Hướng dẫn deploy lên Netlify / GitHub Pages
├── tests/                      # Bộ kiểm thử tự động TC01–TC15
│   ├── run_tests.py            # Script chạy 16 bước kiểm thử qua Node-RED Docker
│   ├── results.json            # Kết quả kiểm thử: 16/16 PASS
│   └── events.log              # Log sự kiện thu được khi kiểm thử
├── docs/                       # Tài liệu tiến độ, BOM và sơ đồ kiến trúc/mạch
│   ├── Bao_cao_tuan_6-14_ColdChain_DeTai28.xlsx
│   ├── Bao_gia_linh_kien_ColdChain.xlsx
│   ├── T12_so_do_4_tang_final.png
│   └── V6_so_do_lap_mach_ESP32.jpg
└── report/                     # Báo cáo kỹ thuật, slide thuyết trình và kịch bản demo
    ├── Bao_cao_do_an_ColdChain.docx
    ├── Do_an_IoT_ColdChain.pptx
    └── Kich_ban_thuyet_trinh.md
```

---

## 3. MQTT Topic Map

Tiền tố kênh: `dacn/cc28-7351/truck01`

| Topic | Hướng | Chu kỳ / Cấu hình | Payload mẫu |
| :--- | :---: | :---: | :--- |
| `/telemetry` | ESP32 → | 3 giây | `{"temp":4.5,"state":"NORMAL","main":true,"backup":false,"alarm":false,"sensor_ok":true}` |
| `/event` | ESP32 → | Khi đổi trạng thái | `{"type":"ALARM\|WARNING\|NORMAL\|SENSOR_FAULT\|MAIN_COOLING_OFF","temp":8.6}` |
| `/ack` | ESP32 → | Theo từng lệnh | `{"id":3,"ok":true,"main":true,"backup":true,"mute":false}` |
| `/lwt` | Broker → | QoS 1, retain | `online` / `offline` |
| `/cmd` | → ESP32 | Downlink | `{"id":3,"mute":1}` / `{"id":4,"backup":1}` / `{"id":5,"main":0}` |
| `/gps` | Node-RED → | 5 giây | `{"lat":10.77,"lon":106.70}` |

---

## 4. Bốn luật tự động hóa trong Node-RED (`node-red/flows.json`)

- **R1 – Ngưỡng chống nhiễu:** Đếm 3 mẫu liên tiếp `> 8°C` mới gửi `{backup: 1}`; 3 mẫu `< 6°C` mới gửi `{backup: 0}` (dùng biến context `forced` để tránh spam lệnh).
- **R2 – Giám sát mất mạng 2 lớp:** Watchdog `trigger` 30 s không có telemetry → `R2_NO_SIGNAL`; LWT `offline` từ broker → `R2_DEVICE_OFFLINE`.
- **R3 – Mô phỏng GPS:** Inject mỗi 5 s cập nhật tuyến TP.HCM → Long An lên `/gps` và `/worldmap`.
- **R4 – Xác nhận lệnh & Timeout:** Mọi lệnh qua `fn_cmd` được gán `id` và lưu `flow.pending`; quá 5 s chưa có `/ack` → `R4_CMD_TIMEOUT`; nhận `/ack` → ghi `CMD_ACK` kèm độ trễ (ms).

---

## 5. Hướng dẫn chạy nhanh

### Chạy WebApp (mạch thật hoặc mô phỏng)
Mở trực tiếp https://coldchain.accesswear.me (hoặc mở `webapp/index.html` trên Chrome/Edge). WebApp kết nối thẳng tới `wss://broker.hivemq.com:8884/mqtt`, không cần bật máy chủ riêng.

### Chạy Node-RED Middleware (Docker)
```bash
docker run -d -p 1880:1880 -v node_red_data:/data --name nodered nodered/node-red
```
Cài palette `node-red-dashboard` và `node-red-contrib-web-worldmap`, sau đó import `node-red/flows.json`:
- Editor: `http://localhost:1880`
- Dashboard: `http://localhost:1880/ui`
- Worldmap: `http://localhost:1880/worldmap`
- Xem event log: `docker exec nodered cat /data/events.log`

---

## 6. Kết quả kiểm thử

Bộ kiểm thử tự động trong `tests/run_tests.py` đạt **16/16 bước PASS** (`tests/results.json`), bao gồm:
- Đúng ngưỡng `NORMAL / WARNING / ALARM`, hysteresis `6°C / 8°C`, và phát hiện tăng đột ngột `4 → 7°C` trong `< 10 s`.
- Telemetry ổn định mỗi `3,0 s`; chạy liên tục **15 phút** không rớt kết nối (`TC15`).
- Đạt toàn bộ 5 kịch bản bất thường: hỏng máy lạnh chính, lỗi cảm biến (`-127°C`), mất mạng (ESP32 tự xử lý + Watchdog/LWT), lệnh timeout sau 5 s (`R4_CMD_TIMEOUT`), và phục hồi kết nối (`DEVICE_ONLINE`).
