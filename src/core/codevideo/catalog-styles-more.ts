// Extra styles of the Video Studio catalog (see catalog.ts for the rules of an item).
import type { CvCatalogItem } from "./catalog.js";

export const CV_STYLES_MORE: readonly CvCatalogItem[] = [
  {
    id: "ukiyo-e",
    name: { vi: "Tranh khắc gỗ Ukiyo-e", en: "Ukiyo-e Woodblock" },
    summary: {
      vi: "Tranh khắc gỗ Nhật: nét viền đậm, mảng màu phẳng, sóng vảy cá và vầng mặt trời đỏ.",
      en: "Japanese woodblock print: bold outlines, flat colour fields, scale waves and a red sun.",
    },
    guide:
      "Dựng bằng SVG với nét viền đậm màu mực nâu đen quanh mọi mảng màu phẳng, nền giấy washi vàng nhạt. Bảng màu rất hạn chế: xanh chàm, đỏ son, xanh ngọc cổ và nâu mực, mỗi mảng chỉ một màu không chuyển sắc. Sóng vẽ bằng họa tiết vảy cá lặp từ các vòng tròn đồng tâm, chân trời có dải chuyển màu bokashi rất mảnh. Khung chữ dọc kiểu cartouche ở một góc cho tiêu đề, phông chữ serif nét đứng. Chuyển động chậm như cuộn tranh: sóng trượt ngang 20-40 giây một vòng, mặt trời nhích lên từng chút. Tránh bóng đổ mềm, tránh ánh sáng thật và tránh hơn 5 màu trên một cảnh.",
    swatch: ["#f1e6c8", "#1c3a5e", "#c2452d", "#2f6f73", "#2b2118"],
  },
  {
    id: "anime-cel",
    name: { vi: "Hoạt hình anime cel", en: "Anime Cel Shading" },
    summary: {
      vi: "Đổ bóng cel cứng hai tầng, nét viền tím đậm, tia tốc độ và lấp lánh kiểu anime.",
      en: "Hard two-tone cel shadows, deep purple outlines, speed lines and anime sparkles.",
    },
    guide:
      "Dựng bằng SVG, mỗi vật thể có một mảng sáng và một mảng bóng cứng cắt thẳng bằng đa giác, không dùng chuyển sắc mượt. Viền ngoài tím đậm dày 1.5-2 điểm ảnh, bảng màu hồng kẹo, xanh ngọc nhạt và vàng kem làm nền trời. Nền có các tia tốc độ tỏa từ điểm nhấn, xoay chậm hoặc nhấp nháy theo nhịp 2-3 khung hình mỗi giây. Chữ phụ đề phông không chân đậm có viền trắng dày, hiệu ứng lấp lánh bốn cánh xuất hiện rồi tắt trong 0.3 giây. Chuyển cảnh bằng đường quét chéo nhanh rồi dừng gọn. Tránh đổ bóng mềm, tránh nhiễu hạt và tránh viền mảnh một điểm ảnh.",
    swatch: ["#ffd6e8", "#3a2f6b", "#ff5d8f", "#5ad1e6", "#fff3a8"],
  },
  {
    id: "chalkboard",
    name: { vi: "Bảng phấn", en: "Chalkboard" },
    summary: {
      vi: "Nét phấn trắng nhòe trên bảng xanh lục, có vết lau và công thức viết tay.",
      en: "Smudgy white chalk lines on a green board, with eraser marks and handwritten formulas.",
    },
    guide:
      "Dựng bằng SVG hoặc Canvas 2D với nền xanh lục đậm, vết lau phấn là các elip mờ độ trong suốt thấp. Nét vẽ chỉ có viền, đứt quãng bằng stroke-dasharray lệch nhịp để giống phấn bị gãy, không tô đặc. Bảng màu phấn trắng ngà, vàng bơ, xanh bạc hà và hồng đào, mỗi cảnh dùng tối đa hai màu phấn. Chữ viết tay nghiêng nhẹ, hiện dần theo từng nét bằng stroke-dashoffset trong 1-2 giây. Khay phấn gỗ ở mép dưới và vài ký hiệu toán rải ở góc làm tăng chất lớp học. Tránh nền trắng sạch, tránh bóng đổ cứng và tránh nét liền mạch hoàn hảo.",
    swatch: ["#1f3a2e", "#f2f2e8", "#f7d774", "#8fd3c8", "#e88ca5"],
  },
  {
    id: "neon-sign",
    name: { vi: "Biển đèn neon ống", en: "Neon Tube Sign" },
    summary: {
      vi: "Ống đèn neon uốn cong phát sáng trước tường gạch tối, treo bằng dây điện.",
      en: "Glowing bent neon tubes in front of a dark brick wall, hung on wires.",
    },
    guide:
      "Dựng bằng SVG với nét bo tròn đầu mút, mỗi ống gồm một nét rộng mờ màu neon và một nét mảnh gần trắng bên trên, kèm bộ lọc glow. Nền tường gạch đen tím, chỉ hiện đường vữa rất mờ. Bảng màu hồng tươi, lục lam điện, vàng chanh và tím chàm, mỗi biển một màu chủ đạo. Biển có dây treo và khung đỡ, chữ OPEN hoặc tiêu đề viết bằng nét liền đơn. Chuyển động là chớp nhẹ vài khung hình theo lịch cố định, mỗi ống bật lần lượt cách nhau 0.2 giây. Tránh nền sáng, tránh nét dày đặc làm mất độ sáng và tránh chớp liên tục.",
    swatch: ["#0a0710", "#ff3bd4", "#38f9ff", "#ffe45e", "#6a2cff"],
  },
  {
    id: "pencil-sketch",
    name: { vi: "Phác thảo bút chì", en: "Pencil Sketch" },
    summary: {
      vi: "Nét chì xám chồng nhiều lớp, gạch bóng chéo, đường dựng hình kéo dài và một nét chì đỏ.",
      en: "Layered grey pencil strokes, diagonal hatching, extended construction lines and one red pencil accent.",
    },
    guide:
      "Dựng bằng SVG, mỗi đường viền vẽ hai lần lệch nhau một chút để có cảm giác tay vẽ, nền giấy kem. Đổ bóng bằng họa tiết gạch chéo mảnh thay vì tô màu, mật độ gạch tăng ở phía tối. Đường dựng hình kéo dài qua các góc, màu xám nhạt, giữ lại như dấu vết phác thảo. Chỉ một điểm nhấn bằng chì đỏ cho vật thể quan trọng nhất. Nét hiện dần như đang vẽ, stroke-dashoffset 1-3 giây mỗi nhóm nét, vết tẩy xám mờ ở góc. Tránh màu tô đặc, tránh nét đều máy móc và tránh nền trắng tinh.",
    swatch: ["#f5f1e6", "#3b3b3b", "#7a7a7a", "#b8b2a3", "#c25b4a"],
  },
  {
    id: "sumi-e",
    name: { vi: "Thủy mặc Sumi-e", en: "Sumi-e Ink Wash" },
    summary: {
      vi: "Mực tàu loang nhiều sắc xám, vài nét cọ dứt khoát, sương mù và con dấu đỏ.",
      en: "Ink wash in many greys, a few decisive brush strokes, mist and a red seal.",
    },
    guide:
      "Dựng bằng SVG với bộ lọc làm mờ cho núi xa, nền giấy dó trắng ngà, phần lớn khung hình để trống. Vật thể chính chỉ dùng vài nét cọ có độ dày thay đổi và đầu nét tròn, màu mực đen và xám than. Duy nhất một con dấu vuông đỏ son ở góc làm điểm nhấn. Sương là dải trắng trong suốt phủ ngang lớp xa, trôi rất chậm 30-60 giây một vòng. Chữ viết dọc phông serif mảnh, hiện từ trên xuống. Tránh màu sặc sỡ, tránh viền cứng đều nét và tránh lấp đầy khoảng trống.",
    swatch: ["#f4efe4", "#111111", "#555555", "#a8a396", "#b4281e"],
  },
  {
    id: "stained-window",
    name: { vi: "Kính màu nhà thờ", en: "Cathedral Window" },
    summary: {
      vi: "Các ô kính màu ngăn bằng gờ chì đen dày, khung vòm và ánh sáng xuyên qua.",
      en: "Coloured panes divided by thick black lead lines, an arched frame and light shining through.",
    },
    guide:
      "Dựng bằng SVG, chia khung hình thành các ô đa giác hoặc hình quạt, mỗi ô một màu ngọc bão hòa, ngăn bằng nét chì đen dày 2-3 điểm ảnh. Khung vòm gothic cắt nội dung bằng clipPath, nền chì xanh đen. Bảng màu đỏ ngọc, vàng hổ phách, xanh lam và lục bảo, mỗi ô trong suốt nhẹ để thấy ánh sáng. Một lớp chuyển sắc trắng mờ quét chéo qua kính như nắng xuyên cửa sổ, di chuyển chậm 10-20 giây. Chữ đặt trong dải ô sáng, phông serif đậm, tương phản cao với gờ chì. Tránh ô quá nhỏ, tránh bóng đổ và tránh màu pastel nhạt.",
    swatch: ["#16213e", "#e94560", "#f7b731", "#2d98da", "#26de81"],
  },
  {
    id: "mosaic-tile",
    name: { vi: "Tranh khảm gạch men", en: "Mosaic Tiles" },
    summary: {
      vi: "Hình dựng từ các viên gạch nhỏ vuông, giữa các viên là vữa trắng, màu hơi lệch từng viên.",
      en: "Imagery built from small square tiles with grout between them, each tile slightly off in colour.",
    },
    guide:
      "Dựng bằng SVG hoặc Canvas 2D từ lưới viên vuông 8 điểm ảnh bo góc nhẹ, mỗi viên cách nhau khe vữa 1 điểm ảnh. Màu mỗi viên lệch độ trong suốt theo công thức cố định từ tọa độ để tạo cảm giác thủ công mà vẫn lặp lại được. Bảng màu ngọc lam, đỏ gạch, vàng nghệ và xanh rêu trên nền kem. Hình xuất hiện bằng cách lật từng viên theo hàng, mỗi hàng cách 0.05 giây. Chữ phải đủ lớn để rõ qua lưới, phông không chân đậm. Tránh đường cong mảnh, tránh chuyển sắc mượt và tránh viên nhỏ hơn 6 điểm ảnh.",
    swatch: ["#e8dcc0", "#1d5c63", "#c8553d", "#e3b23c", "#6b7a3d"],
  },
  {
    id: "cross-stitch",
    name: { vi: "Thêu chữ thập", en: "Cross-stitch" },
    summary: {
      vi: "Hình thêu bằng các mũi chéo chữ X trên vải aida có lưới lỗ.",
      en: "Imagery stitched with X marks on aida cloth with a grid of holes.",
    },
    guide:
      "Dựng bằng SVG, vải aida màu kem có lưới chấm lỗ thưa, mỗi mũi thêu là hai nét chéo bo tròn đầu trong ô vuông 4 điểm ảnh. Mỗi vùng màu gộp thành một path để nhẹ và đều. Bảng màu đỏ chỉ, xanh lam đậm, vàng nghệ và lục thông, tối đa 4 màu chỉ như bản mẫu thêu thật. Hình lộ ra theo từng hàng mũi từ trái sang phải, mỗi hàng 0.04 giây, một sợi chỉ thừa cuộn ở góc. Chữ dùng phông pixel dày hoặc ô vuông, không có đường cong thật. Tránh nét liền mảnh, tránh chuyển sắc và tránh màu ngoài bảng chỉ.",
    swatch: ["#fbf3e4", "#c8372d", "#2a5d8f", "#e9b949", "#3f7d4e"],
  },
  {
    id: "knitted-wool",
    name: { vi: "Len đan", en: "Knitted Wool" },
    summary: {
      vi: "Mặt phẳng phủ họa tiết mũi đan hình chữ V, gân len và cuộn len kèm sợi vắt.",
      en: "Surfaces covered with V-shaped knit stitches, ribbing and a yarn ball with a trailing thread.",
    },
    guide:
      "Dựng bằng SVG với họa tiết lặp chữ V bo tròn đầu cho mỗi màu len, mỗi vùng là một hình bo góc tô bằng họa tiết đó. Gân len dọc ở mép dưới như bo tay áo, một cuộn len với đường quấn cong và sợi vắt sang vật chính. Bảng màu be kem, đỏ rượu, xanh lam xám, vàng nghệ và xanh xô thơm. Chuyển động là các hàng mũi đan lộ dần từ dưới lên, mỗi hàng 0.1 giây. Phông chữ tròn đậm, cỡ lớn vì chữ trên nền họa tiết dễ nhòe. Tránh nét viền sắc, tránh màu lạnh gắt và tránh họa tiết nhỏ hơn 3 điểm ảnh.",
    swatch: ["#f2e3d0", "#b23a48", "#3d5a80", "#e0a458", "#7a9e7e"],
  },
  {
    id: "origami",
    name: { vi: "Gấp giấy Origami", en: "Origami" },
    summary: {
      vi: "Hình gấp từ giấy với các mặt phẳng chéo sáng tối, nếp gấp rõ và một chú hạc giấy.",
      en: "Shapes folded from paper with diagonal light and dark facets, sharp creases and a paper crane.",
    },
    guide:
      "Dựng bằng SVG, mỗi vật thể chia thành các tam giác theo đường gấp chéo, một nửa sáng một nửa tối bằng cách đổi độ trong suốt của lớp phủ đen. Nếp gấp là nét mảnh trắng trong suốt, bóng đổ ngắn và cứng dưới từng mảnh. Bảng màu giấy hồng đỏ, xanh biển, vàng nắng và xanh ngọc trên nền trắng kem. Chuyển cảnh mô phỏng gấp bằng cách xoay mảnh quanh trục nếp trong 0.5-0.8 giây. Phông chữ không chân hình học, đậm vừa. Tránh viền đen, tránh đường cong tự do và tránh bóng đổ mờ rộng.",
    swatch: ["#fff7ea", "#ef476f", "#118ab2", "#ffd166", "#06d6a0"],
  },
  {
    id: "brick-toy",
    name: { vi: "Khối gạch đồ chơi", en: "Toy Brick Build" },
    summary: {
      vi: "Công trình xếp từ gạch nhựa có núm tròn, hàng gạch so le và tấm nền xanh lá.",
      en: "A structure stacked from studded plastic bricks, staggered rows and a green baseplate.",
    },
    guide:
      "Dựng bằng SVG, mỗi viên gạch là hình chữ nhật 14 x 7 với hai núm tròn ở mặt trên, hàng lẻ lệch nửa viên và cắt gọn bằng clipPath. Bảng màu nhựa nguyên chất: vàng, đỏ, xanh lam, lục và trắng, không chuyển sắc. Tấm nền xanh lá có hàng núm đều, bóng đổ ngắn dưới cùng. Các viên rơi vào chỗ từ trên xuống theo thứ tự hàng, mỗi hàng cách 0.15 giây và nảy một lần. Phông chữ khối tròn dày, cỡ lớn như chữ in trên gạch. Tránh chi tiết nhỏ hơn một núm, tránh gradient và tránh màu pha nhạt.",
    swatch: ["#ffd500", "#d01012", "#0057a8", "#00a651", "#f2f2f2"],
  },
  {
    id: "voxel",
    name: { vi: "Khối voxel", en: "Voxel Blocks" },
    summary: {
      vi: "Thế giới xếp từ khối lập phương nhỏ, đất cỏ và tháp bậc, nhìn chéo ba mặt.",
      en: "A world stacked from small cubes, grass and dirt, with a tiered tower seen from an angle.",
    },
    guide:
      "Dựng bằng SVG hoặc Canvas 2D, mỗi khối là một lục giác gồm mặt trên, mặt trái và mặt phải, vẽ từ sau ra trước. Mặt trái và phải là cùng màu phủ lớp đen mờ 12 và 28 phần trăm. Bảng màu cỏ xanh, đất nâu, đá xám và vàng kim cho khối đặc biệt trên nền trời xanh nhạt. Khối mọc từ dưới lên từng tầng, mỗi tầng cách 0.1 giây, camera đứng yên. Phông chữ pixel dày đặt phẳng, không xoay theo khối. Tránh bề mặt cong, tránh khối nhỏ hơn 6 điểm ảnh và tránh ánh sáng thật.",
    swatch: ["#cfe8ff", "#4c9f38", "#8b5a2b", "#e0e0e0", "#f2c14e"],
  },
  {
    id: "wireframe-3d",
    name: { vi: "Khung dây 3D", en: "3D Wireframe" },
    summary: {
      vi: "Vật thể chỉ còn cạnh sáng xanh trên nền đen: nét khuất đứt, đỉnh vuông và trục tọa độ.",
      en: "Objects reduced to bright cyan edges on black: dashed hidden edges, square vertices and axes.",
    },
    guide:
      "Dựng bằng SVG hoặc Canvas 2D, chỉ vẽ cạnh, không tô mặt, nền đen xanh thẫm. Cạnh nhìn thấy dùng nét liền xanh lục lam, cạnh bị khuất là nét đứt xanh tối hơn. Đỉnh đánh dấu bằng ô vuông nhỏ trắng, góc dưới có ba mũi tên trục X, Y, Z màu khác nhau. Mặt sàn là lưới phối cảnh mảnh, hình cầu thể hiện bằng vòng kinh tuyến và vĩ tuyến. Mô hình xoay chậm quanh trục đứng, một vòng 12-20 giây, nét luôn dày 1 điểm ảnh. Phông monospace nhỏ cho nhãn tọa độ. Tránh tô mặt, tránh bóng và tránh nét dày hơn 1.5 điểm ảnh.",
    swatch: ["#03111c", "#00d8ff", "#0a4f6e", "#ffffff", "#ff7a00"],
  },
  {
    id: "topographic",
    name: { vi: "Bản đồ địa hình đường đồng mức", en: "Topographic Contours" },
    summary: {
      vi: "Đường đồng mức uốn lượn quanh ngọn đồi, sông xanh, la bàn và điểm độ cao.",
      en: "Contour lines winding around a hill, a blue river, a compass and spot heights.",
    },
    guide:
      "Dựng bằng SVG với các đường đồng mức là đường cong khép kín tính từ hàm sin cố định, cứ năm đường thì một đường đậm. Nền giấy bản đồ kem, đường nâu đất, sông và hồ xanh lam, ký hiệu quan trọng màu đỏ gạch. Vật thể chính đặt như một ký hiệu trên đồi, có nền giấy che đường bên dưới. La bàn và mũi tên chỉ bắc ở góc, điểm độ cao viết bằng phông monospace nhỏ. Đường đồng mức mọc ra từ đỉnh đồi từng vòng, mỗi vòng 0.15 giây. Tránh đổ bóng, tránh màu bão hòa mạnh và tránh đường chéo nhau.",
    swatch: ["#f1ead7", "#6b4f2a", "#c9573a", "#3d7a8a", "#8aa36b"],
  },
  {
    id: "star-map",
    name: { vi: "Bản đồ sao chòm sao", en: "Star Chart Constellation" },
    summary: {
      vi: "Hình dựng bằng các ngôi sao nối nhau thành chòm sao trên nền trời đêm có vòng thiên cầu.",
      en: "Imagery drawn as stars joined into constellations on a night sky with a celestial ring.",
    },
    guide:
      "Dựng bằng SVG, nền xanh đêm đậm, vật thể chính là các điểm sao nối bằng đường mảnh như một chòm sao. Sao nền là chấm tròn kem nhạt với vài ngôi sao tám cánh vàng, dải ngân hà là hình elip xiên mờ màu tím. Viền thiên cầu là vòng tròn nét đứt có vạch chia độ. Các đường nối chòm sao vẽ dần từ sao này đến sao khác bằng stroke-dashoffset, mỗi cạnh 0.3 giây, sao nhấp nháy theo bảng độ sáng cố định. Chữ mảnh, giãn chữ rộng, màu kem. Tránh nền sáng, tránh sao quá nhiều che chữ và tránh vị trí sao ngẫu nhiên.",
    swatch: ["#0b1233", "#f7f3d6", "#ffd166", "#7aa5ff", "#c77dff"],
  },
  {
    id: "holo-foil",
    name: { vi: "Lá ánh kim ba chiều", en: "Holographic Foil" },
    summary: {
      vi: "Bề mặt ánh cầu vồng hồng, lục lam, xanh chanh, tia phản chiếu chéo và sao lấp lánh.",
      en: "Iridescent surfaces in pink, cyan and lime, diagonal sheens and glinting sparkles.",
    },
    guide:
      "Dựng bằng SVG hoặc CSS với chuyển sắc tuyến tính chéo lặp bốn điểm dừng hồng, lục lam, xanh chanh rồi hồng để có màu cầu vồng. Nền tím đen để lá ánh kim nổi bật, thẻ có viền trắng bo góc. Một dải sáng trắng trong suốt quét chéo qua mặt, kèm sao bốn cánh trắng lấp lánh ở vài điểm cố định. Dải sáng trượt từ góc này sang góc kia trong 3-5 giây, lặp theo thời gian khung hình. Phông chữ đậm, màu tối hoặc trắng đảm bảo tương phản trên màu cầu vồng. Tránh đa sắc trên nền sáng, tránh nhiễu hạt và tránh dải sáng quá gắt.",
    swatch: ["#120d2b", "#ff6ec7", "#6df7ff", "#c4ff6b", "#ffffff"],
  },
  {
    id: "gradient-mesh",
    name: { vi: "Lưới chuyển sắc mềm", en: "Gradient Mesh" },
    summary: {
      vi: "Nền màu pastel hòa lẫn như lưới chuyển sắc, vật thể là bóng tối mảnh khảnh nổi trên đó.",
      en: "Pastel colours blending like a gradient mesh, with a dark slim silhouette floating above.",
    },
    guide:
      "Dựng bằng SVG hoặc CSS: một lưới ba nhân ba các elip lớn nhiều màu pastel, làm mờ mạnh bằng bộ lọc để hòa vào nhau. Bảng màu hồng đào, cam kem, xanh trời và tím lavender, thêm một màu mực xanh đen cho vật thể chính. Vật thể là hình đặc tối với ô sáng nhỏ, tạo tương phản với nền dịu. Điểm màu trôi rất chậm, 15-30 giây một vòng, đồng bộ để không giật khung hình. Chữ màu tối, phông không chân tròn, cỡ lớn. Tránh viền cứng, tránh hiệu ứng kính mờ và tránh quá 5 điểm màu trên một khung.",
    swatch: ["#ffb3c6", "#ffd6a5", "#bde0fe", "#cdb4db", "#2b2d42"],
  },
  {
    id: "grain-gradient",
    name: { vi: "Chuyển sắc có nhiễu hạt", en: "Grainy Gradient" },
    summary: {
      vi: "Bầu trời hoàng hôn chuyển sắc kèm hạt nhiễu, vật thể là bóng đen xanh và mặt trời quầng sáng.",
      en: "A dusk sky gradient with film grain, a navy silhouette and a hazy sun.",
    },
    guide:
      "Dựng bằng SVG hoặc CSS với chuyển sắc dọc bốn điểm dừng từ kem đào, cam san hô, tím mận đến xanh đêm. Lớp nhiễu hạt tạo bằng bộ lọc feTurbulence với seed cố định, chế độ trộn overlay và độ trong suốt 30 phần trăm. Mặt trời là quầng vàng kem mờ, vật thể chính là hình bóng xanh đêm không chi tiết. Gradient dịch chậm theo thời gian khung hình, không đổi hạt giữa các khung. Phông chữ không chân đậm, màu kem sáng. Tránh viền sắc, tránh hạt quá thô và tránh dùng Math.random cho nhiễu.",
    swatch: ["#f2d7c4", "#e7765a", "#7f3b6b", "#1f2a5c", "#f6e7a6"],
  },
  {
    id: "win95-ui",
    name: { vi: "Giao diện Windows 95", en: "Windows 95 UI" },
    summary: {
      vi: "Màn hình nền xanh mòng két, cửa sổ viền nổi, thanh tiêu đề xanh navy và thanh tác vụ xám.",
      en: "A teal desktop, bevelled windows, navy title bars and a grey taskbar.",
    },
    guide:
      "Dựng bằng HTML/CSS và SVG: nền màu mòng két, cửa sổ xám bạc với viền nổi trắng ở trên trái và xám ở dưới phải, dày 2 điểm ảnh. Thanh tiêu đề xanh navy chữ trắng đậm, ba nút nhỏ ở góc phải, thanh tác vụ xám có nút Start. Nội dung đặt trong vùng làm việc trắng bên trong cửa sổ, phông không chân cỡ nhỏ hoặc monospace. Con trỏ dạng mũi tên pixel, hộp thoại hiện ngay không làm mờ, chuyển cảnh bằng cửa sổ bật lên tức thì. Tránh bo góc, tránh đổ bóng mềm và tránh màu ngoài bảng 16 màu cổ điển.",
    swatch: ["#008080", "#c0c0c0", "#000080", "#ffffff", "#808080"],
  },
  {
    id: "ascii-art",
    name: { vi: "Tranh ký tự ASCII", en: "ASCII Art" },
    summary: {
      vi: "Hình ghép từ ký tự monospace xanh nhạt trên nền đen, ký tự đặc hơn ở vùng sáng.",
      en: "Imagery composed of pale green monospace characters on black, denser characters in bright areas.",
    },
    guide:
      "Dựng bằng SVG text hoặc Canvas 2D với lưới ký tự rộng 4 điểm ảnh, mỗi hàng một phần tử text dùng textLength để giữ đúng độ rộng. Độ đặc ký tự tăng theo độ sáng: dấu chấm, dấu hai chấm, chữ o, chữ H rồi dấu thăng. Nền đen, ký tự xanh lá rất nhạt, bóng xanh lá tối và vàng cam cho điểm nhấn. Hình hiện dần như ký tự được gõ, mỗi hàng cách 0.06 giây, con trỏ vuông nhấp nháy ở cuối. Phông Consolas hoặc Courier, không có phông thứ hai. Tránh ký tự ngoài ASCII, tránh làm mịn viền và tránh ảnh bitmap.",
    swatch: ["#0c0c0c", "#d7ffd7", "#7fbf7f", "#3a5f3a", "#ffcc66"],
  },
  {
    id: "led-dot-matrix",
    name: { vi: "Bảng đèn LED ma trận điểm", en: "LED Dot Matrix" },
    summary: {
      vi: "Lưới bóng LED tròn, chỉ vài điểm sáng đỏ cam tạo hình, các điểm còn lại tối mờ.",
      en: "A grid of round LEDs where only a few glow red and amber to form the picture, the rest dim.",
    },
    guide:
      "Dựng bằng SVG hoặc Canvas 2D với lưới bóng tròn bán kính 1.6 cách nhau 5 điểm ảnh, bóng tắt là đỏ nâu rất tối. Bóng sáng màu đỏ cam, hổ phách và một màu lục cho trạng thái hoạt động, bộ lọc glow nhẹ cho nhóm đang sáng. Chữ dùng phông bitmap 5 nhân 7 dựng từ các điểm, chạy ngang như bảng thông báo với tốc độ 40 điểm mỗi giây. Hình chỉ có nét viền hoặc khối đặc theo lưới, không nửa vời giữa các bóng. Chuyển cảnh bằng quét cột từ trái sang phải. Tránh đường cong mượt, tránh chuyển sắc và tránh bóng nhỏ hơn 1 điểm ảnh.",
    swatch: ["#050505", "#ff3b1f", "#ffb000", "#3a0d08", "#39ff6a"],
  },
  {
    id: "sticker-die-cut",
    name: { vi: "Nhãn dán cắt viền", en: "Die-cut Sticker" },
    summary: {
      vi: "Hình dán với viền trắng dày, bóng đổ nhẹ, tem nhỏ kèm góc bong ở cuối.",
      en: "A sticker with a thick white border, light drop shadow, small extras and a peeling corner.",
    },
    guide:
      "Dựng bằng SVG: mỗi hình được vẽ hai lần, lần đầu với nét trắng dày 7-8 điểm ảnh bo tròn mọi khớp để tạo viền cắt, lần hai là hình màu bên trong. Bộ lọc bóng đổ nhẹ dưới viền, nền vàng nhạt như tờ nền giấy. Bảng màu hồng cánh sen, xanh lam tươi và lục nhạt. Góc dưới phải có phần giấy bong, một tam giác sáng hơn với bóng nhỏ. Hình dán rơi xuống và dán phẳng trong 0.4 giây, nảy một lần. Phông chữ tròn đậm có viền trắng. Tránh viền mảnh, tránh chuyển sắc và tránh bóng đổ lớn.",
    swatch: ["#fff3a0", "#ff4f81", "#2d9cdb", "#3bb273", "#ffffff"],
  },
  {
    id: "torn-paper-collage",
    name: { vi: "Ghép giấy xé", en: "Torn Paper Collage" },
    summary: {
      vi: "Các mảnh giấy xé mép răng cưa chồng lớp, băng dính và bóng đổ cứng.",
      en: "Torn paper pieces with jagged edges layered up, tape and hard shadows.",
    },
    guide:
      "Dựng bằng SVG với đa giác có mép răng cưa sinh từ bảng lệch cố định, mỗi mảnh xoay vài độ và đổ bóng ngắn bằng feDropShadow. Nền giấy kraft kem, mảnh đỏ gạch, xanh navy và vàng mù tạt, một mảnh chữ in báo xám đậm. Băng dính là hình chữ nhật trong suốt xoay lệch ở mép mảnh. Các mảnh trượt vào theo thứ tự lớp với độ nghiêng thay đổi, 0.2 giây mỗi mảnh, rồi đứng yên. Phông chữ cắt từ báo, trộn serif và không chân. Tránh mép thẳng hoàn hảo, tránh bóng mềm và tránh sắp xếp đối xứng.",
    swatch: ["#e9dcc3", "#c44536", "#284b63", "#d9a441", "#3c3c3c"],
  },
  {
    id: "polaroid-tape",
    name: { vi: "Ảnh polaroid dán băng", en: "Polaroid & Washi Tape" },
    summary: {
      vi: "Ảnh polaroid nghiêng với viền trắng dày, chú thích viết tay và băng dính washi ở góc.",
      en: "Tilted polaroid prints with a thick white border, handwritten caption and washi tape at the corners.",
    },
    guide:
      "Dựng bằng SVG: thẻ ảnh trắng nghiêng 4 độ, phần viền dưới dày gấp ba viền trên, ảnh bên trong phủ lớp màu phai nhẹ. Nền bàn gỗ sáng, bóng đổ mềm ngắn dưới thẻ, một thẻ khác xoay ngược chiều nằm sau. Băng dính washi vàng sọc mờ dán chéo ở hai góc. Chú thích viết tay nghiêng bằng phông viết tay hệ thống. Ảnh hiện ra như đang rửa, từ tối sang rõ trong 1 giây, thẻ lắc nhẹ khi đặt xuống. Tránh viền đen, tránh nền số hóa lạnh và tránh ảnh thẳng tuyệt đối.",
    swatch: ["#e8e2d4", "#ffffff", "#2b2b2b", "#e0b84c", "#6aa0c7"],
  },
  {
    id: "sticky-note",
    name: { vi: "Giấy note ghi nhớ", en: "Sticky Memo Notes" },
    summary: {
      vi: "Những tờ giấy note vàng hồng xanh dán lệch, nét bút lông vẽ tay, góc giấy bong.",
      en: "Yellow, pink and blue sticky notes stuck at angles, marker doodles and curled corners.",
    },
    guide:
      "Dựng bằng SVG với các hình vuông giấy note xoay vài độ, bóng đổ ngắn phía dưới và góc dưới phải gập thành tam giác sẫm hơn. Nền bảng xám than, tờ chính màu vàng, tờ phụ hồng san hô, xanh da trời và xanh bạc hà. Nét vẽ bút lông dày, đầu tròn, tô không khớp mép như vẽ tay. Mỗi tờ dán xuống theo thứ tự, mỗi tờ cách 0.25 giây, bay vào với độ nghiêng rồi ép phẳng. Phông viết tay hoặc không chân tròn, tối đa 8 từ mỗi tờ. Tránh nền sáng trùng màu giấy, tránh nét mảnh và tránh sắp thẳng hàng.",
    swatch: ["#fff176", "#ff8a80", "#80d8ff", "#b9f6ca", "#37474f"],
  },
  {
    id: "mono-line",
    name: { vi: "Biểu tượng nét đơn", en: "Mono-line Icon" },
    summary: {
      vi: "Nét đơn dày bo tròn một màu, mảng tô cam lệch khỏi nét như in lệch, nền xám sáng.",
      en: "Thick round single-weight strokes in one colour, an orange fill offset from the outline like a misprint, light grey backing.",
    },
    guide:
      "Dựng bằng SVG với mọi nét cùng độ dày 3 điểm ảnh, đầu và khớp bo tròn, không có nét nào mảnh hơn. Mảng tô cam đậm lệch khỏi nét 3-4 điểm ảnh sang phải dưới, như in lệch màu. Nền trắng với một hình nền xám nhạt bo góc, nét chính màu đen xám. Bảng màu rất ít: trắng, đen xám, cam đỏ và hai xám nhạt. Nét hiện dần dọc theo đường đi bằng stroke-dashoffset trong 0.8 giây, tô cam bật vào sau 0.2 giây. Phông không chân tròn, đậm vừa. Tránh bóng, tránh chuyển sắc và tránh thay đổi độ dày nét.",
    swatch: ["#ffffff", "#1d1d1f", "#ff5a36", "#e8e8ed", "#6e6e73"],
  },
  {
    id: "kawaii-pastel",
    name: { vi: "Kawaii pastel dễ thương", en: "Kawaii Pastel" },
    summary: {
      vi: "Nền hồng chấm bi, mọi vật có mặt cười, má hồng, tim và sao nhỏ.",
      en: "A pink polka-dot background where everything has a smiling face, blush cheeks, hearts and small stars.",
    },
    guide:
      "Dựng bằng SVG với hình bo góc rất tròn, nét viền mảnh màu tím đậm hoặc không viền, mặt cười gồm hai chấm mắt, miệng cong và hai má hồng. Nền hồng nhạt chấm bi hồng đậm hơn, mây cũng có mặt. Bảng màu pastel hồng, xanh nhạt và vàng bơ, chữ tím đậm cho dễ đọc. Mọi vật nảy nhẹ lên xuống 3-4 điểm ảnh theo nhịp 1 giây, tim và sao nhấp nháy rải rác. Phông chữ tròn mập. Tránh màu đậm gắt, tránh góc nhọn và tránh nền đen.",
    swatch: ["#ffe5ec", "#ffb3c6", "#bde0fe", "#fff1a8", "#7a5c7a"],
  },
  {
    id: "steampunk-brass",
    name: { vi: "Hơi nước đồng thau Steampunk", en: "Steampunk Brass" },
    summary: {
      vi: "Tấm đồng đóng đinh tán, bánh răng, ống dẫn hơi, đồng hồ áp suất và kính xanh rỉ.",
      en: "Riveted brass plates, gears, steam pipes, a pressure gauge and verdigris windows.",
    },
    guide:
      "Dựng bằng SVG: tấm đồng chữ nhật có đinh tán tròn ở bốn góc, cửa sổ tròn viền đồng sáng với kính xanh rỉ. Bánh răng là đa giác có răng, nền nâu đen rất tối, ống dẫn là nét dày màu đồng sẫm với khuỷu nối. Đồng hồ áp suất tròn có kim, thay cho mặt trời. Bảng màu nâu đen, vàng đồng, nâu đỏ, be sáng và xanh rêu rỉ. Bánh răng xoay đều ăn khớp nhau, 8-16 giây một vòng, kim đồng hồ dao động nhẹ. Phông serif đậm có chân, chữ in như khắc. Tránh màu neon, tránh bề mặt nhẵn phẳng và tránh bóng đổ hiện đại.",
    swatch: ["#2b1d14", "#b5883e", "#8c5a2b", "#d9c08c", "#4f7a6e"],
  },
  {
    id: "art-nouveau",
    name: { vi: "Art Nouveau uốn lượn", en: "Art Nouveau" },
    summary: {
      vi: "Đường cong roi uốn lượn như dây leo, khung vòm hoa lá, bảng màu vàng đồng và lục thẫm.",
      en: "Whiplash curves like climbing vines, an arched floral frame, in gold and deep green.",
    },
    guide:
      "Dựng bằng SVG với đường cong Bezier dài kiểu roi, dây leo hai bên đối xứng và lá hình giọt nước dọc theo dây. Khung vòm là nét đôi nâu đen, vật thể chính có đỉnh vòm cung và cửa sổ hẹp vòm. Bảng màu kem nền, lục thẫm, vàng đồng, đỏ rượu và nâu đen cho nét. Mặt trời là bông hoa nhiều cánh. Dây leo mọc dần từ gốc lên trong 2-3 giây bằng stroke-dashoffset, lá nở theo sau. Phông trang trí serif nét thanh đậm tương phản. Tránh góc vuông cứng, tránh màu neon và tránh đường thẳng dài.",
    swatch: ["#f0e4c8", "#3b5d3a", "#c08a3e", "#8c3b4a", "#2f2a24"],
  },
  {
    id: "constructivism",
    name: { vi: "Áp phích kiến tạo Xô Viết", en: "Constructivist Poster" },
    summary: {
      vi: "Bố cục chéo mạnh, vòng tròn đỏ, dải đen, chữ khối nghiêng và ba màu đỏ đen kem.",
      en: "A strong diagonal layout, a red circle, black bars, slanted block type in red, black and cream.",
    },
    guide:
      "Dựng bằng SVG hoặc CSS với bố cục nghiêng khoảng 8-15 độ, vòng tròn đỏ lớn phía sau, các dải đen chéo cắt qua và tam giác vàng nhỏ làm điểm nhấn. Bảng màu gần như chỉ ba màu: đỏ, kem và đen, thêm xám nhạt và một ít vàng. Chữ khối không chân rất đậm, viết hoa, xếp thành thanh ngang nghiêng. Các khối trượt vào theo đường chéo cứng, 0.3 giây, dừng gọn không nảy. Hình ảnh phẳng, không bóng, không chuyển sắc. Tránh bố cục đối xứng, tránh hơn 4 màu và tránh phông trang trí.",
    swatch: ["#d62828", "#f5ecd9", "#1b1b1b", "#8d8d8d", "#f2b705"],
  },
  {
    id: "psychedelic-60s",
    name: { vi: "Ảo giác thập niên 60", en: "Psychedelic 60s" },
    summary: {
      vi: "Các vòng tròn đồng tâm cong lượn sóng, màu hồng vàng xanh chói và hình méo như tan chảy.",
      en: "Wavy concentric rings in glaring pink, yellow and cyan, with warped, melting shapes.",
    },
    guide:
      "Dựng bằng SVG với các vòng tròn đồng tâm tô xen kẽ bốn màu chói, cả nhóm bị bộ lọc feDisplacementMap kết hợp feTurbulence với seed cố định làm cong lượn sóng. Vật thể chính cũng bị méo nhẹ hơn, viền đậm tím đen. Bảng màu tím đậm nền, hồng nóng, vàng chanh, xanh lơ và xanh lá chói. Các vòng co giãn chậm, một chu kỳ 6-10 giây, dịch pha đều giữa các vòng. Phông chữ bong bóng phồng, màu tương phản mạnh và viền dày. Tránh màu dịu, tránh đường thẳng nghiêm ngặt và tránh bố cục tĩnh lặng.",
    swatch: ["#2d0a4e", "#ff2e93", "#ffd400", "#00d4ff", "#7cff4b"],
  },
];
