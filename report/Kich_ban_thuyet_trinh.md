# Kịch bản thuyết trình – Cold Chain Monitoring (khoảng 15 phút)

> Mỗi trang slide ~1–1,5 phút. Lời thoại cũng nằm trong phần ghi chú (notes) của file slide.

## Slide 1. Trang bìa

Em xin chào thầy cô. Nhóm em xin trình bày đồ án IoT đề tài 28: Giám sát chuỗi cung ứng lạnh trên xe tải vận chuyển vắc xin. Hệ thống do nhóm xây dựng hoàn toàn bằng mô phỏng, gồm ESP32 trên Wokwi và Node-RED chạy trong Docker. Phần trình bày dài khoảng mười lăm phút, đi từ bài toán, kiến trúc bốn tầng, bốn luật tự động, kịch bản bất thường, đến kết quả kiểm thử.

## Slide 2. Bài toán: vắc xin chỉ an toàn trong 2–8°C

Vắc xin phải giữ trong dải hai đến tám độ C suốt hành trình. Thùng lạnh hỏng hoặc cửa mở lâu có thể làm hỏng cả lô hàng mà không ai nhìn thấy. Theo dõi bằng nhiệt kế thủ công thì không liên tục và không cảnh báo kịp. Vì vậy nhóm cần hệ thống đo nhiệt độ và vị trí theo thời gian thực, tự xử lý ngay trên xe và báo cho tài xế cùng nhân viên giám sát.

## Slide 3. Mục tiêu và phạm vi

Mục tiêu có bốn ý: giám sát nhiệt độ và vị trí; tự bật máy nén dự phòng khi vượt ngưỡng hoặc tăng đột ngột; đủ bốn tầng IoT; và có luật tự động, nhật ký, xác nhận lệnh. Phạm vi nhóm chốt là một xe, hàng vắc xin, làm hoàn toàn bằng mô phỏng. Máy nén dự phòng được thay bằng đèn LED xanh vì Wokwi không có động cơ một chiều.

## Slide 4. Kiến trúc bốn tầng

Hệ thống chia bốn tầng. Tầng một là thiết bị: ESP32, cảm biến DS18B20, relay máy lạnh chính, LED xanh máy nén dự phòng, còi, đèn đỏ và hai nút giả lập sự cố. Tầng hai là mạng: WiFi và MQTT qua broker công cộng HiveMQ. Tầng ba là middleware Node-RED với bốn luật tự động. Tầng bốn là ứng dụng: Dashboard, bản đồ Worldmap, và Adafruit IO tùy chọn. Điểm quan trọng: logic an toàn chạy ở tầng một, không phụ thuộc các tầng trên.

## Slide 5. Tầng thiết bị: ESP32 tự bảo vệ hàng

Firmware đọc cảm biến mỗi giây và lọc trung bình trượt năm mẫu. Máy trạng thái có ba trạng thái. Trên bảy độ là WARNING, trên tám độ hoặc tăng từ hai độ trong mười giây là ALARM, và chỉ về NORMAL khi dưới sáu độ. Vùng sáu đến tám độ là hysteresis để máy nén không bật tắt liên tục. Khi ALARM, ESP32 tự bật máy nén dự phòng, bật còi và đèn đỏ. Tất cả chạy tại chỗ, nên mất mạng vẫn bảo vệ được hàng.

## Slide 6. Tầng mạng: MQTT qua broker công cộng

Thiết bị và Node-RED trao đổi qua MQTT trên broker công cộng HiveMQ vì Wokwi bản miễn phí không nối được broker trong mạng nội bộ. Tiền tố topic có mã riêng cc28-7351 để không trùng nhóm khác. Bốn topic đi lên là telemetry, event, ack và lwt; một topic đi xuống là cmd. LWT là bản tin di chúc: khi thiết bị rớt đột ngột, broker tự báo offline. Mỗi lệnh có id và được ESP32 trả ACK cùng id.

## Slide 7. Tầng middleware: bốn luật Node-RED

Node-RED có bốn luật. R1 là ngưỡng: ba mẫu liên tiếp trên tám độ thì gửi lệnh bật dự phòng; ba mẫu dưới sáu độ thì tắt. Cần ba mẫu để chống báo giả do nhiễu. R2 là watchdog: ba mươi giây không có telemetry thì báo mất tín hiệu, và nhận LWT offline thì báo thiết bị offline. R3 là lịch: mỗi năm giây cập nhật vị trí xe theo tuyến mô phỏng từ TP.HCM đến Long An. R4 là timeout: mọi lệnh được đánh id, sau năm giây chưa có ACK thì báo timeout. Mọi sự kiện được ghi vào file events.log.

## Slide 8. Tầng ứng dụng: Dashboard + Worldmap

Tầng ứng dụng gồm Dashboard Node-RED tại đường dẫn /ui và bản đồ Worldmap tại /worldmap. Nhóm Tài xế thấy đồng hồ nhiệt độ, dòng trạng thái và nút Tắt còi. Nhóm Nhân viên giám sát thấy đồ thị nhiệt độ mười phút, sự kiện gần nhất, nút ép bật hoặc tắt máy dự phòng, và hai nút mô phỏng máy lạnh chính hỏng hoặc bật lại. Mỗi sự kiện còn hiện thành thông báo. Adafruit IO là tùy chọn, đã có node nhưng đang tắt.

## Slide 9. Năm kịch bản bất thường

Nhóm kiểm thử năm kịch bản. Một: máy lạnh chính hỏng, relay tắt và nếu nhiệt độ vượt tám độ thì R1 bật dự phòng. Hai: lỗi cảm biến, đèn đỏ nháy nhanh và dashboard hiện cảnh báo. Ba: mất mạng, ESP32 vẫn tự bật dự phòng, Node-RED báo mất tín hiệu; bấm lại thì báo thiết bị online. Bốn: gửi lệnh khi mất mạng thì năm giây sau báo timeout. Năm: nhiệt độ tăng đột ngột từ bốn lên bảy độ trong dưới mười giây vẫn vào ALARM nhờ luật tăng nhanh.

## Slide 10. Kết quả kiểm thử

Nhóm kiểm thử mười lăm test case. Node-RED thật chạy trong Docker, thiết bị ESP32 được mô phỏng bằng kịch bản Python cài đặt lại đúng logic firmware, các nút dashboard được bấm tự động. Kết quả: 16 trên 16 bước đạt. Trong khi kiểm thử, nhóm phát hiện luật tăng nhanh ưu tiên hơn WARNING: kéo nhiệt độ nhảy bậc từ bốn lên bảy phẩy năm độ sẽ vào ALARM; muốn minh họa WARNING phải tăng từ từ. Việc chạy trên Wokwi để lấy ảnh minh chứng nhóm sẽ làm bổ sung.

## Slide 11. Hạn chế và hướng phát triển

Về hạn chế: broker công cộng không có bảo mật nên chỉ dùng dữ liệu mô phỏng; GPS là dữ liệu mô phỏng theo tuyến định sẵn; máy nén dự phòng là đèn LED; và nhóm cần chạy thêm trên Wokwi để có ảnh minh chứng đầy đủ. Hướng phát triển: dùng broker riêng có TLS và xác thực, lưu dữ liệu dài hạn vào cơ sở dữ liệu chuỗi thời gian, dùng module GPS thật, nhiều xe, cảnh báo qua tin nhắn, và bật persistent context của Node-RED để giữ trạng thái luật khi khởi động lại.

## Slide 12. Trang bìa

Tóm lại, nhóm đã xây dựng được hệ thống giám sát chuỗi lạnh đủ bốn tầng, trong đó logic an toàn chạy tại ESP32 nên mất mạng vẫn bảo vệ được hàng; bốn luật Node-RED cùng cơ chế xác nhận lệnh hoạt động đúng trong kiểm thử. Xin cảm ơn thầy cô đã lắng nghe, nhóm sẵn sàng trả lời câu hỏi.

## Phân công gợi ý (3 sinh viên)

- SV1: slide 1–4 (bài toán, mục tiêu, kiến trúc)
- SV2: slide 5–8 (thiết bị, mạng, middleware, ứng dụng)
- SV3: slide 9–12 (bất thường, kiểm thử, hạn chế, kết luận) + demo

## Kịch bản demo ngắn (3–4 phút)

1. Mở Wokwi: nhiệt độ 4°C → NORMAL.
2. Tăng từ từ lên 7,5°C → WARNING (LED đỏ nháy).
3. Tăng lên 9°C → ALARM: LED xanh, còi; Dashboard hiện R1_OVER_TEMP.
4. Bấm Tắt còi trên Dashboard → CMD_ACK.
5. Bấm nút xám (mất mạng) → ESP32 vẫn bật dự phòng; sau 30 s R2_NO_SIGNAL; bấm Tắt còi → 5 s sau R4_CMD_TIMEOUT.
6. Bấm lại nút xám → DEVICE_ONLINE.

## Câu hỏi thường gặp (Q&A)

1. **Vì sao hysteresis 6°C/8°C?** Tránh relay/máy nén bật tắt liên tục quanh ngưỡng.
2. **Vì sao ESP32 tự xử lý, không chờ Node-RED?** Mất mạng vẫn bảo vệ hàng.
3. **LWT là gì?** Broker tự báo offline khi thiết bị rớt đột ngột.
4. **Vì sao R1 cần 3 mẫu?** Chống báo giả do nhiễu một mẫu.
5. **ACK + timeout để làm gì?** Biết lệnh có thật sự tới thiết bị.
6. **Vì sao topic có cc28-7351?** Broker công cộng, tránh trùng nhóm khác.
7. **Lọc 5 mẫu đánh đổi gì?** Bớt nhiễu nhưng phát hiện chậm vài giây.
8. **−127°C nghĩa là gì?** DS18B20 mất kết nối, firmware bỏ mẫu.
9. **Uplink/downlink là topic nào?** telemetry, event, ack, lwt lên; cmd xuống.
10. **Hạn chế?** Broker công cộng không bảo mật; GPS mô phỏng; LED thay động cơ.
