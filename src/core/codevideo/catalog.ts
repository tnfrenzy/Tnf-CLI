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

export type CvCatalogItem = {
  id: string;
  name: { vi: string; en: string };
  summary: { vi: string; en: string };
  guide: string;
  swatch: string[];
};

export const CV_GENRES: readonly CvCatalogItem[] = [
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
];

export const CV_STYLES: readonly CvCatalogItem[] = [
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
];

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
