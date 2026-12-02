// Tao bao cao Word (khuon bao cao do an, TNR 13, le trai 3cm, phai 2cm, tren/duoi 2cm, gian dong 1.3)
const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, AlignmentType, HeadingLevel, Table, TableRow, TableCell,
  WidthType, BorderStyle, ShadingType, ImageRun, Footer, PageNumber, TableOfContents, PageBreak,
  LevelFormat, TabStopType,
} = require("docx");

const R = JSON.parse(fs.readFileSync("../tests/results.json", "utf8"));
const FONT = "Times New Roman";
const SZ = 26;                       // 13pt
const LINE = 312;                    // 1.3
const TOTAL_W = 11906 - 1701 - 1134; // A4, le trai 3cm, phai 2cm

const run = (t, o = {}) => new TextRun({ text: t, font: FONT, size: SZ, ...o });
const P = (t, o = {}) => new Paragraph({
  alignment: o.align ?? AlignmentType.JUSTIFIED,
  spacing: { line: LINE, after: o.after ?? 100, before: o.before ?? 0 },
  indent: o.noIndent ? undefined : { firstLine: 567 },
  keepNext: o.keepNext,
  children: Array.isArray(t) ? t : [run(t, o.run || {})],
});
const C = (t, o = {}) => P(t, { align: AlignmentType.CENTER, noIndent: true, ...o });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, pageBreakBefore: true, children: [new TextRun({ text: t, font: FONT, size: 28, bold: true })] });
const H1np = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, children: [new TextRun({ text: t, font: FONT, size: 28, bold: true })] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t, font: FONT, size: SZ, bold: true })] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: t, font: FONT, size: SZ, bold: true, italics: true })] });
const B = (t) => new Paragraph({
  numbering: { reference: "bul", level: 0 }, alignment: AlignmentType.JUSTIFIED,
  spacing: { line: LINE, after: 60 }, children: [run(t)],
});
const CAP = (t) => C(t, { run: { italics: true }, after: 160 });
const BR = () => new Paragraph({ children: [new PageBreak()] });

const bd = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
const borders = { top: bd, bottom: bd, left: bd, right: bd };
function table(cols, rows, header = true) {
  const w = cols.map((c) => Math.round((c * TOTAL_W) / cols.reduce((a, b) => a + b, 0)));
  w[w.length - 1] += TOTAL_W - w.reduce((a, b) => a + b, 0);
  return new Table({
    width: { size: TOTAL_W, type: WidthType.DXA }, columnWidths: w,
    rows: rows.map((r, i) => new TableRow({
      tableHeader: header && i === 0,
      children: r.map((c, j) => new TableCell({
        width: { size: w[j], type: WidthType.DXA }, borders,
        margins: { top: 50, bottom: 50, left: 90, right: 90 },
        shading: header && i === 0 ? { fill: "D9D9D9", type: ShadingType.CLEAR, color: "auto" } : undefined,
        children: String(c).split("\n").map((t) => new Paragraph({
          spacing: { line: 276 }, alignment: AlignmentType.LEFT,
          children: [new TextRun({ text: t, font: FONT, size: 24, bold: header && i === 0 })],
        })),
      })),
    })),
  });
}
const img = (file, wPx, hPx, maxW = 560) => new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { before: 100, after: 60 },
  children: [new ImageRun({ type: "png", data: fs.readFileSync(file), transformation: { width: maxW, height: Math.round((maxW * hPx) / wPx) },
    altText: { title: file, description: file, name: file } })],
});
const code = (t) => t.split("\n").map((l) => new Paragraph({ spacing: { line: 240 }, indent: { left: 284 },
  children: [new TextRun({ text: l || " ", font: "Courier New", size: 20 })] }));

// ---------- bang ket qua test ----------
const exp = {
  "01": ["4°C", "NORMAL, không còi"], "02": ["7,5°C (tăng dần)", "WARNING, LED đỏ nháy"],
  "03": ["9°C", "ALARM, LED xanh + còi"], "04": ["Về 5°C", "NORMAL (hysteresis)"],
  "05": ["4→7°C trong <10 s", "ALARM (luật tăng nhanh)"], "06": ["Telemetry", "Node-RED nhận mỗi 3 s"],
  "07": ["Nút Tắt còi", "Còi tắt, CMD_ACK"], "08": ["Ép bật dự phòng", "LED xanh sáng, CMD_ACK"],
  "09": ["R1 >8°C 3 mẫu", "R1_OVER_TEMP, dự phòng bật"], "10": ["R1 <6°C 3 mẫu", "R1_RECOVERED"],
  "11": ["Máy lạnh chính hỏng", "Relay tắt, MAIN_COOLING_OFF"], "12": ["Lỗi cảm biến", "SENSOR_FAULT, cảnh báo dashboard"],
  "13": ["Mất mạng", "ESP32 tự xử lý, R2_NO_SIGNAL"], "14": ["Lệnh khi mất mạng", "R4_CMD_TIMEOUT sau 5 s"],
  "13b": ["Bấm lại nút mạng", "DEVICE_ONLINE"], "15": ["Chạy liên tục", "Không rớt kết nối lâu"],
};
const order = ["01","02","03","04","05","06","07","08","09","10","11","12","13","13b","14","15"];
const byTc = Object.fromEntries(R.map((r) => [String(r.tc), r]));
const tcRows = [["TC", "Nội dung", "Kỳ vọng", "Kết quả", "Ghi chú"]].concat(order.filter((k) => byTc[k]).map((k) => [
  "TC" + k, exp[k][0], exp[k][1], byTc[k].pass ? "Đạt" : "Không đạt", byTc[k].detail || "",
]));
const nPass = R.filter((r) => r.pass).length;

// ---------- noi dung ----------
const body = [];
const add = (...x) => body.push(...x);

// BIA CHINH
const cover = [
  C("BỘ CÔNG THƯƠNG", { run: { bold: true }, after: 0 }),
  C("TRƯỜNG ĐẠI HỌC CÔNG THƯƠNG THÀNH PHỐ HỒ CHÍ MINH", { run: { bold: true }, after: 0 }),
  C("KHOA CÔNG NGHỆ THÔNG TIN", { run: { bold: true }, after: 600 }),
  C("BÁO CÁO ĐỒ ÁN MÔN HỌC", { run: { bold: true, size: 36 }, after: 120 }),
  C("INTERNET OF THINGS", { run: { bold: true, size: 30 }, after: 480 }),
  C("ĐỀ TÀI 28", { run: { bold: true, size: 30 }, after: 120 }),
  C("GIÁM SÁT CHUỖI CUNG ỨNG LẠNH (COLD CHAIN)", { run: { bold: true, size: 32 }, after: 0 }),
  C("TRÊN XE TẢI VẬN CHUYỂN VẮC XIN", { run: { bold: true, size: 32 }, after: 720 }),
  P([run("Giảng viên hướng dẫn: ", { bold: true }), run("[Họ tên GVHD]")], { align: AlignmentType.LEFT, noIndent: true }),
  P([run("Nhóm sinh viên thực hiện: ", { bold: true }), run("[Nhóm …]")], { align: AlignmentType.LEFT, noIndent: true, after: 40 }),
  P("1. [Họ tên SV 1] – MSSV: [………]", { align: AlignmentType.LEFT, noIndent: true, after: 20 }),
  P("2. [Họ tên SV 2] – MSSV: [………]", { align: AlignmentType.LEFT, noIndent: true, after: 20 }),
  P("3. [Họ tên SV 3] – MSSV: [………]", { align: AlignmentType.LEFT, noIndent: true, after: 20 }),
  P([run("Lớp: ", { bold: true }), run("[………]")], { align: AlignmentType.LEFT, noIndent: true }),
  C("TP. Hồ Chí Minh, tháng 12 năm 2026", { before: 900, run: { italics: true } }),
];
add(...cover, BR());

// LOI CAM DOAN / CAM ON / NHAN XET
add(H1np("LỜI CAM ĐOAN"),
  P("Nhóm chúng em xin cam đoan đây là đồ án do nhóm thực hiện dưới sự hướng dẫn của giảng viên. Các số liệu, kết quả trình bày trong báo cáo là trung thực, các tài liệu tham khảo đều được trích dẫn nguồn rõ ràng. Hệ thống được xây dựng hoàn toàn bằng mô phỏng (Wokwi, Node-RED) và không sử dụng dữ liệu thật hay nhạy cảm."),
  C("TP. Hồ Chí Minh, ngày … tháng … năm 2026", { run: { italics: true }, before: 200 }),
  C("Nhóm sinh viên thực hiện", { run: { bold: true } }), BR());
add(H1np("LỜI CẢM ƠN"),
  P("Nhóm xin chân thành cảm ơn giảng viên hướng dẫn đã định hướng đề tài, góp ý về kiến trúc bốn tầng và cách kiểm thử hệ thống. Nhóm cũng cảm ơn Khoa Công nghệ Thông tin đã tạo điều kiện để nhóm hoàn thành đồ án đúng tiến độ. Do thời gian và kiến thức còn hạn chế, báo cáo khó tránh khỏi thiếu sót; nhóm rất mong nhận được ý kiến đóng góp của quý thầy cô."),
  BR());
add(H1np("NHẬN XÉT CỦA GIẢNG VIÊN HƯỚNG DẪN"),
  ...Array.from({ length: 14 }, () => C("………………………………………………………………………………………")), BR());

// MUC LUC
add(H1np("MỤC LỤC"),
  new TableOfContents("Mục lục", { hyperlink: true, headingStyleRange: "1-3" }), BR());
add(H1np("DANH MỤC TỪ VIẾT TẮT"),
  table([2, 6], [["Từ viết tắt", "Ý nghĩa"],
    ["IoT", "Internet of Things – Internet vạn vật"], ["MQTT", "Message Queuing Telemetry Transport"],
    ["LWT", "Last Will and Testament – bản tin “di chúc” của MQTT"], ["QoS", "Quality of Service"],
    ["ACK", "Acknowledgement – xác nhận"], ["GPS", "Global Positioning System"],
    ["ESP32", "Vi điều khiển WiFi/Bluetooth của Espressif"], ["DS18B20", "Cảm biến nhiệt độ số chuẩn 1-Wire"],
    ["JSON", "JavaScript Object Notation"], ["HUIT", "Trường Đại học Công Thương TP.HCM"]]), BR());
add(H1np("DANH MỤC BẢNG VÀ HÌNH"),
  P("Bảng 1.1 Phạm vi và ngưỡng nhiệt độ", { noIndent: true, after: 20 }),
  P("Bảng 2.1 Chân GPIO ESP32", { noIndent: true, after: 20 }),
  P("Bảng 3.1 Bản đồ topic MQTT", { noIndent: true, after: 20 }),
  P("Bảng 3.2 Bốn luật Node-RED", { noIndent: true, after: 20 }),
  P("Bảng 5.1 Kết quả kiểm thử TC01–TC15", { noIndent: true, after: 20 }),
  P("Hình 3.1 Kiến trúc bốn tầng của hệ thống", { noIndent: true, after: 20 }));

// CHUONG 1
add(H1("CHƯƠNG 1. TỔNG QUAN ĐỀ TÀI"),
  H2("1.1. Đặt vấn đề"),
  P("Vắc xin và thực phẩm đông lạnh phải được giữ trong dải nhiệt độ nghiêm ngặt suốt quá trình vận chuyển. Với vắc xin, dải an toàn thường là 2–8°C; chỉ cần thùng lạnh hỏng hoặc cửa mở lâu, lô hàng có thể mất tác dụng mà không thể phát hiện bằng mắt thường. Việc theo dõi thủ công bằng nhiệt kế không liên tục, không có cảnh báo tức thời và không có bằng chứng truy vết."),
  P("Vì vậy cần một hệ thống IoT giám sát nhiệt độ và vị trí xe theo thời gian thực, tự động xử lý sự cố ngay trên xe, đồng thời cảnh báo tài xế và nhân viên giám sát."),
  H2("1.2. Mục tiêu"),
  B("Giám sát nhiệt độ thùng lạnh và vị trí xe theo thời gian thực."),
  B("Khi nhiệt độ vượt ngưỡng hoặc tăng đột ngột: tự bật máy nén dự phòng và cảnh báo tài xế."),
  B("Xây dựng đủ bốn tầng IoT: thiết bị – mạng – middleware – ứng dụng."),
  B("Có luật tự động hóa, nhật ký sự kiện, cơ chế xác nhận lệnh và các kịch bản bất thường."),
  H2("1.3. Phạm vi"),
  P("Đề tài được chốt ở phạm vi một xe (truck01), hàng vắc xin, và thực hiện hoàn toàn bằng mô phỏng: ESP32 chạy trên Wokwi, Node-RED chạy trong Docker. Không có phần cứng thật; động cơ máy nén dự phòng được thay bằng LED xanh dương vì Wokwi không có động cơ DC. Adafruit IO là tùy chọn, đã có node nhưng đang tắt."),
  CAP("Bảng 1.1. Phạm vi và ngưỡng nhiệt độ"),
  table([3, 5], [["Hạng mục", "Giá trị"], ["Dải an toàn vắc xin", "2–8°C"], ["Cảnh báo (WARNING)", "> 7°C"],
    ["Báo động (ALARM)", "> 8°C hoặc tăng ≥ 2°C trong 10 giây"], ["Trở về bình thường (NORMAL)", "< 6°C"], ["Số xe", "1 (truck01)"]]),
  H2("1.4. Bố cục báo cáo"),
  P("Báo cáo gồm sáu chương: Chương 1 tổng quan; Chương 2 cơ sở lý thuyết và công nghệ; Chương 3 thiết kế hệ thống; Chương 4 triển khai; Chương 5 kiểm thử và kết quả; Chương 6 kết luận và hướng phát triển."));

// CHUONG 2
add(H1("CHƯƠNG 2. CƠ SỞ LÝ THUYẾT VÀ CÔNG NGHỆ"),
  H2("2.1. Kiến trúc IoT bốn tầng"),
  P("Hệ thống IoT được chia thành bốn tầng: tầng thiết bị (cảm biến, cơ cấu chấp hành), tầng mạng (truyền dữ liệu), tầng middleware (xử lý, luật tự động) và tầng ứng dụng (giao diện, lưu trữ). Cách chia này giúp mỗi tầng thay thế độc lập và dễ kiểm thử từng phần."),
  H2("2.2. ESP32 và cảm biến DS18B20"),
  P("ESP32 là vi điều khiển hai nhân tích hợp WiFi, đủ mạnh để vừa đọc cảm biến, vừa chạy máy trạng thái và duy trì kết nối MQTT. DS18B20 là cảm biến nhiệt độ số giao tiếp 1-Wire, cần điện trở kéo lên 4,7 kΩ trên đường DQ. Khi mất kết nối, thư viện DallasTemperature trả về −127°C; firmware coi đây là mẫu lỗi và bỏ qua."),
  CAP("Bảng 2.1. Chân GPIO ESP32"),
  table([1.2, 4], [["Chân", "Thiết bị"], ["D4", "DS18B20 DQ (kéo lên 3V3 qua 4,7 kΩ)"], ["D26", "Relay – máy lạnh chính"], ["D27", "LED xanh dương – máy nén dự phòng"],
    ["D25", "Buzzer – còi cabin"], ["D2", "LED đỏ – đèn cảnh báo"], ["D15", "Nút vàng – giả lập lỗi cảm biến"], ["D13", "Nút xám – giả lập mất mạng"]]),
  H2("2.3. Giao thức MQTT"),
  P("MQTT là giao thức publish/subscribe nhẹ, chạy trên TCP, phù hợp thiết bị tài nguyên thấp. Thiết bị và ứng dụng không nối trực tiếp mà thông qua broker. Hệ thống dùng broker công cộng broker.hivemq.com:1883 (dự phòng broker.emqx.io) vì Wokwi bản miễn phí không kết nối được broker trong mạng LAN."),
  P("Hai tính năng được khai thác: (1) LWT – thiết bị đăng ký bản tin “offline” với broker; khi thiết bị rớt đột ngột, broker tự phát bản tin này; (2) retain – broker giữ bản tin cuối cùng của topic lwt để bên đăng ký sau vẫn biết trạng thái hiện tại."),
  H2("2.4. Node-RED và Dashboard"),
  P("Node-RED là công cụ lập trình luồng dữ liệu theo node, chạy trên Node.js. Hệ thống dùng thêm hai bộ node: node-red-dashboard (giao diện web tại /ui) và node-red-contrib-web-worldmap (bản đồ tại /worldmap). Node-RED được đóng gói bằng Docker để dễ tái lập môi trường."),
  H2("2.5. Wokwi"),
  P("Wokwi là trình mô phỏng vi điều khiển trên web, hỗ trợ ESP32, DS18B20, relay, LED, buzzer và nút nhấn. Trong đồ án, Wokwi thay thế toàn bộ phần cứng; nhiệt độ DS18B20 được thay đổi bằng thanh trượt trong giao diện mô phỏng."));

// CHUONG 3
add(H1("CHƯƠNG 3. THIẾT KẾ HỆ THỐNG"),
  H2("3.1. Kiến trúc bốn tầng"),
  img("../docs/T12_so_do_4_tang_final.png", 1950, 1290, 520),
  CAP("Hình 3.1. Kiến trúc bốn tầng của hệ thống"),
  table([1.4, 5], [["Tầng", "Thành phần"],
    ["1. Thiết bị", "ESP32, DS18B20, relay (máy lạnh chính), LED xanh dương (máy nén dự phòng), buzzer, LED đỏ, nút vàng (lỗi cảm biến), nút xám (mất mạng)"],
    ["2. Mạng", "WiFi Wokwi-GUEST; MQTT broker công cộng broker.hivemq.com:1883"],
    ["3. Middleware", "Node-RED: R1 ngưỡng, R2 watchdog/LWT, R3 GPS theo lịch, R4 timeout lệnh, nhật ký sự kiện"],
    ["4. Ứng dụng", "Dashboard /ui (nhóm Tài xế, nhóm Nhân viên), Worldmap /worldmap, Adafruit IO (tùy chọn)"]]),
  H2("3.2. Nguyên tắc thiết kế: an toàn chạy tại thiết bị"),
  P("Logic an toàn (nhận biết nhiệt độ cao, bật máy nén dự phòng, còi, đèn) chạy hoàn toàn trên ESP32, không phụ thuộc Node-RED hay mạng. Node-RED chỉ giám sát, ra lệnh bổ sung và ghi nhật ký. Nhờ vậy khi mất mạng, hàng vẫn được bảo vệ."),
  H2("3.3. Máy trạng thái và hysteresis"),
  P("Firmware có ba trạng thái: NORMAL, WARNING, ALARM. Chuyển NORMAL→WARNING khi nhiệt độ > 7°C; chuyển sang ALARM khi > 8°C hoặc tăng ≥ 2°C trong 10 giây; quay về NORMAL khi < 6°C. Vùng chênh 6–8°C là hysteresis, tránh relay/máy nén bật tắt liên tục quanh ngưỡng. Nhiệt độ được lọc bằng trung bình trượt 5 mẫu, đọc mỗi giây."),
  H2("3.4. Bản đồ topic MQTT"),
  P("Tiền tố topic: dacn/cc28-7351/truck01 (mã riêng để không trùng nhóm khác trên broker công cộng). Tiền tố phải giống nhau trong sketch.ino và flows.json.", { keepNext: true }),
  CAP("Bảng 3.1. Bản đồ topic MQTT"),
  table([1.4, 1.4, 4.6], [["Topic", "Hướng", "Payload"],
    ["/telemetry", "ESP32 → Node-RED", '{"temp":4.5,"state":"NORMAL","main":true,"backup":false,"alarm":false,"sensor_ok":true} mỗi 3 s'],
    ["/event", "ESP32 → Node-RED", '{"type":"ALARM|WARNING|NORMAL|SENSOR_FAULT|SENSOR_OK|MAIN_COOLING_OFF|MAIN_COOLING_ON","temp":8.6}'],
    ["/ack", "ESP32 → Node-RED", '{"id":3,"ok":true,"main":true,"backup":true,"mute":false}'],
    ["/lwt", "ESP32/broker → Node-RED", "online / offline (QoS 1, retain)"],
    ["/cmd", "Node-RED → ESP32", '{"id":3,"mute":1} | {"id":4,"backup":1} | {"id":5,"main":0}'],
    ["/gps", "Node-RED → broker", '{"lat":10.77,"lon":106.70}']]),
  P("Luồng uplink gồm telemetry, event, ack, lwt; luồng downlink là cmd.", { before: 100 }),
  H2("3.5. Bốn luật tự động trên Node-RED"),
  CAP("Bảng 3.2. Bốn luật Node-RED"),
  table([0.7, 1.3, 5], [["Luật", "Loại", "Logic"],
    ["R1", "Ngưỡng", "3 mẫu liên tiếp > 8°C → gửi {backup:1}; 3 mẫu liên tiếp < 6°C → gửi {backup:0}. Biến context forced chống gửi lặp. Ba mẫu giúp chống báo giả do nhiễu một mẫu."],
    ["R2", "Trạng thái", "Node trigger 30 s (extend): không có telemetry → R2_NO_SIGNAL; topic /lwt = offline → R2_DEVICE_OFFLINE."],
    ["R3", "Lịch", "Inject mỗi 5 s, đi theo tuyến mô phỏng TP.HCM → Long An (9 điểm), publish /gps và cập nhật Worldmap."],
    ["R4", "Timeout", "Mọi lệnh đi qua node fn_cmd (gán id, lưu pending). Sau 5 s chưa có ACK → R4_CMD_TIMEOUT; có ACK → CMD_ACK kèm độ trễ (ms)."]]),
  H2("3.6. Giao diện Dashboard"),
  P("Tab “Cold Chain” có hai nhóm. Nhóm Tài xế: đồng hồ nhiệt độ (xanh/vàng/đỏ theo 7 và 8°C), dòng trạng thái (trạng thái, máy lạnh chính, dự phòng, còi, cảnh báo lỗi cảm biến) và nút Tắt còi. Nhóm Nhân viên giám sát: đồ thị nhiệt độ 10 phút, sự kiện gần nhất, nút Ép bật/Tắt dự phòng, nút mô phỏng máy lạnh chính hỏng/bật lại. Mỗi sự kiện còn hiện thành thông báo toast."));

// CHUONG 4
add(H1("CHƯƠNG 4. TRIỂN KHAI HỆ THỐNG"),
  H2("4.1. Tầng thiết bị – mạch Wokwi và firmware"),
  P("Mạch Wokwi (diagram.json) gồm ESP32 DevKit V1, DS18B20 với điện trở kéo lên 4,7 kΩ, relay, buzzer, hai LED (đỏ, xanh dương) mỗi LED qua điện trở 220 Ω, hai nút nhấn. Firmware sketch.ino dùng các thư viện PubSubClient, OneWire, DallasTemperature, ArduinoJson."),
  P("Các đặc điểm chính của firmware:", { keepNext: true }),
  B("Đọc DS18B20 mỗi 1 s, độ phân giải 10 bit, lọc trung bình trượt 5 mẫu; giá trị −127 bị bỏ, giữ trạng thái cũ."),
  B("Reconnect MQTT không chặn vòng loop, thử lại mỗi 5 s; đăng ký LWT “offline” (QoS 1, retain) và phát “online” sau khi kết nối."),
  B("Mỗi lệnh trên /cmd được trả ACK có cùng id. Lệnh mute chỉ tắt còi, máy nén dự phòng vẫn chạy."),
  B("Nút vàng bật/tắt giả lập lỗi cảm biến (LED đỏ nháy nhanh, phát SENSOR_FAULT). Nút xám bật/tắt giả lập mất mạng (WiFi.disconnect) nhưng ESP32 vẫn điều khiển tại chỗ."),
  H2("4.2. Tầng middleware – Node-RED trong Docker"),
  P("Node-RED chạy bằng Docker và nạp flows.json như sau:", { keepNext: true }),
  ...code("docker run -d -p 1880:1880 -v node_red_data:/data --name nodered nodered/node-red\ndocker exec nodered npm install --prefix /data \\\n    node-red-dashboard node-red-contrib-web-worldmap\ndocker restart nodered\ncurl -X POST localhost:1880/flows -H 'Content-Type: application/json' \\\n    -H 'Node-RED-Deployment-Type: full' --data @node-red/flows.json"),
  P("Nhật ký sự kiện: node fn_log gom log từ mọi luật, ghi vào file /data/events.log (append), hiển thị trong debug, ui_text và ui_toast. Xem log bằng lệnh: docker exec nodered cat /data/events.log.", { before: 100 }),
  H2("4.3. Tầng ứng dụng"),
  P("Dashboard truy cập tại http://localhost:1880/ui, bản đồ xe tại http://localhost:1880/worldmap. Adafruit IO là tùy chọn: node out_aio đang tắt; để bật cần điền username trong hai node fn_aio_t, fn_aio_g, nhập username và AIO key vào broker brk_aio, tạo feed temperature và location. Tin gửi lên Adafruit được giới hạn 1 tin/10 s để không vượt gói miễn phí."),
  H2("4.4. Kết quả biên dịch firmware"),
  P("Sketch được biên dịch bằng arduino-cli với core esp32:esp32 và board esp32doit-devkit-v1 (tương đương ESP32 DevKit V1 của Wokwi) cùng ArduinoJson 7.4.3, DallasTemperature 4.0.6, OneWire 2.3.8, PubSubClient. Kết quả: biên dịch thành công, chương trình chiếm 995.315 byte (75% bộ nhớ chương trình), biến toàn cục 50.452 byte (15% RAM). Lưu ý đã khẳng định được cú pháp và API tone()/noTone() hợp lệ với core hiện hành."));

// CHUONG 5
add(H1("CHƯƠNG 5. KIỂM THỬ VÀ KẾT QUẢ"),
  H2("5.1. Môi trường và phương pháp kiểm thử"),
  P("Node-RED thật chạy trong Docker (flows.json không đổi, chỉ trỏ broker về Mosquitto cục bộ để thử nghiệm lặp lại được và không gửi dữ liệu lên broker công cộng). Thiết bị ESP32 được mô phỏng bằng kịch bản Python tests/run_tests.py, cài đặt lại đúng logic sketch.ino (lọc 5 mẫu, hysteresis, luật tăng 2°C/10 s, xử lý /cmd và /ack, LWT, giả lập lỗi cảm biến và mất mạng). Các nút trên Dashboard được bấm tự động qua socket.io. Kết quả được đọc từ file /data/events.log của Node-RED."),
  P("Giới hạn: bộ kiểm thử này chứng minh logic firmware (qua bản cài đặt lại) và toàn bộ chuỗi Node-RED. Việc chạy sketch.ino thực trên Wokwi, kiểm tra tên chân nút nhấn trong diagram.json và mức kích hoạt của relay phải được nhóm xác nhận thêm trên Wokwi và đính ảnh/video minh chứng."),
  H2("5.2. Kết quả các test case"),
  CAP("Bảng 5.1. Kết quả kiểm thử TC01–TC15"),
  table([0.8, 2, 2.4, 1, 2.2], tcRows),
  P(`Tổng kết: ${nPass}/${R.length} bước kiểm thử đạt.`, { before: 100 }),
  H2("5.3. Nhật ký sự kiện minh chứng"),
  P("Trích nhật ký /data/events.log trong lần chạy kiểm thử (định dạng: thời gian | luật | nhiệt độ | hành động):", { keepNext: true }),
  ...code(fs.existsSync("../tests/events.log") ? fs.readFileSync("../tests/events.log", "utf8").split("\n").filter(Boolean).slice(0, 40).join("\n") : "(chưa có)"),
  H2("5.4. Các kịch bản bất thường"),
  table([2, 4.5, 3], [["Kịch bản", "Thao tác", "Kết quả"],
    ["1. Máy lạnh chính hỏng", "Nút dashboard → {main:0}", "Relay tắt, MAIN_COOLING_OFF; kéo > 8°C thì R1 bật dự phòng"],
    ["2. Lỗi cảm biến", "Nút vàng", "SENSOR_FAULT, LED đỏ nháy nhanh, dashboard “⚠ LỖI CẢM BIẾN”"],
    ["3. Mất mạng", "Nút xám", "ESP32 tự bật dự phòng; R2_NO_SIGNAL / R2_DEVICE_OFFLINE; bấm lại → DEVICE_ONLINE"],
    ["4. Lệnh timeout", "Mất mạng, bấm Tắt còi", "Sau 5 s: R4_CMD_TIMEOUT"],
    ["5. Tăng đột ngột", "4 → 7°C trong < 10 s", "ALARM nhờ luật tăng nhanh, dù chưa vượt 8°C"]]),
  H2("5.5. Nhận xét và phát hiện trong khi kiểm thử"),
  B("Luật tăng nhanh có ưu tiên cao hơn WARNING: nếu kéo thanh nhiệt độ từ 4°C thẳng lên 7,5°C trong vài giây, thiết bị vào ALARM thay vì WARNING. Đây là hành vi đúng thiết kế (ý nghĩa an toàn), nhưng khi quay video minh họa TC02 cần tăng nhiệt độ từ từ (mỗi bước < 2°C trong 10 s)."),
  B("Khi mất mạng, R2_NO_SIGNAL (30 s) đến trước R2_DEVICE_OFFLINE vì broker chỉ phát LWT sau khi hết thời gian keepalive (tối đa khoảng 1,5 lần keepalive)."),
  B("Bộ đếm over/ok và biến forced của R1 và bảng pending của R4 nằm trong bộ nhớ context mặc định, nên mất khi Node-RED khởi động lại."),
  B("Lọc 5 mẫu làm phát hiện tăng nhiệt chậm vài giây – đổi lấy giảm nhiễu."));

// CHUONG 6
add(H1("CHƯƠNG 6. KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN"),
  H2("6.1. Kết quả đạt được"),
  B("Hoàn thành hệ thống giám sát chuỗi lạnh đủ bốn tầng: thiết bị, mạng, middleware, ứng dụng."),
  B("Logic an toàn chạy tại ESP32, mất mạng vẫn tự bảo vệ hàng."),
  B("Bốn luật Node-RED (ngưỡng, watchdog/LWT, lịch GPS, timeout lệnh) và nhật ký sự kiện hoạt động đúng trong kiểm thử."),
  B("Cơ chế ACK + timeout cho biết lệnh có thật sự tới thiết bị."),
  H2("6.2. Hạn chế"),
  B("Broker công cộng không bảo mật, không xác thực; chỉ dùng dữ liệu mô phỏng."),
  B("GPS là dữ liệu mô phỏng theo tuyến định sẵn; máy nén dự phòng là LED."),
  B("Chưa có minh chứng chạy trên Wokwi cho toàn bộ test case; chưa chạy thử trên phần cứng thật."),
  H2("6.3. Hướng phát triển"),
  B("Dùng broker riêng có TLS và xác thực (username/mật khẩu hoặc chứng chỉ)."),
  B("Lưu dữ liệu dài hạn vào cơ sở dữ liệu chuỗi thời gian (InfluxDB) và xuất báo cáo truy vết."),
  B("Dùng module GPS thật, nhiều xe, cảnh báo qua SMS/Zalo/Email."),
  B("Bật persistent context của Node-RED để giữ trạng thái luật khi khởi động lại."));

add(H1np("TÀI LIỆU THAM KHẢO"),
  ...[
    "[1] OASIS, “MQTT Version 3.1.1”, OASIS Standard, 2014.",
    "[2] Espressif Systems, “ESP32 Series Datasheet”, https://www.espressif.com.",
    "[3] Maxim Integrated, “DS18B20 Programmable Resolution 1-Wire Digital Thermometer”, Datasheet.",
    "[4] Node-RED, “Node-RED Documentation”, https://nodered.org/docs/.",
    "[5] Wokwi, “Wokwi Docs – ESP32 simulator”, https://docs.wokwi.com.",
    "[6] N. O’Leary, “PubSubClient – Arduino Client for MQTT”, https://pubsubclient.knolleary.net.",
    "[7] HiveMQ, “MQTT Essentials”, https://www.hivemq.com/mqtt/.",
  ].map((t) => P(t, { noIndent: true, align: AlignmentType.LEFT })));

add(H1("PHỤ LỤC"),
  H2("Phụ lục A. Câu hỏi và trả lời chuẩn bị bảo vệ"),
  table([3.2, 5], [["Câu hỏi", "Trả lời"],
    ["Vì sao hysteresis 6/8°C?", "Tránh relay/máy nén bật tắt liên tục quanh ngưỡng."],
    ["Vì sao ESP32 tự xử lý, không chờ Node-RED?", "Mất mạng vẫn bảo vệ hàng."],
    ["LWT là gì?", "Broker tự báo offline khi thiết bị rớt đột ngột."],
    ["Vì sao R1 cần 3 mẫu?", "Chống báo giả do nhiễu một mẫu."],
    ["ACK + timeout để làm gì?", "Biết lệnh có thật sự tới thiết bị."],
    ["Vì sao topic có cc28-7351?", "Broker công cộng, tránh trùng nhóm khác."],
    ["Lọc 5 mẫu đánh đổi gì?", "Bớt nhiễu nhưng phát hiện chậm vài giây."],
    ["−127°C nghĩa là gì?", "DS18B20 mất kết nối; firmware bỏ mẫu."],
    ["Uplink/downlink là topic nào?", "telemetry, event, ack, lwt lên; cmd xuống."],
    ["Hạn chế của hệ thống?", "Broker công cộng không bảo mật; GPS mô phỏng; LED thay động cơ."]]),
  H2("Phụ lục B. Cấu trúc thư mục mã nguồn"),
  ...code("coldchain/\n  wokwi/sketch.ino, diagram.json, libraries.txt\n  node-red/flows.json\n  tests/run_tests.py, press_button.py, results.json, events.log\n  docs/ (sơ đồ 4 tầng, báo cáo tuần)\n  report/ (báo cáo Word, slide, kịch bản thuyết trình)"));

const doc = new Document({
  creator: "Nhóm Cold Chain", title: "Báo cáo đồ án IoT - Cold Chain",
  styles: {
    default: { document: { run: { font: FONT, size: SZ } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 28, bold: true }, paragraph: { spacing: { before: 240, after: 200 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: SZ, bold: true }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: SZ, bold: true, italics: true }, paragraph: { spacing: { before: 160, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [{ reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "–", alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 851, hanging: 284 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1701, right: 1134 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 24 })] })] }) },
    children: body,
  }],
});
Packer.toBuffer(doc).then((b) => { fs.mkdirSync("../report", { recursive: true }); fs.writeFileSync("../report/Bao_cao_do_an_ColdChain.docx", b); console.log("ok", b.length); });
