// Danh mục thể loại và phong cách của Xưởng Dựng Video (dữ liệu thuần, không import node
// vì UI import trực tiếp). Danh sách cố định trong mã: người dùng không thêm/sửa/xóa qua UI hay config.
//
// Cách thêm mục mới (chỉ thêm trong mã):
//  1. Thêm một đối tượng CvCatalogItem vào CV_GENRES hoặc CV_STYLES bên dưới.
//  2. id duy nhất, chỉ gồm [a-z0-9-]; name/summary đủ vi + en; swatch 3-5 mã hex (#rgb hoặc #rrggbb).
//  3. guide là chỉ dẫn tiếng Việt 4-8 câu cho coder: bảng màu, phông, nhịp chuyển động,
//     kỹ thuật dựng thuần bằng mã (CSS, SVG, Canvas 2D, WebGL) và điều cần tránh.
//  4. Với phong cách mới, thêm token cùng id vào config/codevideo/lib/tnf-styles.js.
//  5. Chạy: npx vitest run tests/codevideo/catalog.test.ts

import { CV_GENRES_MORE } from "./catalog-genres-more.js";
import { CV_STYLES_MORE } from "./catalog-styles-more.js";

export type CvCatalogItem = {
  id: string;
  name: { vi: string; en: string };
  summary: { vi: string; en: string };
  guide: string;
  swatch: string[];
};

const BASE_GENRES: readonly CvCatalogItem[] = [
  {
    id: "animation-2d",
    name: { vi: "Hoạt hình 2D", en: "2D Animation" },
    summary: {
      vi: "Nhân vật và hình khối phẳng chuyển động mượt, kể chuyện bằng hình.",
      en: "Flat characters and shapes moving smoothly, storytelling through visuals.",
    },
    guide:
      "Dựng bằng SVG hoặc Canvas 2D, mỗi nhân vật là nhóm hình vector có thể tách khớp và xoay quanh điểm neo. Dùng bảng màu hạn chế 4-6 màu, nền sáng hoặc đậm tương phản rõ với nhân vật. Chuyển động theo nguyên tắc hoạt hình: ease-in/ease-out, giãn nén nhẹ, chuyển động thứ cấp chậm hơn chính vài khung. Nhịp mỗi cảnh 2-4 giây, mỗi cảnh một ý duy nhất. Phông chữ tròn, dễ đọc, cỡ lớn cho phụ đề. Tránh dùng ảnh bitmap, tránh chuyển động tuyến tính cứng và tránh nhồi quá nhiều đối tượng cùng lúc.",
    swatch: ["#ff6b6b", "#ffd93d", "#4d96ff", "#6bcb77", "#2b2d42"],
  },
  {
    id: "scene-3d",
    name: { vi: "Dựng cảnh 3D", en: "3D Scene" },
    summary: {
      vi: "Cảnh 3D dựng bằng mã với camera chuyển động và ánh sáng.",
      en: "Code-built 3D scene with camera moves and lighting.",
    },
    guide:
      "Dựng bằng WebGL (three.js nếu có trong thư viện của dự án) hoặc phép chiếu giả 3D trên Canvas 2D khi không cần WebGL. Bảng màu tối trung tính làm nền, một màu nhấn cho vật thể chính, ánh sáng một nguồn chính cộng một nguồn viền. Camera đi theo quỹ đạo chậm hoặc dolly, mỗi cảnh 3-5 giây, dùng easing mượt thay vì dừng đột ngột. Mọi trạng thái phải tính từ thời gian khung hình, không dùng Math.random hay Date.now. Phông chữ không chân đậm cho tiêu đề phủ lên cảnh. Tránh vật thể quá nhiều đa giác, tránh nhiễu hạt và tránh đổ bóng mềm tốn kém.",
    swatch: ["#0b1020", "#1f2a52", "#5ac8fa", "#ff9f43", "#f1f5f9"],
  },
  {
    id: "explainer",
    name: { vi: "Giải thích", en: "Explainer" },
    summary: {
      vi: "Video giải thích khái niệm bằng sơ đồ, biểu tượng và chữ rõ ràng.",
      en: "Concept explainer using diagrams, icons and clear text.",
    },
    guide:
      "Dựng bằng HTML/CSS cho chữ và SVG cho sơ đồ, biểu tượng, mũi tên vẽ dần bằng stroke-dashoffset. Bảng màu sáng sạch, một màu chủ đạo cho ý chính và một màu nhấn cho điểm cần chú ý. Phông chữ không chân dễ đọc, tiêu đề cỡ lớn, mỗi màn tối đa 2 dòng chữ chính. Nhịp chậm vừa phải: mỗi ý 3-5 giây, hiện lần lượt từng phần theo thứ tự nói. Chuyển cảnh bằng trượt hoặc mờ dần ngắn. Tránh đoạn chữ dài, tránh hiệu ứng lòe loẹt làm rối nội dung và tránh dùng quá 3 màu trong một sơ đồ.",
    swatch: ["#ffffff", "#f1f5f9", "#2563eb", "#f59e0b", "#0f172a"],
  },
  {
    id: "post-fx",
    name: { vi: "Xử lý hậu kỳ", en: "Post-processing" },
    summary: {
      vi: "Hiệu ứng hình ảnh kiểu hậu kỳ: bóng mờ, nhiễu, quang sai, chuyển cảnh.",
      en: "Post-production style visual effects: glow, grain, aberration, transitions.",
    },
    guide:
      "Dựng bằng Canvas 2D và bộ lọc CSS/SVG (filter, mix-blend-mode), hoặc shader WebGL cho hiệu ứng toàn khung. Bảng màu theo chất liệu gốc, thêm lớp chỉnh màu (grade) nhất quán, ví dụ tông ấm cho bóng và tông lạnh cho vùng sáng. Hiệu ứng như glow, nhiễu hạt, quang sai màu, rung nhẹ chỉ ở mức vừa phải và đồng bộ với nhịp. Chuyển cảnh 0.3-0.8 giây, dùng đường cong ease rõ ràng. Nhiễu hạt phải sinh từ hàm băm theo số khung, không dùng Math.random. Tránh lạm dụng hiệu ứng che mất nội dung, tránh chớp sáng mạnh gây khó chịu.",
    swatch: ["#111111", "#ff2e63", "#08d9d6", "#eaeaea"],
  },
  {
    id: "tvc",
    name: { vi: "TVC", en: "TVC" },
    summary: {
      vi: "Quảng cáo ngắn nhịp nhanh, thông điệp sản phẩm rõ và lời kêu gọi hành động.",
      en: "Fast-paced short ad with a clear product message and call to action.",
    },
    guide:
      "Dựng bằng CSS, SVG và Canvas 2D, ưu tiên bố cục chắc chắn với sản phẩm hoặc thương hiệu ở trung tâm. Bảng màu theo nhận diện thương hiệu: một màu chủ đạo táo bạo, một màu nhấn cho nút kêu gọi và nền tương phản mạnh. Phông chữ đậm, cỡ rất lớn, khẩu hiệu tối đa 6 từ mỗi màn. Nhịp nhanh, mỗi cảnh 1-2 giây, cắt theo nhịp, dùng chuyển động có đà rồi dừng gọn. Cảnh cuối giữ logo và lời kêu gọi ít nhất 2 giây. Tránh thông tin dài dòng, tránh chữ nhỏ khó đọc và tránh quá nhiều thông điệp trong một đoạn.",
    swatch: ["#e63946", "#f1faee", "#1d3557", "#ffb703"],
  },
  {
    id: "product-demo",
    name: { vi: "Giới thiệu sản phẩm", en: "Product Demo" },
    summary: {
      vi: "Trình bày tính năng sản phẩm theo từng bước, có cận cảnh và chú thích.",
      en: "Step-by-step feature showcase with close-ups and callouts.",
    },
    guide:
      "Dựng bằng HTML/CSS và SVG: sản phẩm hoặc ảnh chụp màn hình ở giữa, chú thích bằng đường dẫn và chấm nhấn. Bảng màu nền sạch, một màu thương hiệu cho điểm nhấn. Mỗi tính năng một cảnh 3-4 giây, thu phóng nhẹ về vùng cần xem. Phông chữ không chân đậm vừa, nhãn ngắn dưới 5 từ. Tránh che sản phẩm bằng chữ và tránh chuyển động quá nhanh.",
    swatch: ["#f8fafc","#0ea5e9","#0f172a","#f97316"],
  },
  {
    id: "kinetic-typography",
    name: { vi: "Chữ chuyển động", en: "Kinetic Typography" },
    summary: {
      vi: "Chữ là nhân vật chính, nhảy theo nhịp lời nói hoặc nhạc.",
      en: "Type as the hero, moving with the beat of speech or music.",
    },
    guide:
      "Dựng bằng HTML/CSS với từng từ là một phần tử, định vị và biến đổi theo hàm của thời gian. Bảng màu tương phản mạnh, nền đặc và chữ cỡ rất lớn. Mỗi từ khóa vào cảnh bằng trượt, nảy hoặc xoay trong 0.2-0.4 giây, đúng nhịp. Phông chữ không chân đậm, đổi cỡ và độ đậm để tạo thứ bậc. Tránh quá nhiều từ cùng lúc và tránh chữ ra khỏi vùng an toàn.",
    swatch: ["#111111","#ffe600","#ff3d71","#ffffff"],
  },
  {
    id: "data-viz",
    name: { vi: "Biểu đồ dữ liệu", en: "Data Visualization" },
    summary: {
      vi: "Biểu đồ và số liệu động, kể câu chuyện bằng con số.",
      en: "Animated charts and figures that tell a story with numbers.",
    },
    guide:
      "Dựng bằng SVG hoặc Canvas 2D, các cột và đường vẽ dần theo thời gian, số đếm lên bằng hàm làm tròn. Bảng màu tối đa 4 màu có phân biệt rõ cho từng chuỗi dữ liệu. Mỗi biểu đồ giữ 4-6 giây, làm nổi bật một điểm chính bằng màu nhấn. Phông chữ số cùng độ rộng, nhãn trục nhỏ nhưng đủ đọc. Tránh biểu đồ 3D, tránh trục cắt cụt gây hiểu nhầm và tránh số liệu ngẫu nhiên.",
    swatch: ["#0b1220","#38bdf8","#a3e635","#fb7185","#e2e8f0"],
  },
  {
    id: "infographic",
    name: { vi: "Đồ họa thông tin", en: "Infographic" },
    summary: {
      vi: "Thông tin cô đọng thành biểu tượng, số lớn và khối màu.",
      en: "Condensed information as icons, big numbers and colour blocks.",
    },
    guide:
      "Dựng bằng SVG và CSS với lưới khối, biểu tượng đơn giản và số liệu cỡ lớn. Bảng màu 3-4 màu nền phẳng, mỗi khối thông tin một màu. Các khối vào lần lượt theo thứ tự đọc, cách nhau 0.3-0.5 giây. Phông chữ không chân, số rất đậm, mô tả ngắn một dòng. Tránh nhồi quá 6 khối một màn và tránh biểu tượng nhiều chi tiết.",
    swatch: ["#fff7ed","#ea580c","#0d9488","#1e293b"],
  },
  {
    id: "tutorial-howto",
    name: { vi: "Hướng dẫn từng bước", en: "Tutorial / How-to" },
    summary: {
      vi: "Các bước đánh số rõ ràng, mỗi bước một hình minh họa.",
      en: "Clearly numbered steps, one illustration per step.",
    },
    guide:
      "Dựng bằng HTML/CSS, số bước cỡ lớn ở góc, hình minh họa SVG ở giữa và một câu hướng dẫn bên dưới. Bảng màu sáng dịu, màu nhấn cho số bước và vùng thao tác. Mỗi bước 4-6 giây, thanh tiến độ mảnh ở đáy cho biết đang ở bước nào. Phông chữ dễ đọc, câu lệnh ngắn bắt đầu bằng động từ. Tránh bước dài hơn 2 dòng chữ và tránh chuyển cảnh gây xao nhãng.",
    swatch: ["#f1f5f9","#2563eb","#16a34a","#0f172a"],
  },
  {
    id: "lyric-video",
    name: { vi: "Video lời bài hát", en: "Lyric Video" },
    summary: {
      vi: "Lời hiện theo nhịp nhạc trên nền hình động nhẹ.",
      en: "Lyrics appearing on the beat over soft moving backgrounds.",
    },
    guide:
      "Dựng bằng HTML/CSS cho lời và Canvas 2D cho nền, mốc thời gian từng câu lấy từ một mảng cố định. Bảng màu theo tâm trạng bài hát, nền tối và chữ sáng. Câu hiện bằng mờ dần hoặc trượt ngắn, câu cũ mờ đi khi câu mới đến. Phông chữ lớn dễ đọc, canh giữa, tối đa 2 dòng. Tránh nền quá rối làm chìm lời và tránh lời lệch nhịp.",
    swatch: ["#14101f","#c084fc","#f472b6","#fef3c7"],
  },
  {
    id: "logo-reveal",
    name: { vi: "Hiện logo", en: "Logo Reveal" },
    summary: {
      vi: "Màn hiện logo ngắn, gọn, có điểm nhấn thương hiệu.",
      en: "Short, crisp logo reveal with a brand flourish.",
    },
    guide:
      "Dựng bằng SVG: logo vẽ nét rồi tô màu, hoặc ghép từ các mảnh trượt vào đúng vị trí. Bảng màu theo nhận diện thương hiệu, nền đơn sắc. Tổng thời lượng 3-5 giây, giữ logo đứng yên ít nhất 1 giây ở cuối. Một hiệu ứng ánh sáng quét ngang là đủ làm điểm nhấn. Tránh hiệu ứng rườm rà và tránh đổi màu thương hiệu.",
    swatch: ["#0a0a0a","#ffffff","#d4af37","#1d4ed8"],
  },
  {
    id: "social-short",
    name: { vi: "Video dọc ngắn", en: "Social Short" },
    summary: {
      vi: "Video dọc 9:16 nhịp nhanh cho mạng xã hội, chữ lớn, mở đầu bắt mắt.",
      en: "Fast 9:16 vertical video for social feeds, big text, strong hook.",
    },
    guide:
      "Dựng bằng HTML/CSS trong khung dọc 1080x1920, chữ nằm trong vùng an toàn giữa. Bảng màu đậm, bão hòa vừa, nền tương phản mạnh với phụ đề. Một câu móc trong 1.5 giây đầu, mỗi cảnh sau đó 1-2 giây, có phụ đề lớn. Phông chữ đậm cỡ lớn, bóng đổ nhẹ giúp đọc trên mọi nền. Tránh chữ sát mép và tránh đoạn dài hơn 30 giây.",
    swatch: ["#ff2d55","#ffd60a","#101010","#ffffff"],
  },
  {
    id: "testimonial",
    name: { vi: "Lời chứng thực", en: "Testimonial" },
    summary: {
      vi: "Trích lời khách hàng kèm tên, chức danh và ảnh đại diện.",
      en: "A customer quote with name, role and avatar.",
    },
    guide:
      "Dựng bằng HTML/CSS: dấu trích dẫn lớn, câu trích canh trái, khung ảnh tròn và tên bên dưới. Bảng màu ấm, đáng tin, nền sáng. Mỗi lời chứng 5-7 giây, chữ hiện từng cụm theo nhịp đọc. Phông chữ có chân cho câu trích, không chân cho tên. Tránh trích dài trên 25 từ và tránh ảnh bitmap méo tỉ lệ.",
    swatch: ["#fffbeb","#b45309","#1c1917","#fde68a"],
  },
  {
    id: "event-promo",
    name: { vi: "Quảng bá sự kiện", en: "Event Promo" },
    summary: {
      vi: "Thông báo sự kiện với ngày giờ, địa điểm và lời mời tham gia.",
      en: "Event announcement with date, venue and a call to join.",
    },
    guide:
      "Dựng bằng HTML/CSS và SVG: tên sự kiện cỡ lớn, ngày giờ trong khối nổi bật, địa điểm có biểu tượng ghim. Bảng màu rực, nền đậm và chữ sáng. Nhịp nhanh vừa, ngày giờ hiện cuối cùng và giữ 3 giây. Phông chữ đậm, khoảng cách chữ rộng cho tên sự kiện. Tránh thiếu địa chỉ liên hệ và tránh quá 3 màu nhấn.",
    swatch: ["#1e1b4b","#f43f5e","#fbbf24","#f8fafc"],
  },
  {
    id: "real-estate-tour",
    name: { vi: "Tham quan công trình", en: "Property / Site Tour" },
    summary: {
      vi: "Lướt qua các không gian, có nhãn tên khu vực và thông số chính.",
      en: "A glide through spaces with area labels and key specs.",
    },
    guide:
      "Dựng bằng ảnh tư liệu hoặc cảnh 3D đơn giản, camera trượt hoặc thu phóng chậm kiểu Ken Burns. Bảng màu trung tính sang trọng, nhãn khu vực nền mờ. Mỗi không gian 3-4 giây, thông số hiện ở góc dưới. Phông chữ không chân thanh, cỡ vừa. Tránh chuyển cảnh gắt và tránh nhãn che hình.",
    swatch: ["#f5f5f4","#44403c","#a16207","#0e7490"],
  },
  {
    id: "photo-slideshow",
    name: { vi: "Trình chiếu ảnh", en: "Photo Slideshow" },
    summary: {
      vi: "Chuỗi ảnh với chuyển cảnh mượt và chú thích ngắn.",
      en: "A run of photos with smooth transitions and short captions.",
    },
    guide:
      "Dựng bằng HTML/CSS: mỗi ảnh phủ kín khung, thu phóng rất chậm, chuyển cảnh mờ chồng 0.6 giây. Bảng màu theo ảnh, chú thích chữ trắng trên dải tối trong suốt. Mỗi ảnh 3-5 giây. Phông chữ không chân nhẹ, canh trái hoặc giữa. Tránh ảnh mờ, kéo giãn sai tỉ lệ và nhiều kiểu chuyển cảnh khác nhau.",
    swatch: ["#0f0f0f","#e5e5e5","#f59e0b","#64748b"],
  },
  {
    id: "news-ticker",
    name: { vi: "Bản tin chạy chữ", en: "News Ticker" },
    summary: {
      vi: "Khung tin tức với tiêu đề, dòng chữ chạy và logo kênh.",
      en: "News frame with headline, scrolling ticker and channel logo.",
    },
    guide:
      "Dựng bằng HTML/CSS: dải tiêu đề phía dưới, dòng chữ chạy ngang với tốc độ đều tính từ thời gian. Bảng màu đỏ xanh đậm kiểu truyền hình, chữ trắng. Tiêu đề hiện bằng trượt từ trái, thay mỗi 5-6 giây. Phông chữ không chân đậm, chữ hoa cho tiêu đề. Tránh dòng chạy quá nhanh và tránh tiêu đề dài trên 12 từ.",
    swatch: ["#b91c1c","#1e3a8a","#f8fafc","#facc15"],
  },
  {
    id: "countdown-teaser",
    name: { vi: "Đếm ngược", en: "Countdown Teaser" },
    summary: {
      vi: "Đếm ngược hồi hộp dẫn tới một lần công bố.",
      en: "A tense countdown leading to a reveal.",
    },
    guide:
      "Dựng bằng Canvas 2D hoặc SVG: số lớn ở giữa, vòng tròn tiến độ quanh số, mỗi giây một nhịp xung. Bảng màu tối, số sáng, màu nhấn đỏ cam ở những giây cuối. Số cuối bùng sáng rồi chuyển thẳng sang nội dung công bố. Phông chữ số đậm, cùng độ rộng. Tránh chớp sáng mạnh và tránh đếm sai nhịp với thời gian.",
    swatch: ["#09090b","#fafafa","#f97316","#ef4444"],
  },
  {
    id: "quote-card",
    name: { vi: "Thẻ trích dẫn", en: "Quote Card" },
    summary: {
      vi: "Một câu nói đáng nhớ trên nền đẹp, hiện chậm rãi.",
      en: "One memorable line on a handsome background, revealed slowly.",
    },
    guide:
      "Dựng bằng HTML/CSS: câu trích canh giữa, nguồn nhỏ bên dưới, một họa tiết nền rất nhẹ. Bảng màu 2-3 màu hài hòa, độ tương phản cao cho chữ. Câu hiện từng dòng, mỗi dòng 0.6 giây, giữ trọn câu ít nhất 3 giây. Phông chữ có chân thanh lịch cho câu trích. Tránh nhiều hơn một câu và tránh họa tiết nền chọi với chữ.",
    swatch: ["#1c1917","#fafaf9","#d6a85c","#57534e"],
  },
  {
    id: "music-visualizer",
    name: { vi: "Hình ảnh theo nhạc", en: "Music Visualizer" },
    summary: {
      vi: "Cột, vòng và sóng nhảy theo biên độ âm thanh định sẵn.",
      en: "Bars, rings and waves moving with a fixed amplitude track.",
    },
    guide:
      "Dựng bằng Canvas 2D: các cột hoặc vòng cung có chiều cao lấy từ mảng biên độ tính trước theo khung hình. Bảng màu tối với dải chuyển sắc rực cho phần tử chính. Nhịp mạnh làm cả khung rung hoặc phồng nhẹ. Phông chữ cho tiêu đề bài hát đặt ở góc. Tránh dùng Math.random, hãy sinh biên độ bằng hàm sin và hàm băm theo số khung.",
    swatch: ["#0a0612","#7c3aed","#06b6d4","#f472b6","#fde047"],
  },
  {
    id: "process-timeline",
    name: { vi: "Dòng thời gian quy trình", en: "Process Timeline" },
    summary: {
      vi: "Các mốc nối nhau trên một đường thời gian rõ ràng.",
      en: "Milestones linked along a clear timeline.",
    },
    guide:
      "Dựng bằng SVG: đường trục vẽ dần, mỗi mốc là một chấm và nhãn hiện ra khi đường chạm tới. Bảng màu sáng, mốc quan trọng dùng màu nhấn. Mỗi mốc 1.5-2.5 giây, camera trượt theo trục. Phông chữ không chân, ngày tháng đậm. Tránh quá 7 mốc một cảnh và tránh nhãn đè lên nhau.",
    swatch: ["#f8fafc","#0369a1","#f59e0b","#334155"],
  },
  {
    id: "comparison",
    name: { vi: "So sánh", en: "Comparison" },
    summary: {
      vi: "Đặt hai phương án cạnh nhau với tiêu chí và kết luận.",
      en: "Two options side by side with criteria and a verdict.",
    },
    guide:
      "Dựng bằng HTML/CSS chia đôi khung, mỗi bên một màu, các tiêu chí hiện thành từng hàng. Bảng màu phân biệt rõ hai bên, kết luận dùng màu nhấn thứ ba. Mỗi hàng hiện cách nhau 0.8 giây, dấu tích hoặc dấu gạch hiện kèm. Phông chữ không chân, nhãn tiêu chí ở giữa. Tránh thiên vị trực quan và tránh quá 5 tiêu chí.",
    swatch: ["#ffffff","#2563eb","#dc2626","#16a34a","#0f172a"],
  },
  {
    id: "comic-story",
    name: { vi: "Truyện tranh chuyển động", en: "Comic Storytelling" },
    summary: {
      vi: "Các ô tranh hiện lần lượt kèm bong bóng thoại.",
      en: "Panels appearing in turn with speech bubbles.",
    },
    guide:
      "Dựng bằng SVG và CSS: khung ô tranh viền dày, nhân vật vector, bong bóng thoại có đuôi. Bảng màu rực nền sáng, nét đen. Mỗi ô hiện bằng trượt hoặc nảy, đọc theo thứ tự trái sang phải, 2-3 giây mỗi ô. Phông chữ kiểu truyện tranh, chữ hoa. Tránh lời thoại dài và tránh ô tranh chồng nhau gây khó đọc.",
    swatch: ["#fff7cc","#e63946","#1d3557","#111111"],
  },
  {
    id: "whiteboard",
    name: { vi: "Bảng trắng", en: "Whiteboard" },
    summary: {
      vi: "Nét vẽ tay xuất hiện dần trên nền bảng trắng.",
      en: "Hand-drawn strokes appearing on a whiteboard.",
    },
    guide:
      "Dựng bằng SVG với stroke-dashoffset để các nét hiện dần như đang vẽ, hình đơn giản nét mảnh. Bảng màu nền trắng, nét đen và hai màu bút nhấn. Mỗi ý vẽ trong 3-5 giây rồi xóa hoặc dịch khung sang ý mới. Phông chữ viết tay hoặc không chân tròn. Tránh hình quá chi tiết và tránh nét quá đều như máy.",
    swatch: ["#ffffff","#111827","#2563eb","#dc2626"],
  },
  {
    id: "showcase-reel",
    name: { vi: "Giới thiệu kỹ thuật", en: "Technical Showcase" },
    summary: {
      vi: "Trình bày thông số, sơ đồ và ưu điểm của thiết bị hay công trình kỹ thuật.",
      en: "Specs, diagrams and strengths of equipment or an engineering project.",
    },
    guide:
      "Dựng bằng SVG cho sơ đồ mặt cắt, kích thước dựng bằng đường dim và chữ nhỏ rõ nét. Bảng màu xanh thép, xám và một màu nhấn cam cho số liệu chính. Mỗi thông số 3-4 giây, đường dẫn vẽ dần tới bộ phận được nói tới. Phông chữ không chân gọn, số liệu đậm. Tránh sơ đồ quá nhiều đường và tránh sai tỉ lệ hình học.",
    swatch: ["#0f1c2e","#4b6a88","#ff8a1f","#e8eef5"],
  },
  {
    id: "trailer-teaser",
    name: { vi: "Trailer / Teaser", en: "Trailer / Teaser" },
    summary: {
      vi: "Cắt nhanh các khoảnh khắc, tiêu đề lớn và nhịp dồn tới đoạn kết.",
      en: "Quick cuts, big titles and a build toward the finale.",
    },
    guide:
      "Dựng bằng Canvas 2D và CSS: các cảnh ngắn cắt theo nhịp, tiêu đề lớn có khoảng đen giữa các cảnh. Bảng màu điện ảnh tối, một màu nhấn lạnh hoặc ấm. Nhịp tăng dần từ 3 giây xuống 0.5 giây mỗi cảnh. Phông chữ không chân mảnh hoa, khoảng cách chữ rộng. Tránh hé lộ hết nội dung và tránh tiếng ồn hình ảnh vô nghĩa.",
    swatch: ["#050505","#e5e5e5","#b91c1c","#0e7490"],
  },
  {
    id: "intro-outro",
    name: { vi: "Mở đầu và kết thúc", en: "Intro / Outro" },
    summary: {
      vi: "Đoạn mở và đoạn đóng tái sử dụng được, có logo và kêu gọi theo dõi.",
      en: "A reusable opening and closing with logo and a follow call.",
    },
    guide:
      "Dựng bằng SVG và CSS: tiêu đề và logo vào cảnh bằng chuyển động nhất quán, đoạn đóng có nút kêu gọi và liên kết. Bảng màu theo thương hiệu. Đoạn mở 2-4 giây, đoạn đóng 4-6 giây. Phông chữ thương hiệu, tên kênh cỡ lớn. Tránh đoạn mở dài làm khán giả bỏ đi và tránh nhiều hơn một lời kêu gọi.",
    swatch: ["#111827","#6366f1","#f9fafb","#fbbf24"],
  },
  {
    id: "ui-walkthrough",
    name: { vi: "Hướng dẫn giao diện", en: "UI Walkthrough" },
    summary: {
      vi: "Mô phỏng thao tác trên giao diện phần mềm, con trỏ di chuyển và nhấp.",
      en: "A simulated tour of a software UI with a moving cursor and clicks.",
    },
    guide:
      "Dựng bằng HTML/CSS: khung cửa sổ giả, con trỏ SVG đi theo đường cong và vòng sóng khi nhấp. Bảng màu theo giao diện thật, vùng cần chú ý được làm nổi bằng khung sáng. Mỗi thao tác 2-3 giây, thu phóng vào vùng đang thao tác. Phông chữ giao diện hệ thống. Tránh con trỏ nhảy tức thời và tránh để giao diện quá nhỏ không đọc được.",
    swatch: ["#f3f4f6","#3b82f6","#111827","#10b981"],
  },
  {
    id: "faq-qa",
    name: { vi: "Hỏi đáp nhanh", en: "FAQ / Q&A" },
    summary: {
      vi: "Câu hỏi hiện trước, câu trả lời gọn hiện sau, lần lượt từng cặp.",
      en: "A question first, a tight answer after, pair by pair.",
    },
    guide:
      "Dựng bằng HTML/CSS: câu hỏi trong bong bóng lớn phía trên, câu trả lời hiện bên dưới bằng trượt ngắn. Bảng màu sáng với hai màu phân biệt hỏi và đáp. Mỗi cặp 5-7 giây, câu trả lời không quá 2 dòng. Phông chữ không chân dễ đọc, câu hỏi đậm. Tránh nhiều hơn 5 cặp trong một video và tránh câu trả lời dài dòng.",
    swatch: ["#f8fafc","#7c3aed","#0891b2","#0f172a"],
  },
];

const BASE_STYLES: readonly CvCatalogItem[] = [
  {
    id: "pixel-art",
    name: { vi: "Pixel Art", en: "Pixel Art" },
    summary: {
      vi: "Ảnh điểm vuông kiểu game 8-bit, bảng màu giới hạn.",
      en: "8-bit game look with blocky pixels and a limited palette.",
    },
    guide:
      "Vẽ trên Canvas 2D ở độ phân giải nhỏ (ví dụ 320x180) rồi phóng to nguyên số với imageSmoothingEnabled = false và CSS image-rendering: pixelated. Dùng bảng màu 4-8 màu cố định, nền tối, viền đen dày một điểm ảnh. Phông chữ điểm ảnh (vẽ bằng bitmap tự dựng hoặc phông hệ thống monospace đậm). Chuyển động theo bước rời rạc 8-12 khung/giây, vị trí làm tròn về số nguyên. Hiệu ứng chuyển cảnh dạng khối vuông hoặc quét dòng. Tránh làm mờ, đổ bóng mềm, gradient và tọa độ lẻ.",
    swatch: ["#1a1c2c", "#5d275d", "#b13e53", "#ef7d57", "#ffcd75"],
  },
  {
    id: "hud",
    name: { vi: "HUD", en: "HUD" },
    summary: {
      vi: "Giao diện hiển thị kiểu khoa học viễn tưởng với khung, số liệu và đường quét.",
      en: "Sci-fi heads-up display with frames, readouts and scan lines.",
    },
    guide:
      "Dựng bằng SVG và Canvas 2D với nét mảnh 1-2px, khung góc vát, vòng cung và thang đo. Bảng màu nền gần đen, nét chính xanh lục hoặc xanh lơ phát sáng, màu cảnh báo cam đỏ dùng tiết kiệm. Phông chữ monospace, chữ hoa, khoảng cách chữ rộng. Chuyển động kiểu máy: gõ chữ từng ký tự, đếm số, đường quét chạy ngang, nhấp nháy theo nhịp đều. Dùng filter drop-shadow nhẹ để tạo vầng sáng. Tránh nền sáng, tránh quá nhiều lớp chồng làm rối và tránh số liệu ngẫu nhiên không ổn định giữa các lần dựng.",
    swatch: ["#050b14", "#00e5ff", "#00ff9c", "#ff5c33", "#c8f3ff"],
  },
  {
    id: "bauhaus",
    name: { vi: "Bauhaus", en: "Bauhaus" },
    summary: {
      vi: "Hình học cơ bản, màu nguyên sắc, bố cục bất đối xứng táo bạo.",
      en: "Basic geometry, primary colors and bold asymmetric layouts.",
    },
    guide:
      "Dựng bằng SVG và CSS với hình tròn, vuông, tam giác và đường thẳng dày. Bảng màu nguyên sắc đỏ, vàng, xanh dương cùng đen và trắng trên nền kem. Phông chữ không chân hình học đậm, chữ hoa, có thể xoay 90 độ làm điểm nhấn. Chuyển động dứt khoát: trượt, xoay bội số của 45 độ, thay đổi tỉ lệ theo bước, easing nhẹ và gọn. Bố cục theo lưới, bất đối xứng, có khoảng trắng rộng. Tránh gradient, bóng đổ, nét cong trang trí và quá 4 màu trong một khung.",
    swatch: ["#e63946", "#f4c430", "#1d4e89", "#111111", "#f5efe0"],
  },
  {
    id: "flat-vector",
    name: { vi: "Flat Vector", en: "Flat Vector" },
    summary: {
      vi: "Hình vector phẳng, màu tươi, không bóng đổ, gọn và hiện đại.",
      en: "Flat vector shapes, bright colors, no shadows, clean and modern.",
    },
    guide:
      "Dựng bằng SVG với hình khối phẳng, góc bo tròn và biểu tượng đơn giản cùng độ dày nét. Bảng màu tươi 5-6 màu hài hòa, một màu nền đồng nhất, một màu nhấn. Phông chữ không chân tròn, đậm vừa, dễ đọc. Chuyển động mượt kiểu spring nhẹ, vào cảnh bằng thu phóng hoặc trượt, thời lượng 0.4-0.8 giây. Giữ khoảng cách và lưới đều, bo góc nhất quán. Tránh bóng đổ, gradient phức tạp, họa tiết chi tiết và hiệu ứng ảnh chụp.",
    swatch: ["#ff7a59", "#ffc857", "#3ec1d3", "#6a4c93", "#f6f7f9"],
  },
  {
    id: "aurora-glass",
    name: { vi: "Aurora & Glassmorphism", en: "Aurora & Glassmorphism" },
    summary: {
      vi: "Nền cực quang chuyển sắc mềm với thẻ kính mờ nổi lên.",
      en: "Soft shifting aurora backgrounds with frosted glass cards.",
    },
    guide:
      "Nền dựng bằng vài khối gradient tròn lớn làm mờ bằng CSS filter: blur hoặc Canvas 2D, trôi chậm theo hàm sin của thời gian. Thẻ kính dùng backdrop-filter: blur, nền trắng độ trong suốt 10-20%, viền sáng mảnh 1px và bóng mềm. Bảng màu tím, xanh lơ, hồng và xanh lá trên nền xanh đen sâu, chữ trắng. Phông chữ không chân thanh thoát, tiêu đề cỡ lớn, độ đậm vừa. Nhịp chuyển động chậm, 4-8 giây mỗi vòng trôi, thẻ vào cảnh bằng mờ dần và nổi lên nhẹ. Tránh chữ xám nhạt trên kính khó đọc, tránh quá nhiều thẻ chồng và tránh màu bão hòa gắt.",
    swatch: ["#0a0f2c", "#7b5cff", "#2ee6d6", "#ff7ad9", "#c9ffbf"],
  },
  {
    id: "swiss-minimal",
    name: { vi: "Swiss Minimal", en: "Swiss Minimal" },
    summary: {
      vi: "Tối giản kiểu Thụy Sĩ: lưới chặt, chữ lớn, nhiều khoảng trắng.",
      en: "Swiss-style minimalism: strict grid, large type, generous whitespace.",
    },
    guide:
      "Dựng bằng HTML/CSS với lưới 12 cột, căn trái, chữ là đối tượng chính. Bảng màu trắng hoặc đen với một màu nhấn đỏ duy nhất. Phông chữ không chân kiểu Helvetica, chỉ dùng hai cỡ và hai độ đậm. Chuyển động tiết chế: trượt ngang ngắn, hiện dần theo từng dòng, easing chuẩn, 0.4-0.6 giây. Nhịp đều, mỗi màn một thông tin. Tránh trang trí, bóng đổ, biểu tượng nhiều màu và canh giữa tràn lan.",
    swatch: ["#ffffff", "#111111", "#e10600", "#9a9a9a"],
  },
  {
    id: "neon-synthwave",
    name: { vi: "Neon Synthwave", en: "Neon Synthwave" },
    summary: {
      vi: "Thẩm mỹ thập niên 80: neon tím hồng, lưới phối cảnh và mặt trời lặn.",
      en: "80s aesthetic: purple-pink neon, perspective grid and a setting sun.",
    },
    guide:
      "Dựng bằng Canvas 2D hoặc SVG: lưới phối cảnh chạy về chân trời, mặt trời sọc ngang, núi đa giác. Bảng màu nền tím đen, nét neon hồng, xanh lơ và vàng cam, vầng sáng bằng shadowBlur hoặc filter drop-shadow. Phông chữ chrome đậm hoặc không chân nghiêng, chữ hoa. Lưới trôi liên tục về phía người xem với tốc độ đều, chữ vào cảnh bằng nhấp nháy neon. Nhịp trung bình, 3-4 giây mỗi cảnh. Tránh ánh sáng trắng cháy, tránh quá nhiều vầng sáng làm mất chi tiết và tránh phối màu ngoài bảng neon.",
    swatch: ["#120458", "#ff2a6d", "#05d9e8", "#ffb86c", "#7a04eb"],
  },
  {
    id: "paper-cutout",
    name: { vi: "Paper Cutout", en: "Paper Cutout" },
    summary: {
      vi: "Hình cắt giấy xếp lớp với bóng đổ nhẹ, cảm giác thủ công.",
      en: "Layered paper cutouts with soft shadows and a handmade feel.",
    },
    guide:
      "Dựng bằng SVG và CSS, mỗi hình là một lớp giấy với đường viền hơi lệch và box-shadow hoặc drop-shadow mềm phía dưới để tạo độ dày. Bảng màu giấy ấm: kem, cam đất, xanh lá dịu, xanh dương nhạt, nâu. Phông chữ có chân hoặc không chân tròn kiểu thủ công, chữ như cắt từ giấy. Chuyển động kiểu stop-motion 8-12 khung/giây, các lớp trượt vào lệch pha nhau vài khung. Có thể thêm họa tiết giấy bằng nhiễu SVG feTurbulence với seed cố định. Tránh chuyển động quá mượt, bóng đổ gắt và màu quá bão hòa.",
    swatch: ["#f4ecd8", "#e07a5f", "#81b29a", "#3d405b", "#f2cc8f"],
  },
  {
    id: "glitch-vhs",
    name: { vi: "Glitch VHS", en: "Glitch VHS" },
    summary: {
      vi: "Nhiễu băng từ, tách kênh màu và đường quét kiểu video cũ.",
      en: "Tape noise, colour-channel split and scanlines like old video.",
    },
    guide:
      "Dựng bằng Canvas 2D và CSS: lớp đường quét ngang, tách kênh đỏ lục xanh lệch vài điểm ảnh và nhiễu hạt sinh từ hàm băm. Bảng màu tối với đỏ, lục lam và trắng ngà. Giật hình ngắn 2-4 khung tại các nhịp chính, không giật liên tục. Phông chữ monospace hoặc không chân đậm, có bóng lệch màu. Tránh chớp mạnh kéo dài và tránh làm mất chữ chính.",
    swatch: ["#0d0d12","#ff2a55","#18f0ff","#e8e6df"],
  },
  {
    id: "duotone",
    name: { vi: "Duotone", en: "Duotone" },
    summary: {
      vi: "Ảnh và hình khối chỉ gồm hai tông màu đối lập.",
      en: "Images and shapes in just two contrasting tones.",
    },
    guide:
      "Dựng bằng CSS và SVG: chuyển ảnh sang thang xám rồi phủ hai màu bóng và sáng bằng mix-blend-mode hoặc feColorMatrix. Bảng màu gồm đúng hai màu chính cộng trắng cho chữ. Chuyển động mượt, đổi cặp màu giữa các cảnh để tạo nhịp. Phông chữ không chân đậm, cỡ lớn, một màu. Tránh thêm màu thứ ba và tránh gradient nhiều tầng.",
    swatch: ["#1b1464","#ff4d8d","#f5f5f5","#ffd1e3"],
  },
  {
    id: "halftone-pop",
    name: { vi: "Halftone Pop", en: "Halftone Pop" },
    summary: {
      vi: "Chấm bi in báo màu rực kiểu pop art.",
      en: "Bold halftone dots in pop-art colours.",
    },
    guide:
      "Dựng bằng CSS radial-gradient lặp hoặc Canvas 2D vẽ lưới chấm có kích thước theo độ sáng. Bảng màu nguyên sắc rực trên nền kem, viền đen dày. Chuyển động theo bước, chấm phình to rồi co lại theo nhịp. Phông chữ đậm kiểu tiêu đề báo, chữ hoa. Tránh gradient mượt và tránh chấm quá nhỏ gây nhiễu hình.",
    swatch: ["#fff4d6","#ff3b6b","#2a9df4","#ffd400","#111111"],
  },
  {
    id: "isometric",
    name: { vi: "Isometric", en: "Isometric" },
    summary: {
      vi: "Hình khối nhìn nghiêng 30 độ như sơ đồ kiến trúc.",
      en: "Blocks seen at 30 degrees like an architectural diagram.",
    },
    guide:
      "Dựng bằng SVG với phép chiếu đẳng cự: trục x nghiêng 30 độ, trục y nghiêng 150 độ, ba mặt khối tô ba sắc độ. Bảng màu nền xanh đậm, khối màu sáng tối rõ để phân biệt mặt trên và hai mặt bên. Khối trồi lên hoặc trượt theo trục, thời lượng 0.5-0.8 giây. Phông chữ không chân gọn, nhãn đặt nghiêng theo mặt phẳng. Tránh phối cảnh tụ điểm và tránh đổ bóng mềm.",
    swatch: ["#14233b","#4ea1ff","#2f6fb5","#ffb84d","#e7f0ff"],
  },
  {
    id: "blueprint",
    name: { vi: "Bản vẽ kỹ thuật (Blueprint)", en: "Blueprint" },
    summary: {
      vi: "Nét trắng trên nền xanh bản vẽ, lưới và ghi chú kỹ thuật.",
      en: "White lines on blueprint blue with grid and technical notes.",
    },
    guide:
      "Dựng bằng SVG nét mảnh 1-2px: khung bản vẽ, đường dim có mũi tên, đường tâm nét gạch chấm. Bảng màu nền xanh bản vẽ, nét trắng và vàng nhạt cho ghi chú. Nét vẽ dần bằng stroke-dashoffset, số đo hiện sau cùng. Phông chữ monospace nhỏ, chữ hoa. Tránh tô màu đặc, tránh bóng đổ và tránh nét dày.",
    swatch: ["#0b3a8a","#ffffff","#9bc1ff","#ffe08a","#e6f0ff"],
  },
  {
    id: "neumorphism",
    name: { vi: "Neumorphism", en: "Neumorphism" },
    summary: {
      vi: "Khối nổi và lõm mềm cùng màu nền, bóng sáng tối nhẹ.",
      en: "Soft raised and inset shapes in the background colour.",
    },
    guide:
      "Dựng bằng CSS với hai bóng đổ ngược chiều: bóng tối phía dưới phải và bóng sáng phía trên trái, màu khối trùng màu nền. Bảng màu xám lam nhạt, một màu nhấn cho nút. Chuyển động nhẹ nhàng, nút lún xuống bằng cách đổi sang bóng trong. Phông chữ không chân tròn, xám đậm. Tránh chữ xám nhạt khó đọc và tránh nền quá tối.",
    swatch: ["#e0e5ec","#a3b1c6","#ffffff","#4a5568","#6c5ce7"],
  },
  {
    id: "brutalist",
    name: { vi: "Brutalist", en: "Brutalist" },
    summary: {
      vi: "Khối thô, viền đen dày, màu gắt và chữ to không trau chuốt.",
      en: "Raw blocks, thick black borders, harsh colours and big plain type.",
    },
    guide:
      "Dựng bằng HTML/CSS với khối chữ nhật viền đen 4px, bóng đổ cứng lệch 8px không làm mờ. Bảng màu nền xám hoặc trắng, mảng vàng chanh, hồng hoặc xanh điện. Chuyển động cắt cứng, không easing, đổi cảnh tức thời. Phông chữ monospace hoặc không chân đậm, cỡ lớn. Tránh bo góc, gradient và sự cân đối quá mức.",
    swatch: ["#e9e9e9","#111111","#d4ff00","#ff4fa3","#2f3bff"],
  },
  {
    id: "retro-70s",
    name: { vi: "Retro thập niên 70", en: "Retro 70s" },
    summary: {
      vi: "Dải màu cam nâu vàng, chữ tròn dày và nền kem ấm.",
      en: "Orange, brown and gold bands, thick round type, warm cream.",
    },
    guide:
      "Dựng bằng SVG và CSS với các dải cong đồng tâm hoặc dải ngang chuyển bậc, không dùng gradient mượt. Bảng màu cam cháy, vàng mù tạt, nâu và xanh ngọc trên nền kem. Chuyển động chậm, trượt và trồi nhẹ, 0.6-1 giây. Phông chữ tròn dày kiểu thập niên 70, chữ thường. Tránh màu lạnh chói và tránh nét mảnh.",
    swatch: ["#f6e7c8","#d9531e","#e8a317","#5b3a1e","#2a7f7a"],
  },
  {
    id: "y2k-chrome",
    name: { vi: "Y2K Chrome", en: "Y2K Chrome" },
    summary: {
      vi: "Kim loại bóng, bong bóng và chữ cong của đầu những năm 2000.",
      en: "Shiny metal, bubbles and curvy type from the early 2000s.",
    },
    guide:
      "Dựng bằng CSS với gradient kim loại nhiều điểm dừng sáng tối xen kẽ, viền sáng và phản chiếu giả bằng dải trắng mờ. Bảng màu bạc, xanh lam điện, hồng và tím nhạt. Chuyển động nảy đàn hồi, hình bong bóng bay chậm. Phông chữ cong bo tròn hoặc chrome đậm. Tránh bề mặt phẳng nhạt nhòa và tránh quá nhiều hiệu ứng sao.",
    swatch: ["#dfe6f3","#8fa6d8","#ff7bd0","#2b2f77","#ffffff"],
  },
  {
    id: "memphis",
    name: { vi: "Memphis", en: "Memphis" },
    summary: {
      vi: "Hình học vui mắt: chấm, zigzag, tam giác trên nền sáng.",
      en: "Playful geometry: dots, zigzags and triangles on light grounds.",
    },
    guide:
      "Dựng bằng SVG rải các họa tiết chấm, zigzag, vòng tròn và tam giác ở vị trí cố định xác định. Bảng màu hồng, xanh ngọc, vàng, tím trên nền sáng, viền đen mảnh. Chuyển động nảy vui, xoay lệch pha giữa các họa tiết. Phông chữ không chân đậm tròn. Tránh phân bố đối xứng và tránh quá 5 màu.",
    swatch: ["#fff6e5","#ff5d8f","#2ec4b6","#ffbe0b","#3a0ca3"],
  },
  {
    id: "vaporwave",
    name: { vi: "Vaporwave", en: "Vaporwave" },
    summary: {
      vi: "Hồng tím pastel, tượng cổ, lưới mặt đất và chữ rộng.",
      en: "Pastel pink-purple, statues, floor grid and wide type.",
    },
    guide:
      "Dựng bằng Canvas 2D hoặc SVG: nền chuyển sắc hồng tím, mặt trời hoặc hình cầu, lưới mặt đất phối cảnh, cột cổ điển đơn giản. Bảng màu pastel hồng, tím, xanh ngọc. Chuyển động thật chậm, lưới trôi đều, 6-10 giây mỗi cảnh. Phông chữ rộng khoảng cách chữ lớn, có thể kèm ký tự Nhật làm họa tiết. Tránh màu đậm chói và nhịp nhanh.",
    swatch: ["#2b1055","#ff71ce","#01cdfe","#b967ff","#fffb96"],
  },
  {
    id: "cyberpunk",
    name: { vi: "Cyberpunk", en: "Cyberpunk" },
    summary: {
      vi: "Đô thị đêm mưa neon, chữ kỹ thuật và cảnh báo vàng.",
      en: "Rainy neon cityscapes, techy type and yellow warnings.",
    },
    guide:
      "Dựng bằng Canvas 2D, SVG và CSS: tòa nhà bóng đen, biển neon, mưa vẽ bằng đường chéo xác định, khung chữ vát góc. Bảng màu nền xanh đen, neon vàng, hồng và xanh lơ. Chuyển động giật nhẹ, biển hiệu chớp theo nhịp đều. Phông chữ kỹ thuật chữ hoa, có vầng sáng. Tránh quá nhiều neon một lúc và tránh nền sáng.",
    swatch: ["#0a0e1a","#fcee0a","#ff2a6d","#05d9e8","#d1f7ff"],
  },
  {
    id: "noir-mono",
    name: { vi: "Noir đơn sắc", en: "Noir Monochrome" },
    summary: {
      vi: "Đen trắng tương phản cao, bóng đổ dài và hạt phim.",
      en: "High-contrast black and white, long shadows and film grain.",
    },
    guide:
      "Dựng bằng CSS filter grayscale và contrast, vệt sáng chéo như đèn chiếu, nhiễu hạt sinh từ hàm băm theo khung. Bảng màu chỉ đen, trắng và các cấp xám. Chuyển động chậm, cắt cảnh gọn, bố cục lệch với nhiều khoảng đen. Phông chữ có chân cổ điển hoặc đánh máy. Tránh màu sắc lọt vào và tránh làm mất chi tiết vùng tối.",
    swatch: ["#0a0a0a","#3a3a3a","#8a8a8a","#f2f2f2"],
  },
  {
    id: "watercolor",
    name: { vi: "Màu nước", en: "Watercolor" },
    summary: {
      vi: "Vệt màu loang mềm trên giấy, rìa nhòe và sắc độ nhẹ.",
      en: "Soft bleeding colour washes on paper with blurred edges.",
    },
    guide:
      "Dựng bằng SVG với feTurbulence và feDisplacementMap có seed cố định để tạo rìa loang, hoặc nhiều lớp gradient tròn mờ chồng nhau. Bảng màu pastel trong, nền giấy kem. Màu loang ra từ tâm trong 1-2 giây, chuyển cảnh bằng mờ hòa. Phông chữ viết tay hoặc có chân mảnh. Tránh nét sắc cạnh cứng và tránh màu quá đậm bão hòa.",
    swatch: ["#fbf6ec","#7fb3d5","#f1948a","#82e0aa","#5d4e60"],
  },
  {
    id: "risograph",
    name: { vi: "Risograph", en: "Risograph" },
    summary: {
      vi: "In hai ba màu chồng lệch nhẹ, hạt giấy và mực đậm.",
      en: "Two or three overprinted inks, slight misregistration and paper grain.",
    },
    guide:
      "Dựng bằng CSS mix-blend-mode multiply cho các lớp màu mực, lệch lớp 2-3 điểm ảnh, hạt in bằng chấm nhỏ. Bảng màu mực hồng huỳnh quang, xanh lam và vàng trên giấy trắng ngà. Chuyển động theo bước, các lớp màu trượt vào lệch pha. Phông chữ không chân đậm hoặc slab. Tránh màu thứ tư và tránh gradient mượt.",
    swatch: ["#f7f1e3","#ff48b0","#0078bf","#ffe800","#222222"],
  },
  {
    id: "low-poly",
    name: { vi: "Low Poly", en: "Low Poly" },
    summary: {
      vi: "Mặt đa giác phẳng ghép thành cảnh, màu chia khối rõ.",
      en: "Flat polygon facets assembled into scenes with clear colour planes.",
    },
    guide:
      "Dựng bằng SVG polygon hoặc Canvas 2D, mỗi mặt tam giác một màu phẳng, đỉnh có tọa độ cố định. Bảng màu 4-5 sắc độ liền kề tạo cảm giác ánh sáng. Camera xoay chậm hoặc các mặt đổi sắc nhẹ theo thời gian, 4-6 giây mỗi cảnh. Phông chữ không chân hình học. Tránh gradient bên trong mặt và tránh quá nhiều đa giác nhỏ.",
    swatch: ["#1f3a5f","#3d6fa5","#6da5d8","#f4a259","#f2f7fb"],
  },
  {
    id: "claymorphism",
    name: { vi: "Claymorphism", en: "Claymorphism" },
    summary: {
      vi: "Khối đất sét phồng mềm, bóng trong và ngoài tròn trịa.",
      en: "Puffy soft clay shapes with round inner and outer shadows.",
    },
    guide:
      "Dựng bằng CSS với bo góc lớn, hai bóng trong sáng tối và một bóng ngoài mềm tạo cảm giác phồng. Bảng màu pastel tươi trên nền sáng. Chuyển động nảy đàn hồi nhẹ, vào cảnh bằng thu phóng. Phông chữ không chân tròn dày. Tránh viền nét đen và tránh bóng đổ quá gắt.",
    swatch: ["#fdf2f8","#ff9ecb","#8ec5ff","#ffd37a","#5b4b8a"],
  },
  {
    id: "art-deco",
    name: { vi: "Art Deco", en: "Art Deco" },
    summary: {
      vi: "Đối xứng sang trọng, đường vàng trên nền đen, hình quạt và bậc thang.",
      en: "Luxurious symmetry, gold lines on black, fans and stepped forms.",
    },
    guide:
      "Dựng bằng SVG với hình quạt, bậc thang và đường song song vàng mảnh, bố cục đối xứng qua trục giữa. Bảng màu đen, vàng kim, xanh ngọc đậm và kem. Chuyển động trang trọng, các đường vẽ dần từ giữa ra hai bên, 0.8-1.2 giây. Phông chữ không chân cao hẹp chữ hoa. Tránh bố cục lệch và tránh màu rực rỡ không thuộc bảng.",
    swatch: ["#0c0c0c","#d4af37","#0f5257","#f6ecd2"],
  },
  {
    id: "comic-book",
    name: { vi: "Truyện tranh Mỹ (Comic Book)", en: "Comic Book" },
    summary: {
      vi: "Nét đen dày, chấm bi, bong bóng thoại và chữ tượng thanh.",
      en: "Thick black lines, halftone dots, speech bubbles and sound-effect type.",
    },
    guide:
      "Dựng bằng SVG và CSS: viền đen dày, nền chấm bi, bong bóng thoại trắng có đuôi và hình nổ cho chữ tượng thanh. Bảng màu nguyên sắc rực với đen và trắng. Chuyển động theo bước, rung nhẹ khi va chạm, 8-12 khung mỗi giây. Phông chữ kiểu truyện tranh, chữ hoa nghiêng nhẹ. Tránh gradient và tránh nét mảnh.",
    swatch: ["#fff3b0","#e63946","#1d70b8","#ffffff","#111111"],
  },
  {
    id: "terminal-code",
    name: { vi: "Terminal / Mã nguồn", en: "Terminal / Code" },
    summary: {
      vi: "Giao diện dòng lệnh: chữ xanh lá trên nền đen, gõ từng ký tự.",
      en: "Command-line look: green text on black, typed character by character.",
    },
    guide:
      "Dựng bằng HTML/CSS với phông monospace, con trỏ khối nhấp nháy theo nhịp cố định và dòng lệnh gõ từng ký tự theo thời gian. Bảng màu nền đen, chữ xanh lá, cam cho cảnh báo và xám cho chú thích. Mỗi lệnh 2-3 giây, kết quả hiện ngay sau khi gõ xong. Tô màu cú pháp bằng bốn màu cố định. Tránh gõ chữ không đều ngẫu nhiên và tránh cuộn quá nhanh.",
    swatch: ["#0c0c0c","#33ff66","#ffb454","#7a8794","#e6edf3"],
  },
  {
    id: "newspaper-print",
    name: { vi: "Báo in cổ điển", en: "Newspaper Print" },
    summary: {
      vi: "Cột chữ có chân, tiêu đề kẻ đôi, ảnh hạt và giấy ngà.",
      en: "Serif columns, double-ruled headlines, grainy photos and ivory paper.",
    },
    guide:
      "Dựng bằng HTML/CSS với cột chữ, tiêu đề cỡ lớn có đường kẻ đôi, ảnh chuyển sang đen trắng hạt thô. Bảng màu giấy ngà, mực đen và một màu đỏ nhạt cho dấu nhấn. Chuyển động chậm như lật trang, tiêu đề hiện bằng mờ và trượt nhẹ. Phông chữ có chân cổ điển. Tránh màu rực và tránh chữ quá nhỏ trong video.",
    swatch: ["#f3ecd9","#1a1a1a","#a4161a","#6b6b6b"],
  },
  {
    id: "minimal-dark",
    name: { vi: "Tối giản nền tối", en: "Minimal Dark" },
    summary: {
      vi: "Nền gần đen, thẻ xám đậm, một màu nhấn và nhiều khoảng thở.",
      en: "Near-black ground, dark-grey cards, one accent colour and breathing room.",
    },
    guide:
      "Dựng bằng HTML/CSS: nền gần đen, thẻ xám than viền mảnh, chữ trắng ngà và một màu nhấn duy nhất. Chuyển động tiết chế, mờ dần và trượt ngắn 0.4-0.6 giây. Bố cục lưới thoáng, một ý một màn. Phông chữ không chân hình học, hai độ đậm. Tránh nhiều màu nhấn, tránh viền sáng chói và tránh trang trí thừa.",
    swatch: ["#0b0b0f","#17171f","#2a2a36","#ececf1","#7c8cff"],
  },
];

export const CV_GENRES: readonly CvCatalogItem[] = [...BASE_GENRES, ...CV_GENRES_MORE];
export const CV_STYLES: readonly CvCatalogItem[] = [...BASE_STYLES, ...CV_STYLES_MORE];

export function getGenre(id: string): CvCatalogItem | null {
  return CV_GENRES.find((g) => g.id === id) ?? null;
}

export function getStyle(id: string): CvCatalogItem | null {
  return CV_STYLES.find((s) => s.id === id) ?? null;
}

export function isGenreId(v: unknown): v is string {
  return typeof v === "string" && getGenre(v) !== null;
}

export function isStyleId(v: unknown): v is string {
  return typeof v === "string" && getStyle(v) !== null;
}
