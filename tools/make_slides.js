// Tao slide (12 trang) + kich ban thuyet trinh (Markdown). Chay sau khi tests/results.json da co.
const fs = require("fs");
const pptxgen = require("pptxgenjs");

const R = JSON.parse(fs.readFileSync("../tests/results.json", "utf8"));
const nPass = R.filter((r) => r.pass).length, nAll = R.length;
const NAVY = "0B2545", ICE = "EAF2F8", BLUE = "13A4E0", ORANGE = "F26419", GREY = "5B6B7B", WHITE = "FFFFFF";
const HF = "Cambria", BF = "Calibri";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.title = "Cold Chain Monitoring - Đồ án IoT";
pres.defineSlideMaster({ title: "CONTENT", background: { color: WHITE },
  slideNumber: { x: 12.4, y: 7.0, w: 0.6, h: 0.3, fontFace: BF, fontSize: 11, color: GREY } });
pres.defineSlideMaster({ title: "DARK", background: { color: NAVY } });

const S = []; // {title, notes}
function slide(master, title, notes, build) {
  const s = pres.addSlide({ masterName: master });
  if (master === "CONTENT" && title)
    s.addText(title, { x: 0.6, y: 0.35, w: 12.1, h: 0.9, fontFace: HF, fontSize: 36, bold: true, color: NAVY, margin: 0, isTextBox: true, objectName: "Title" });
  build(s);
  s.addNotes(notes);
  S.push({ title: title || "Trang bìa", notes });
}
const card = (s, x, y, w, h, head, body, fill = ICE, hc = NAVY) => {
  s.addShape(pres.ShapeType.roundRect, { x, y, w, h, fill: { color: fill }, line: { color: fill }, rectRadius: 0.12, objectName: "Card " + head });
  s.addText(head, { x: x + 0.25, y: y + 0.18, w: w - 0.5, h: 0.5, fontFace: HF, fontSize: 20, bold: true, color: hc, margin: 0, isTextBox: true });
  s.addText(body, { x: x + 0.25, y: y + 0.75, w: w - 0.5, h: h - 0.95, fontFace: BF, fontSize: 16, color: fill === ICE ? "1F2D3D" : WHITE, valign: "top", margin: 0, isTextBox: true });
};
const stat = (s, x, y, big, small, color = BLUE) => {
  s.addText(big, { x, y, w: 3.6, h: 1.1, fontFace: HF, fontSize: 60, bold: true, color, margin: 0, isTextBox: true });
  s.addText(small, { x, y: y + 1.1, w: 3.6, h: 0.8, fontFace: BF, fontSize: 16, color: GREY, margin: 0, valign: "top", isTextBox: true });
};

// 1 Bia
slide("DARK", null,
  "Em xin chào thầy cô. Nhóm em xin trình bày đồ án IoT đề tài 28: Giám sát chuỗi cung ứng lạnh trên xe tải vận chuyển vắc xin. Hệ thống do nhóm xây dựng hoàn toàn bằng mô phỏng, gồm ESP32 trên Wokwi và Node-RED chạy trong Docker. Phần trình bày dài khoảng mười lăm phút, đi từ bài toán, kiến trúc bốn tầng, bốn luật tự động, kịch bản bất thường, đến kết quả kiểm thử.",
  (s) => {
    s.addText("COLD CHAIN MONITORING", { x: 0.8, y: 2.0, w: 11.7, h: 1.1, fontFace: HF, fontSize: 54, bold: true, color: WHITE, margin: 0, isTextBox: true });
    s.addText("Giám sát chuỗi cung ứng lạnh trên xe tải vận chuyển vắc xin", { x: 0.8, y: 3.2, w: 11.7, h: 0.7, fontFace: BF, fontSize: 26, color: "CADCFC", margin: 0, isTextBox: true });
    s.addText("Đồ án IoT – Đề tài 28  |  Trường Đại học Công Thương TP.HCM", { x: 0.8, y: 4.4, w: 11.7, h: 0.5, fontFace: BF, fontSize: 18, color: BLUE, margin: 0, isTextBox: true });
    s.addText("Nhóm: [Họ tên SV 1] – [SV 2] – [SV 3]   |   GVHD: [Họ tên GVHD]", { x: 0.8, y: 6.2, w: 11.7, h: 0.5, fontFace: BF, fontSize: 16, color: "CADCFC", margin: 0, isTextBox: true });
  });

// 2 Bai toan
slide("CONTENT", "Bài toán: vắc xin chỉ an toàn trong 2–8°C",
  "Vắc xin phải giữ trong dải hai đến tám độ C suốt hành trình. Thùng lạnh hỏng hoặc cửa mở lâu có thể làm hỏng cả lô hàng mà không ai nhìn thấy. Theo dõi bằng nhiệt kế thủ công thì không liên tục và không cảnh báo kịp. Vì vậy nhóm cần hệ thống đo nhiệt độ và vị trí theo thời gian thực, tự xử lý ngay trên xe và báo cho tài xế cùng nhân viên giám sát.",
  (s) => {
    stat(s, 0.6, 1.7, "2–8°C", "dải nhiệt độ an toàn của vắc xin");
    stat(s, 4.8, 1.7, "3 s", "chu kỳ cập nhật nhiệt độ lên hệ thống");
    stat(s, 9.0, 1.7, "0", "phần cứng thật – mô phỏng hoàn toàn", ORANGE);
    card(s, 0.6, 4.1, 12.1, 2.4, "Rủi ro khi giám sát thủ công",
      "Không liên tục  •  Không cảnh báo tức thời  •  Không có bằng chứng truy vết  •  Mất mạng thì mất luôn khả năng theo dõi");
  });

// 3 Muc tieu
slide("CONTENT", "Mục tiêu và phạm vi",
  "Mục tiêu có bốn ý: giám sát nhiệt độ và vị trí; tự bật máy nén dự phòng khi vượt ngưỡng hoặc tăng đột ngột; đủ bốn tầng IoT; và có luật tự động, nhật ký, xác nhận lệnh. Phạm vi nhóm chốt là một xe, hàng vắc xin, làm hoàn toàn bằng mô phỏng. Máy nén dự phòng được thay bằng đèn LED xanh vì Wokwi không có động cơ một chiều.",
  (s) => {
    card(s, 0.6, 1.6, 5.9, 4.6, "Mục tiêu",
      [{ text: "Đo nhiệt độ + vị trí xe thời gian thực", options: { bullet: true, breakLine: true } },
       { text: "Vượt ngưỡng / tăng đột ngột → tự bật máy nén dự phòng", options: { bullet: true, breakLine: true } },
       { text: "Cảnh báo tài xế, báo nhân viên giám sát", options: { bullet: true, breakLine: true } },
       { text: "Đủ 4 tầng: thiết bị – mạng – middleware – ứng dụng", options: { bullet: true } }]);
    card(s, 6.8, 1.6, 5.9, 4.6, "Phạm vi chốt",
      [{ text: "1 xe: truck01, hàng vắc xin", options: { bullet: true, breakLine: true } },
       { text: "ESP32 trên Wokwi + Node-RED trên Docker", options: { bullet: true, breakLine: true } },
       { text: "LED xanh thay động cơ máy nén", options: { bullet: true, breakLine: true } },
       { text: "Adafruit IO: tùy chọn (đang tắt)", options: { bullet: true } }], NAVY, WHITE);
  });

// 4 Kien truc
slide("CONTENT", "Kiến trúc bốn tầng",
  "Hệ thống chia bốn tầng. Tầng một là thiết bị: ESP32, cảm biến DS18B20, relay máy lạnh chính, LED xanh máy nén dự phòng, còi, đèn đỏ và hai nút giả lập sự cố. Tầng hai là mạng: WiFi và MQTT qua broker công cộng HiveMQ. Tầng ba là middleware Node-RED với bốn luật tự động. Tầng bốn là ứng dụng: Dashboard, bản đồ Worldmap, và Adafruit IO tùy chọn. Điểm quan trọng: logic an toàn chạy ở tầng một, không phụ thuộc các tầng trên.",
  (s) => {
    s.addImage({ path: "../docs/T12_so_do_4_tang_final.png", x: 0.9, y: 1.4, w: 7.6, h: 5.03, altText: "Sơ đồ kiến trúc 4 tầng", objectName: "Diagram 4 tang" });
    card(s, 8.9, 1.4, 3.8, 5.03, "Ý chính",
      [{ text: "T1 Thiết bị: ESP32 + cảm biến + cơ cấu", options: { bullet: true, breakLine: true } },
       { text: "T2 Mạng: WiFi + MQTT HiveMQ", options: { bullet: true, breakLine: true } },
       { text: "T3 Node-RED: R1–R4", options: { bullet: true, breakLine: true } },
       { text: "T4 Dashboard + Worldmap", options: { bullet: true } }]);
  });

// 5 Tang thiet bi
slide("CONTENT", "Tầng thiết bị: ESP32 tự bảo vệ hàng",
  "Firmware đọc cảm biến mỗi giây và lọc trung bình trượt năm mẫu. Máy trạng thái có ba trạng thái. Trên bảy độ là WARNING, trên tám độ hoặc tăng từ hai độ trong mười giây là ALARM, và chỉ về NORMAL khi dưới sáu độ. Vùng sáu đến tám độ là hysteresis để máy nén không bật tắt liên tục. Khi ALARM, ESP32 tự bật máy nén dự phòng, bật còi và đèn đỏ. Tất cả chạy tại chỗ, nên mất mạng vẫn bảo vệ được hàng.",
  (s) => {
    const st = [["NORMAL", "< 6°C", "2E9E6B"], ["WARNING", "> 7°C", "E0A100"], ["ALARM", "> 8°C hoặc +2°C/10 s", ORANGE]];
    st.forEach((a, i) => {
      s.addShape(pres.ShapeType.roundRect, { x: 0.6 + i * 4.1, y: 1.7, w: 3.8, h: 1.7, fill: { color: a[2] }, line: { color: a[2] }, rectRadius: 0.12, objectName: "State " + a[0] });
      s.addText([{ text: a[0], options: { fontSize: 28, bold: true, breakLine: true } }, { text: a[1], options: { fontSize: 18 } }],
        { x: 0.6 + i * 4.1, y: 1.7, w: 3.8, h: 1.7, align: "center", valign: "middle", fontFace: HF, color: WHITE, isTextBox: true });
    });
    card(s, 0.6, 3.8, 5.9, 2.7, "Cảm biến & lọc", "DS18B20 đọc mỗi 1 s, lọc 5 mẫu. Giá trị −127 = mất cảm biến → bỏ mẫu, báo SENSOR_FAULT.");
    card(s, 6.8, 3.8, 5.9, 2.7, "Cơ cấu chấp hành", "Relay máy lạnh chính • LED xanh = máy nén dự phòng • Buzzer còi cabin • LED đỏ cảnh báo.", NAVY, WHITE);
  });

// 6 Mang MQTT
slide("CONTENT", "Tầng mạng: MQTT qua broker công cộng",
  "Thiết bị và Node-RED trao đổi qua MQTT trên broker công cộng HiveMQ vì Wokwi bản miễn phí không nối được broker trong mạng nội bộ. Tiền tố topic có mã riêng cc28-7351 để không trùng nhóm khác. Bốn topic đi lên là telemetry, event, ack và lwt; một topic đi xuống là cmd. LWT là bản tin di chúc: khi thiết bị rớt đột ngột, broker tự báo offline. Mỗi lệnh có id và được ESP32 trả ACK cùng id.",
  (s) => {
    const rows = [["Topic", "Hướng", "Nội dung"],
      ["/telemetry", "↑ ESP32 → Node-RED", "nhiệt độ, trạng thái, relay, dự phòng, còi – mỗi 3 s"],
      ["/event", "↑", "ALARM, WARNING, NORMAL, SENSOR_FAULT, MAIN_COOLING_OFF…"],
      ["/ack", "↑", "xác nhận lệnh theo id"],
      ["/lwt", "↑", "online / offline (QoS 1, retain)"],
      ["/cmd", "↓ Node-RED → ESP32", "mute, backup, main + id"],
      ["/gps", "↓", "lat, lon mô phỏng"]];
    s.addTable(rows.map((r, i) => r.map((c) => ({ text: c, options: { bold: i === 0, color: i === 0 ? WHITE : "1F2D3D", fill: { color: i === 0 ? NAVY : (i % 2 ? ICE : WHITE) }, fontFace: BF, fontSize: 16 } }))),
      { x: 0.6, y: 1.6, w: 12.1, colW: [2.2, 3.2, 6.7], rowH: 0.6, border: { type: "solid", color: "CBD5E1", pt: 0.5 } });
    s.addText("Tiền tố: dacn/cc28-7351/truck01  •  broker.hivemq.com:1883 (dự phòng broker.emqx.io)", { x: 0.6, y: 6.1, w: 12.1, h: 0.5, fontFace: BF, fontSize: 16, italic: true, color: GREY, margin: 0, isTextBox: true });
  });

// 7 Middleware
slide("CONTENT", "Tầng middleware: bốn luật Node-RED",
  "Node-RED có bốn luật. R1 là ngưỡng: ba mẫu liên tiếp trên tám độ thì gửi lệnh bật dự phòng; ba mẫu dưới sáu độ thì tắt. Cần ba mẫu để chống báo giả do nhiễu. R2 là watchdog: ba mươi giây không có telemetry thì báo mất tín hiệu, và nhận LWT offline thì báo thiết bị offline. R3 là lịch: mỗi năm giây cập nhật vị trí xe theo tuyến mô phỏng từ TP.HCM đến Long An. R4 là timeout: mọi lệnh được đánh id, sau năm giây chưa có ACK thì báo timeout. Mọi sự kiện được ghi vào file events.log.",
  (s) => {
    card(s, 0.6, 1.6, 5.9, 2.4, "R1 – Ngưỡng", "3 mẫu liên tiếp > 8°C → bật dự phòng; 3 mẫu < 6°C → tắt. Chống báo giả do nhiễu.");
    card(s, 6.8, 1.6, 5.9, 2.4, "R2 – Watchdog / LWT", "30 s không telemetry → R2_NO_SIGNAL. LWT offline → R2_DEVICE_OFFLINE.");
    card(s, 0.6, 4.25, 5.9, 2.4, "R3 – GPS theo lịch", "Mỗi 5 s đi theo tuyến TP.HCM → Long An, đẩy lên /gps và Worldmap.");
    card(s, 6.8, 4.25, 5.9, 2.4, "R4 – Timeout lệnh", "Lệnh có id; 5 s chưa có ACK → R4_CMD_TIMEOUT. Có ACK → CMD_ACK + độ trễ ms.", NAVY, WHITE);
  });

// 8 Ung dung
slide("CONTENT", "Tầng ứng dụng: Dashboard + Worldmap",
  "Tầng ứng dụng gồm Dashboard Node-RED tại đường dẫn /ui và bản đồ Worldmap tại /worldmap. Nhóm Tài xế thấy đồng hồ nhiệt độ, dòng trạng thái và nút Tắt còi. Nhóm Nhân viên giám sát thấy đồ thị nhiệt độ mười phút, sự kiện gần nhất, nút ép bật hoặc tắt máy dự phòng, và hai nút mô phỏng máy lạnh chính hỏng hoặc bật lại. Mỗi sự kiện còn hiện thành thông báo. Adafruit IO là tùy chọn, đã có node nhưng đang tắt.",
  (s) => {
    card(s, 0.6, 1.6, 5.9, 3.2, "Nhóm Tài xế", "Đồng hồ nhiệt độ (xanh / vàng / đỏ)  •  Dòng trạng thái: máy chính, dự phòng, còi, lỗi cảm biến  •  Nút TẮT CÒI");
    card(s, 6.8, 1.6, 5.9, 3.2, "Nhóm Nhân viên giám sát", "Đồ thị nhiệt độ 10 phút  •  Sự kiện gần nhất + toast  •  Ép bật / Tắt dự phòng  •  Mô phỏng máy lạnh chính hỏng / bật lại", NAVY, WHITE);
    card(s, 0.6, 5.1, 12.1, 1.5, "Worldmap", "Xe truck01 di chuyển theo tuyến TP.HCM → Long An; biểu tượng đổi màu đỏ khi nhiệt độ > 8°C.");
  });

// 9 Bat thuong
slide("CONTENT", "Năm kịch bản bất thường",
  "Nhóm kiểm thử năm kịch bản. Một: máy lạnh chính hỏng, relay tắt và nếu nhiệt độ vượt tám độ thì R1 bật dự phòng. Hai: lỗi cảm biến, đèn đỏ nháy nhanh và dashboard hiện cảnh báo. Ba: mất mạng, ESP32 vẫn tự bật dự phòng, Node-RED báo mất tín hiệu; bấm lại thì báo thiết bị online. Bốn: gửi lệnh khi mất mạng thì năm giây sau báo timeout. Năm: nhiệt độ tăng đột ngột từ bốn lên bảy độ trong dưới mười giây vẫn vào ALARM nhờ luật tăng nhanh.",
  (s) => {
    const rows = [["#", "Kịch bản", "Kết quả mong đợi"],
      ["1", "Máy lạnh chính hỏng", "Relay tắt, MAIN_COOLING_OFF; > 8°C → R1 bật dự phòng"],
      ["2", "Lỗi cảm biến (nút vàng)", "SENSOR_FAULT, LED đỏ nháy nhanh, dashboard cảnh báo"],
      ["3", "Mất mạng (nút xám)", "ESP32 tự bật dự phòng; R2_NO_SIGNAL; bấm lại → DEVICE_ONLINE"],
      ["4", "Lệnh khi mất mạng", "5 s sau → R4_CMD_TIMEOUT"],
      ["5", "Tăng đột ngột 4→7°C < 10 s", "ALARM nhờ luật tăng nhanh"]];
    s.addTable(rows.map((r, i) => r.map((c) => ({ text: c, options: { bold: i === 0, color: i === 0 ? WHITE : "1F2D3D", fill: { color: i === 0 ? NAVY : (i % 2 ? ICE : WHITE) }, fontFace: BF, fontSize: 16 } }))),
      { x: 0.6, y: 1.6, w: 12.1, colW: [0.7, 3.8, 7.6], rowH: 0.75, border: { type: "solid", color: "CBD5E1", pt: 0.5 } });
  });

// 10 Ket qua test
slide("CONTENT", "Kết quả kiểm thử",
  `Nhóm kiểm thử mười lăm test case. Node-RED thật chạy trong Docker, thiết bị ESP32 được mô phỏng bằng kịch bản Python cài đặt lại đúng logic firmware, các nút dashboard được bấm tự động. Kết quả: ${nPass} trên ${nAll} bước đạt. Trong khi kiểm thử, nhóm phát hiện luật tăng nhanh ưu tiên hơn WARNING: kéo nhiệt độ nhảy bậc từ bốn lên bảy phẩy năm độ sẽ vào ALARM; muốn minh họa WARNING phải tăng từ từ. Việc chạy trên Wokwi để lấy ảnh minh chứng nhóm sẽ làm bổ sung.`,
  (s) => {
    stat(s, 0.6, 1.6, `${nPass}/${nAll}`, "bước kiểm thử đạt (TC01–TC15)", nPass === nAll ? "2E9E6B" : ORANGE);
    s.addText("Chuỗi kiểm thử", { x: 4.8, y: 1.6, w: 7.9, h: 0.5, fontFace: HF, fontSize: 22, bold: true, color: NAVY, margin: 0, isTextBox: true });
    s.addText([
      { text: "Node-RED thật trong Docker, flows.json giữ nguyên", options: { bullet: true, breakLine: true } },
      { text: "ESP32: kịch bản Python cài lại đúng logic sketch.ino", options: { bullet: true, breakLine: true } },
      { text: "Nút dashboard bấm tự động qua socket.io", options: { bullet: true, breakLine: true } },
      { text: "Kết quả đọc từ /data/events.log", options: { bullet: true, breakLine: true } },
      { text: "Sketch biên dịch OK: 75% flash, 15% RAM", options: { bullet: true } }],
      { x: 4.8, y: 2.2, w: 7.9, h: 2.6, fontFace: BF, fontSize: 18, color: "1F2D3D", valign: "top", margin: 0, paraSpaceAfter: 6, isTextBox: true });
    card(s, 0.6, 4.9, 12.1, 1.7, "Phát hiện", "Nhảy bậc 4→7,5°C vào thẳng ALARM (luật tăng ≥2°C/10 s ưu tiên hơn WARNING). Muốn minh họa WARNING phải tăng từ từ.", NAVY, WHITE);
  });

// 11 Han che
slide("CONTENT", "Hạn chế và hướng phát triển",
  "Về hạn chế: broker công cộng không có bảo mật nên chỉ dùng dữ liệu mô phỏng; GPS là dữ liệu mô phỏng theo tuyến định sẵn; máy nén dự phòng là đèn LED; và nhóm cần chạy thêm trên Wokwi để có ảnh minh chứng đầy đủ. Hướng phát triển: dùng broker riêng có TLS và xác thực, lưu dữ liệu dài hạn vào cơ sở dữ liệu chuỗi thời gian, dùng module GPS thật, nhiều xe, cảnh báo qua tin nhắn, và bật persistent context của Node-RED để giữ trạng thái luật khi khởi động lại.",
  (s) => {
    card(s, 0.6, 1.6, 5.9, 4.8, "Hạn chế",
      [{ text: "Broker công cộng, không xác thực", options: { bullet: true, breakLine: true } },
       { text: "GPS mô phỏng theo tuyến định sẵn", options: { bullet: true, breakLine: true } },
       { text: "LED thay động cơ máy nén", options: { bullet: true, breakLine: true } },
       { text: "Trạng thái R1/R4 mất khi Node-RED restart", options: { bullet: true } }]);
    card(s, 6.8, 1.6, 5.9, 4.8, "Hướng phát triển",
      [{ text: "Broker riêng + TLS + xác thực", options: { bullet: true, breakLine: true } },
       { text: "Cơ sở dữ liệu chuỗi thời gian, báo cáo truy vết", options: { bullet: true, breakLine: true } },
       { text: "GPS thật, nhiều xe, cảnh báo SMS/Zalo", options: { bullet: true, breakLine: true } },
       { text: "Persistent context cho Node-RED", options: { bullet: true } }], NAVY, WHITE);
  });

// 12 Ket luan
slide("DARK", null,
  "Tóm lại, nhóm đã xây dựng được hệ thống giám sát chuỗi lạnh đủ bốn tầng, trong đó logic an toàn chạy tại ESP32 nên mất mạng vẫn bảo vệ được hàng; bốn luật Node-RED cùng cơ chế xác nhận lệnh hoạt động đúng trong kiểm thử. Xin cảm ơn thầy cô đã lắng nghe, nhóm sẵn sàng trả lời câu hỏi.",
  (s) => {
    s.addText("Kết luận", { x: 0.8, y: 0.9, w: 11.7, h: 0.9, fontFace: HF, fontSize: 44, bold: true, color: WHITE, margin: 0, isTextBox: true });
    s.addText([
      { text: "Đủ 4 tầng IoT: thiết bị – mạng – middleware – ứng dụng", options: { bullet: true, breakLine: true } },
      { text: "ESP32 tự bảo vệ hàng, mất mạng vẫn an toàn", options: { bullet: true, breakLine: true } },
      { text: "4 luật R1–R4 + ACK/timeout + nhật ký sự kiện", options: { bullet: true, breakLine: true } },
      { text: `Kiểm thử: ${nPass}/${nAll} bước đạt`, options: { bullet: true } }],
      { x: 0.8, y: 2.1, w: 11.7, h: 3.0, fontFace: BF, fontSize: 24, color: "CADCFC", valign: "top", margin: 0, paraSpaceAfter: 10, isTextBox: true });
    s.addText("Xin cảm ơn – Q&A", { x: 0.8, y: 5.6, w: 11.7, h: 0.9, fontFace: HF, fontSize: 40, bold: true, color: BLUE, margin: 0, isTextBox: true });
  });

pres.writeFile({ fileName: "../report/Slide_ColdChain.pptx" }).then(() => {
  const qa = [
    ["Vì sao hysteresis 6°C/8°C?", "Tránh relay/máy nén bật tắt liên tục quanh ngưỡng."],
    ["Vì sao ESP32 tự xử lý, không chờ Node-RED?", "Mất mạng vẫn bảo vệ hàng."],
    ["LWT là gì?", "Broker tự báo offline khi thiết bị rớt đột ngột."],
    ["Vì sao R1 cần 3 mẫu?", "Chống báo giả do nhiễu một mẫu."],
    ["ACK + timeout để làm gì?", "Biết lệnh có thật sự tới thiết bị."],
    ["Vì sao topic có cc28-7351?", "Broker công cộng, tránh trùng nhóm khác."],
    ["Lọc 5 mẫu đánh đổi gì?", "Bớt nhiễu nhưng phát hiện chậm vài giây."],
    ["−127°C nghĩa là gì?", "DS18B20 mất kết nối, firmware bỏ mẫu."],
    ["Uplink/downlink là topic nào?", "telemetry, event, ack, lwt lên; cmd xuống."],
    ["Hạn chế?", "Broker công cộng không bảo mật; GPS mô phỏng; LED thay động cơ."],
  ];
  let md = "# Kịch bản thuyết trình – Cold Chain Monitoring (khoảng 15 phút)\n\n> Mỗi trang slide ~1–1,5 phút. Lời thoại cũng nằm trong phần ghi chú (notes) của file slide.\n\n";
  S.forEach((x, i) => { md += `## Slide ${i + 1}. ${x.title}\n\n${x.notes}\n\n`; });
  md += "## Phân công gợi ý (3 sinh viên)\n\n- SV1: slide 1–4 (bài toán, mục tiêu, kiến trúc)\n- SV2: slide 5–8 (thiết bị, mạng, middleware, ứng dụng)\n- SV3: slide 9–12 (bất thường, kiểm thử, hạn chế, kết luận) + demo\n\n";
  md += "## Kịch bản demo ngắn (3–4 phút)\n\n1. Mở Wokwi: nhiệt độ 4°C → NORMAL.\n2. Tăng từ từ lên 7,5°C → WARNING (LED đỏ nháy).\n3. Tăng lên 9°C → ALARM: LED xanh, còi; Dashboard hiện R1_OVER_TEMP.\n4. Bấm Tắt còi trên Dashboard → CMD_ACK.\n5. Bấm nút xám (mất mạng) → ESP32 vẫn bật dự phòng; sau 30 s R2_NO_SIGNAL; bấm Tắt còi → 5 s sau R4_CMD_TIMEOUT.\n6. Bấm lại nút xám → DEVICE_ONLINE.\n\n";
  md += "## Câu hỏi thường gặp (Q&A)\n\n" + qa.map((q, i) => `${i + 1}. **${q[0]}** ${q[1]}`).join("\n") + "\n";
  fs.writeFileSync("../report/Kich_ban_thuyet_trinh.md", md);
  console.log("ok slides");
});
