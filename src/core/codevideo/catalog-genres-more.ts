// Extra genres of the Video Studio catalog (see catalog.ts for the rules of an item).
import type { CvCatalogItem } from "./catalog.js";

export const CV_GENRES_MORE: readonly CvCatalogItem[] = [
  {
    id: "podcast-audiogram",
    name: { vi: "Audiogram podcast", en: "Podcast Audiogram" },
    summary: {
      vi: "Đoạn trích podcast với micro, sóng âm nhảy theo giọng nói và phụ đề từng câu.",
      en: "Podcast clip with a microphone, waveform bouncing to the voice and caption per sentence.",
    },
    guide:
      "Dựng bằng Canvas 2D hoặc SVG: ảnh bìa tập vuông ở trên, thanh sóng âm 40-64 cột ở giữa và phụ đề ở dưới. Bảng màu tím đậm, hồng và vàng nhạt, nền tối để sóng nổi bật. Chiều cao mỗi cột lấy từ hàm sin nhiều tần số theo số khung hoặc từ dữ liệu biên độ đã tính sẵn, không dùng Math.random. Phụ đề hiện theo từng câu 2-3 giây, phông không chân đậm, tối đa 2 dòng. Cuối clip hiện tên chương trình và nút nghe đầy đủ. Tránh sóng âm giật quá nhanh và tránh chữ phụ đề dài hơn 12 từ.",
    swatch: ["#14121f", "#8b5cf6", "#f472b6", "#fde68a", "#e9e5ff"],
  },
  {
    id: "unboxing",
    name: { vi: "Mở hộp sản phẩm", en: "Unboxing" },
    summary: {
      vi: "Hộp các tông mở nắp, sản phẩm bật ra cùng tia sáng và nhãn giới thiệu.",
      en: "Cardboard box opens, product pops out with sparkle and intro labels.",
    },
    guide:
      "Dựng bằng SVG hoặc CSS 3D nhẹ: thân hộp và hai nắp xoay quanh mép trên, sản phẩm trượt lên từ trong hộp. Bảng màu giấy kraft nâu, đỏ cam cho dây băng keo và xanh dương cho sản phẩm trên nền kem. Nhịp có ba thì: hộp đóng 1 giây, mở nắp 0.6 giây, sản phẩm nảy lên và nhãn tính năng hiện lần lượt. Dùng easing có độ nảy nhẹ cho nắp và sản phẩm, các tia lấp lánh là hình sao nhỏ nhấp nháy theo số khung. Phông chữ nét tay tròn cho nhãn. Tránh để sản phẩm che khuất nhãn và tránh mở hộp quá lâu trước khi lộ sản phẩm.",
    swatch: ["#f5e6d3", "#c68642", "#e4572e", "#2e86ab", "#3d2c1e"],
  },
  {
    id: "before-after",
    name: { vi: "Trước và sau", en: "Before / After" },
    summary: {
      vi: "Khung chia đôi với thanh trượt quét qua, so sánh hiện trạng và kết quả.",
      en: "Split frame with a sweeping slider comparing the state before and the result after.",
    },
    guide:
      "Dựng bằng hai lớp HTML/SVG chồng nhau, lớp trên cắt bằng clip-path inset thay đổi theo thời gian, thanh trượt dọc có tay cầm tròn đi theo mép cắt. Bảng màu xám than cho phần trước, xanh ngọc sáng cho phần sau, nhãn Trước/Sau chữ trắng trên nền mờ. Thanh trượt giữ yên 1 giây ở mỗi đầu, quét 1.5 giây với easing ease-in-out rồi lặp lại một lần. Hai lớp phải cùng căn lề và cùng tỉ lệ để mép cắt không nhảy hình. Số liệu chênh lệch (ví dụ giảm 40%) hiện ở cuối. Tránh quét quá nhanh và tránh dùng hai ảnh khác góc nhìn.",
    swatch: ["#1f2937", "#9ca3af", "#34d399", "#f9fafb", "#fbbf24"],
  },
  {
    id: "recipe-cooking",
    name: { vi: "Công thức nấu ăn", en: "Recipe / Cooking" },
    summary: {
      vi: "Nguyên liệu rơi vào chảo, hơi bốc lên, từng bước nấu kèm thời gian và định lượng.",
      en: "Ingredients drop into the pan, steam rises, each cooking step with timing and amounts.",
    },
    guide:
      "Dựng bằng SVG: chảo nhìn từ trên xuống hoặc nhìn nghiêng, nguyên liệu là hình khối đơn giản (rau, cà chua, trứng) rơi vào theo đường cong. Bảng màu kem ấm, cam đất, xanh lá rau và xanh đen cho chữ. Mỗi bước 3-4 giây gồm biểu tượng nguyên liệu, định lượng cỡ lớn và đồng hồ đếm lùi bằng vòng tròn stroke-dashoffset. Hơi nước là các đường cong lượn lên mờ dần, chuyển động tuần hoàn theo số khung. Phông chữ bo tròn thân thiện. Cuối video hiện thẻ công thức tóm tắt toàn bộ nguyên liệu. Tránh cảnh tối và tránh chữ định lượng nhỏ hơn 24 điểm ảnh.",
    swatch: ["#fff4e0", "#e76f51", "#2a9d8f", "#f4a261", "#264653"],
  },
  {
    id: "travel-vlog",
    name: { vi: "Nhật ký du lịch", en: "Travel Vlog" },
    summary: {
      vi: "Vali, ghim địa điểm và núi biển chuyển cảnh theo từng điểm đến của chuyến đi.",
      en: "Suitcase, location pins and mountain-sea scenes moving through each stop of the trip.",
    },
    guide:
      "Dựng bằng SVG với các lớp thị sai: núi, biển, mây trôi ở các tốc độ khác nhau, ghim điểm đến rơi xuống kèm tên địa danh. Bảng màu trời xanh nhạt, xanh biển đậm, cam nắng và vàng hoàng hôn. Mỗi điểm đến 3 giây gồm tên nơi, ngày và một biểu tượng đặc trưng, chuyển cảnh bằng trượt ngang như lật tấm bưu thiếp. Máy bay hoặc đường bay đứt nét vẽ dần giữa các điểm bằng stroke-dashoffset. Phông chữ viết tay cho tiêu đề và phông không chân cho ghi chú. Tránh nhồi quá nhiều địa danh trong một cảnh và tránh nền quá rối.",
    swatch: ["#bde0fe", "#0077b6", "#ffb703", "#fb8500", "#023047"],
  },
  {
    id: "fitness-workout",
    name: { vi: "Bài tập thể hình", en: "Fitness Workout" },
    summary: {
      vi: "Tạ đòn, đếm số lần và hiệp nghỉ, nhịp mạnh dứt khoát theo từng động tác.",
      en: "Dumbbell, rep counter and rest intervals with a punchy beat for each exercise.",
    },
    guide:
      "Dựng bằng CSS và SVG với hình người que hoặc biểu tượng tạ, mỗi động tác là một vòng lặp 2 giây có thể lặp lại. Bảng màu đen nhám, cam đỏ cháy và xanh chanh phát sáng cho số đếm. Bố cục có tên động tác cỡ lớn ở trên, số lần đếm tăng dần ở giữa và thanh thời gian chạy ngang ở dưới. Nhịp theo 4 phách: 20 giây tập, 10 giây nghỉ, đổi động tác bằng cú cắt cứng kèm rung nhẹ. Phông chữ nén rất đậm. Tránh màu nhẹ nhàng làm mất năng lượng và tránh để số đếm lệch khỏi nhịp động tác.",
    swatch: ["#0d0d0d", "#ff4d00", "#c6ff00", "#3a3a3a", "#f5f5f5"],
  },
  {
    id: "game-trailer",
    name: { vi: "Trailer trò chơi", en: "Game Trailer" },
    summary: {
      vi: "Tay cầm, chỉ số nhân vật và cảnh hành động nhịp nhanh kết bằng tên game.",
      en: "Gamepad, character stats and fast action beats ending on the game title.",
    },
    guide:
      "Dựng bằng Canvas 2D hoặc SVG với các tấm cảnh đa giác phẳng, thanh máu, thanh kỹ năng và biểu tượng nút bấm. Bảng màu tím đen nền, tím điện, xanh lơ neon và hồng đỏ cho cảnh báo, vàng cho điểm. Nhịp tăng dần: mở chậm 3 giây, rồi cắt nhanh 0.5 giây mỗi cảnh theo nhịp trống, nén lại trước khi hiện tên game. Hiệu ứng rung màn hình và vệt tốc độ sinh từ hàm sin theo số khung. Chữ tiêu đề cắt chéo, cỡ rất lớn, phát sáng nhẹ. Tránh chớp sáng trắng liên tục và tránh cảnh dài hơn 2 giây ở nửa sau.",
    swatch: ["#0a0614", "#7c3aed", "#22d3ee", "#f43f5e", "#facc15"],
  },
  {
    id: "safety-training",
    name: { vi: "Đào tạo an toàn", en: "Safety Training" },
    summary: {
      vi: "Mũ bảo hộ, biển cảnh báo tam giác và quy trình an toàn từng bước, ví dụ thang máy hay công trường.",
      en: "Hard hat, triangle warning signs and step-by-step safety procedures, such as lift or site work.",
    },
    guide:
      "Dựng bằng SVG với biển báo chuẩn: tam giác cảnh báo vàng viền đen, vòng tròn đỏ cấm, vòng tròn xanh bắt buộc, kèm biểu tượng mũ và găng tay. Bảng màu vàng an toàn, đỏ cảnh báo, xanh lá xác nhận và đen đậm cho viền và chữ trên nền kem sáng. Mỗi quy tắc một màn 4-5 giây theo thứ tự Nguy hiểm, Cách làm đúng, Cách làm sai bị gạch chéo đỏ. Chuyển động chậm, chắc, biển báo nảy vào một lần rồi đứng yên để dễ đọc. Phông chữ không chân đậm cỡ lớn, câu mệnh lệnh dưới 8 từ. Tránh cảnh bạo lực hay hình ảnh gây sợ và tránh mô tả thao tác nguy hiểm như hướng dẫn làm theo.",
    swatch: ["#fffbea", "#facc15", "#dc2626", "#111827", "#16a34a"],
  },
  {
    id: "case-study",
    name: { vi: "Nghiên cứu điển hình", en: "Case Study" },
    summary: {
      vi: "Hồ sơ khách hàng: vấn đề, giải pháp và kết quả đo bằng con số lớn.",
      en: "Customer file: problem, solution and results measured in big numbers.",
    },
    guide:
      "Dựng bằng HTML/CSS với ba chương cố định Vấn đề, Giải pháp, Kết quả, mỗi chương một thẻ có biểu tượng kẹp hồ sơ hoặc biểu đồ. Bảng màu xanh navy đậm, xanh da trời, xanh ngọc cho kết quả tốt và xám đá cho chú thích trên nền gần trắng. Số kết quả đếm lên trong 1.2 giây rồi giữ, kèm mũi tên tăng màu xanh ngọc. Chuyển chương bằng đường kẻ ngang chạy qua và tiêu đề trượt vào. Trích dẫn khách hàng một câu, có tên và chức vụ. Tránh số liệu không có nguồn, tránh quá 3 con số lớn trong một màn và tránh giọng quảng cáo thổi phồng.",
    swatch: ["#f8fafc", "#1e3a8a", "#0ea5e9", "#10b981", "#475569"],
  },
  {
    id: "year-in-review",
    name: { vi: "Tổng kết cả năm", en: "Year in Review" },
    summary: {
      vi: "Thẻ tổng kết kiểu wrapped: top xếp hạng, số lớn và khoảnh khắc nổi bật của năm.",
      en: "Wrapped-style recap cards: ranked top lists, big numbers and highlights of the year.",
    },
    guide:
      "Dựng bằng HTML/CSS với các thẻ toàn khung dọc, mỗi thẻ một thống kê: tổng số, top 5 xếp hạng bằng thanh ngang và một câu nhận xét vui. Bảng màu tím đêm, hồng nóng, xanh chanh và xanh bạc hà, chuyển nền giữa các thẻ bằng gradient. Mỗi thẻ 3-4 giây, số lớn nảy vào, các thanh hạng mọc lần lượt từ hạng 5 lên hạng 1. Thẻ cuối là ảnh tóm tắt có năm cỡ khổng lồ để người xem chia sẻ. Phông chữ rất đậm, đổi cỡ mạnh để tạo thứ bậc. Tránh số liệu cá nhân thật của người dùng trong bản mẫu và tránh nhồi hơn 5 mục xếp hạng một thẻ.",
    swatch: ["#120b2e", "#ff5ca8", "#b8f200", "#7affc9", "#fff1f8"],
  },
  {
    id: "release-notes",
    name: { vi: "Ghi chú phát hành", en: "Release Notes" },
    summary: {
      vi: "Nhật ký thay đổi theo phiên bản: thẻ số phiên bản, mục mới, sửa lỗi và cải tiến.",
      en: "Changelog by version: version tag, new items, fixes and improvements.",
    },
    guide:
      "Dựng bằng HTML/CSS với giao diện kiểu trình soạn mã tối: thẻ phiên bản dạng viên thuốc, danh sách mục có dấu cộng xanh lá, dấu sửa vàng và dấu cải tiến xanh dương. Bảng màu nền gần đen, xanh dương sáng, xanh lá, hổ phách và xám nhạt cho chữ. Phiên bản mới vào bằng trượt từ trên xuống, các dòng mục hiện lần lượt cách nhau 0.25 giây, mỗi phiên bản 4-5 giây. Dùng phông monospace cho số phiên bản và tên lệnh, phông không chân cho mô tả. Tránh liệt kê quá 5 mục mỗi phiên bản và tránh dùng thuật ngữ nội bộ khó hiểu.",
    swatch: ["#0e1116", "#58a6ff", "#3fb950", "#d29922", "#c9d1d9"],
  },
  {
    id: "onboarding-welcome",
    name: { vi: "Chào mừng người mới", en: "Onboarding Welcome" },
    summary: {
      vi: "Bong bóng chào, các bước làm quen đánh dấu hoàn thành và lời mời bắt đầu.",
      en: "Greeting bubble, getting-started steps ticked off and an invitation to begin.",
    },
    guide:
      "Dựng bằng HTML/CSS và SVG với bong bóng thoại chào tên người dùng, danh sách 3-4 bước nhỏ có ô tích tự đánh dấu và thanh tiến độ tròn. Bảng màu kem vàng ấm, cam san hô, xanh ngọc, chàm và nền chữ chàm đậm, cảm giác thân thiện. Mỗi bước hiện 2 giây, ô tích vẽ nét tick bằng stroke-dashoffset, thanh tiến độ tăng đều. Bong bóng nảy nhẹ khi vào, nhân vật đại diện vẫy tay bằng xoay quanh cổ tay. Kết thúc bằng nút Bắt đầu to rõ. Tránh hướng dẫn dồn dập hơn 4 bước và tránh giọng điệu ra lệnh.",
    swatch: ["#fef3c7", "#fb923c", "#14b8a6", "#6366f1", "#1e1b4b"],
  },
  {
    id: "recruiting-job",
    name: { vi: "Tuyển dụng", en: "Recruiting / Job Post" },
    summary: {
      vi: "Thẻ tin tuyển dụng có hình người, vị trí, quyền lợi và nút ứng tuyển.",
      en: "Job card with a person silhouette, role, perks and an apply button.",
    },
    guide:
      "Dựng bằng HTML/CSS với thẻ ứng viên bo góc, hình người dạng vector ở bên trái, vị trí và địa điểm ở bên phải, huy hiệu quyền lợi bên dưới. Bảng màu xanh navy rất đậm, xanh dương điện, vàng nhấn cho nhãn Đang tuyển và trắng ngà cho chữ. Nhịp 3 phần: vị trí 3 giây, yêu cầu và quyền lợi 4 giây, cách ứng tuyển 3 giây. Huy hiệu quyền lợi nảy vào lần lượt, chữ Đang tuyển nhấp nháy mềm bằng độ mờ tuần hoàn. Phông chữ không chân vừa phải, nghiêm túc. Tránh nêu mức lương sai lệch, tránh ngôn từ phân biệt giới tính hoặc độ tuổi.",
    swatch: ["#0b132b", "#1c2541", "#3a86ff", "#ffbe0b", "#f8f9fa"],
  },
  {
    id: "webinar-promo",
    name: { vi: "Quảng bá hội thảo", en: "Webinar Promo" },
    summary: {
      vi: "Màn hình laptop có diễn giả, lịch ngày giờ, chấm trực tiếp và nút đăng ký.",
      en: "Laptop screen with a speaker, date and time calendar, live dot and register button.",
    },
    guide:
      "Dựng bằng SVG và CSS: khung laptop hoặc cửa sổ họp, ô diễn giả hình tròn, thẻ lịch có ngày giờ và chấm đỏ Trực tiếp nhấp nháy. Bảng màu chàm sáng nền nhạt, chàm đậm cho khung, đỏ cho chấm trực tiếp và xanh lam cho nút. Mỗi phần 3 giây: chủ đề, diễn giả, ngày giờ kèm múi giờ, nút Đăng ký ở cuối giữ ít nhất 2 giây. Các thẻ chủ đề trượt vào từ cạnh phải, số đếm ngược ngày hiển thị bằng chữ số cùng độ rộng. Phông chữ không chân đậm. Tránh quá nhiều diễn giả trên một màn và tránh quên ghi múi giờ.",
    swatch: ["#eef2ff", "#4338ca", "#ef4444", "#06b6d4", "#1e1b4b"],
  },
  {
    id: "code-walkthrough",
    name: { vi: "Giải thích mã nguồn", en: "Code Walkthrough" },
    summary: {
      vi: "Cửa sổ trình soạn mã, dòng được tô sáng lần lượt kèm chú thích giải thích.",
      en: "Code editor window with lines highlighted one by one and explanatory callouts.",
    },
    guide:
      "Dựng bằng HTML/CSS với cửa sổ editor có thanh tiêu đề ba chấm, số dòng và mã tô màu cú pháp tĩnh viết sẵn trong DOM. Bảng màu nền tím than, xanh dương nhạt cho từ khóa, xanh lá cho chuỗi, vàng cho số và hồng cho lỗi hoặc điểm cần chú ý. Mỗi đoạn mã 4-6 giây, vùng sáng chuyển từ dòng này sang dòng khác bằng thanh nền trượt, chú thích hiện bên phải. Gõ chữ dùng cắt chuỗi theo số khung thay vì bộ đếm thời gian thật. Phông monospace cỡ 22 điểm ảnh trở lên. Tránh hiển thị mã quá 12 dòng một màn và tránh để lộ khóa bí mật hay mật khẩu thật trong mã mẫu.",
    swatch: ["#1e1e2e", "#89b4fa", "#a6e3a1", "#f9e2af", "#f38ba8"],
  },
  {
    id: "product-launch",
    name: { vi: "Ra mắt sản phẩm", en: "Product Launch" },
    summary: {
      vi: "Tên lửa cất cánh với đếm ngược và tiết lộ sản phẩm mới đầy phấn khích.",
      en: "Rocket lift-off with countdown and an exciting reveal of the new product.",
    },
    guide:
      "Dựng bằng SVG và Canvas 2D: tên lửa vector bay lên với vệt lửa cam vàng, sao nền trượt xuống tạo cảm giác tốc độ. Bảng màu xanh đêm gần đen, cam lửa, vàng sáng, xanh lơ cho điểm sáng và trắng cho tiêu đề. Nhịp có ba phần: đếm ngược 3-2-1 mỗi số 0.7 giây, cất cánh 1.5 giây, rồi sản phẩm hiện giữa vầng sáng cùng tên và ngày ra mắt. Vệt lửa và sao sinh từ hàm sin theo số khung, không dùng Math.random. Tiêu đề phông không chân siêu đậm. Tránh hứa hẹn tính năng chưa có và tránh chớp trắng toàn khung.",
    swatch: ["#050816", "#ff6b35", "#ffd166", "#4cc9f0", "#f8f9fa"],
  },
  {
    id: "flash-sale",
    name: { vi: "Khuyến mãi chớp nhoáng", en: "Flash Sale" },
    summary: {
      vi: "Nhãn giá giảm mạnh với tia chớp, phần trăm khổng lồ và đồng hồ đếm lùi.",
      en: "Big discount tag with lightning, giant percentage and a countdown clock.",
    },
    guide:
      "Dựng bằng SVG và CSS: nhãn giá xoay nghiêng, tia chớp, số phần trăm giảm khổng lồ và đồng hồ đếm lùi phút giây. Bảng màu đỏ đậm, vàng cam rực, trắng và nâu đỏ rất tối cho viền chữ, độ tương phản gắt. Nhịp rất nhanh: mỗi cảnh 1-1.5 giây, số phần trăm phóng to nảy rồi rung nhẹ, chữ giá cũ bị gạch chéo. Đồng hồ cập nhật theo số khung với chữ số cùng độ rộng. Cuối video giữ điều kiện, thời hạn và địa chỉ mua trong 2 giây. Phông chữ nén siêu đậm. Tránh giá hoặc phần trăm sai sự thật, tránh bỏ điều kiện áp dụng và tránh chớp sáng gây khó chịu.",
    swatch: ["#d00000", "#ffba08", "#ffffff", "#370617", "#faa307"],
  },
  {
    id: "holiday-greeting",
    name: { vi: "Thiệp chúc mừng lễ", en: "Holiday Greeting" },
    summary: {
      vi: "Cây thông có đèn và quả cầu, tuyết rơi nhẹ cùng lời chúc ấm áp.",
      en: "Fir tree with lights and baubles, gently falling snow and a warm greeting.",
    },
    guide:
      "Dựng bằng SVG với cây thông nhiều tầng tam giác, quả cầu tròn, ngôi sao đỉnh và hộp quà dưới gốc. Bảng màu xanh thông đậm, đỏ lễ hội, vàng ánh kim và kem tuyết. Tuyết là các chấm tròn rơi chậm theo hàm sin của số khung với 3 lớp tốc độ khác nhau, đèn nhấp nháy bằng độ mờ tuần hoàn mỗi 1.2 giây. Lời chúc hiện chậm từng dòng trong 8-12 giây, phông chữ có chân thanh lịch hoặc viết tay. Giữ nhịp thong thả, chuyển cảnh mờ dần dài. Tránh âm hưởng quảng cáo và tránh dùng biểu tượng tôn giáo không phù hợp với người nhận.",
    swatch: ["#0b3d2e", "#d62828", "#f6bd60", "#f7ede2", "#ffffff"],
  },
  {
    id: "wedding-invitation",
    name: { vi: "Thiệp mời cưới", en: "Wedding Invitation" },
    summary: {
      vi: "Phong bì mở ra thiệp có đôi nhẫn, trái tim, tên cô dâu chú rể và ngày giờ.",
      en: "Envelope opens to a card with rings, a heart, the couple's names and the date.",
    },
    guide:
      "Dựng bằng SVG với phong bì nắp tam giác mở dần, tấm thiệp trượt lên, đôi nhẫn lồng nhau và trái tim nét mảnh. Bảng màu kem ngà, vàng đồng, hồng phấn và tím xám cho chữ, tạo cảm giác lãng mạn dịu. Nhịp chậm: phong bì mở 2 giây, thiệp trượt 1.5 giây, tên đôi trẻ hiện từng chữ rồi ngày giờ và địa điểm hiện cuối trong 3 giây. Họa tiết hoa lá vẽ bằng đường cong stroke-dashoffset, cánh hoa rơi nhẹ theo hàm sin. Phông chữ có chân thanh mảnh kèm chữ viết tay cho tên. Tránh màu chói, tránh ghi sai ngày giờ địa điểm và tránh nhồi họa tiết che chữ.",
    swatch: ["#fdf6f0", "#d4a373", "#e5989b", "#6d6875", "#b5838d"],
  },
  {
    id: "memorial-tribute",
    name: { vi: "Tưởng niệm tri ân", en: "Memorial Tribute" },
    summary: {
      vi: "Ngọn nến lung linh, ánh sáng dịu và dòng chữ tri ân trang nghiêm.",
      en: "Flickering candle, soft light and solemn words of tribute.",
    },
    guide:
      "Dựng bằng SVG với ngọn nến ở giữa, quầng sáng tròn mờ dần và vài hạt sáng nhỏ bay lên chậm. Bảng màu xanh đen sâu, vàng ấm của ngọn lửa, xám xanh và trắng ngà cho chữ, không dùng màu rực. Ngọn lửa dao động bằng hàm sin tần số thấp nhiều lớp theo số khung, nhịp rất chậm, mỗi dòng chữ hiện 5-6 giây và mờ dần. Chuyển cảnh bằng mờ chéo dài 1.5 giây, không dùng cắt cứng. Phông chữ có chân thanh nhã, cỡ vừa, căn giữa. Tránh nhạc điệu hay hiệu ứng ồn ào, tránh hình ảnh gây sốc và tránh dùng lời lẽ sáo rỗng thiếu tôn trọng.",
    swatch: ["#101820", "#f2c879", "#8d99ae", "#e5e5e5", "#3b4252"],
  },
  {
    id: "startup-pitch",
    name: { vi: "Gọi vốn startup", en: "Startup Pitch" },
    summary: {
      vi: "Bộ slide pitch với bóng đèn ý tưởng, đường tăng trưởng hình gậy khúc côn cầu và mục tiêu.",
      en: "Pitch deck with a lightbulb idea, a hockey-stick growth line and the ask.",
    },
    guide:
      "Dựng bằng SVG và HTML với khung slide 16:9 trong video dọc hoặc ngang, mỗi slide đúng một ý: vấn đề, giải pháp, thị trường, tăng trưởng, đội ngũ, đề nghị. Bảng màu trắng sạch, tím điện, hồng sáng, đen xanh cho chữ và vàng cho bóng đèn ý tưởng. Mỗi slide 3-4 giây, đường tăng trưởng vẽ dần bằng stroke-dashoffset rồi chấm cuối nảy lên kèm con số chính. Chuyển slide bằng trượt ngang ngắn 0.4 giây. Phông chữ không chân đậm cho tiêu đề. Tránh biểu đồ tăng trưởng bịa không có dữ liệu thật và tránh chữ nhỏ hơn 28 điểm ảnh.",
    swatch: ["#ffffff", "#7c3aed", "#ec4899", "#0f172a", "#fde047"],
  },
  {
    id: "roadmap-quarters",
    name: { vi: "Lộ trình theo quý", en: "Roadmap by Quarter" },
    summary: {
      vi: "Con đường uốn lượn qua các cột mốc quý, mỗi cột mốc là một lá cờ và mục tiêu.",
      en: "A winding road through quarterly milestones, each marked with a flag and a goal.",
    },
    guide:
      "Dựng bằng SVG với một đường cong lớn vẽ dần bằng stroke-dashoffset, các cột mốc là cờ nhỏ cắm dọc đường, camera trượt theo đầu đường. Bảng màu nền xanh bạc hà nhạt, xanh lá đậm cho đường, cam cho cờ đã đạt, xanh dương cho cột mốc sắp tới và xám than cho chữ. Mỗi quý 3 giây gồm nhãn Q1-Q4, tên mục tiêu và trạng thái hoàn thành hoặc dự kiến. Cột mốc đã xong có dấu tích, cột mốc dự kiến nét đứt để phân biệt. Phông chữ không chân vừa phải. Tránh hứa hẹn ngày cố định cho mục chưa chắc chắn và tránh quá 4 mục mỗi quý.",
    swatch: ["#f0fdf4", "#15803d", "#f97316", "#0284c7", "#334155"],
  },
  {
    id: "team-intro",
    name: { vi: "Giới thiệu đội ngũ", en: "Team Introduction" },
    summary: {
      vi: "Sơ đồ tổ chức dạng cây với ảnh chân dung tròn, tên và chức danh từng người.",
      en: "Org-chart tree with round portraits, a name and role for each person.",
    },
    guide:
      "Dựng bằng SVG với các nút tròn chân dung nối nhau bằng đường gấp khúc, người đứng đầu ở trên rồi tỏa xuống các nhóm. Bảng màu hồng nhạt nền, hồng đậm, xanh ngọc, vàng hổ phách và chàm đậm cho chữ, mỗi nhóm một màu viền. Các nút mọc từ trên xuống, mỗi tầng cách nhau 0.5 giây, đường nối vẽ dần trước khi nút hiện. Thu phóng vào từng nhóm 3 giây để đọc tên và chức danh. Phông chữ không chân tròn, tên đậm và chức danh nhạt. Tránh đưa thông tin cá nhân nhạy cảm như số điện thoại và tránh sơ đồ quá 12 nút trong một khung.",
    swatch: ["#fdf2f8", "#be185d", "#0891b2", "#f59e0b", "#312e81"],
  },
  {
    id: "map-route",
    name: { vi: "Hành trình trên bản đồ", en: "Map Route" },
    summary: {
      vi: "Bản đồ mảng màu, đường đi nét đứt chạy từ điểm xuất phát đến đích có ghim.",
      en: "Flat-colour map with a dashed route running from the start to a pinned destination.",
    },
    guide:
      "Dựng bằng SVG với bản đồ giả lập dạng mảng: khối xanh lá công viên, dải xanh nước sông, mạng đường phố và tuyến đường vẽ dần bằng stroke-dashoffset. Bảng màu xanh rêu nhạt, xanh nước, đỏ cho ghim đích, vàng cho điểm dừng và xanh đậm cho chữ. Camera chạy theo đầu tuyến, ghim rơi vào bằng nảy một lần, mỗi điểm dừng giữ 2 giây kèm tên nơi và quãng đường. Phương tiện nhỏ chạy dọc tuyến bằng vị trí tính từ đường cong. Phông chữ không chân nhỏ gọn cho nhãn đường. Tránh dùng bản đồ thật có bản quyền và tránh vẽ ranh giới lãnh thổ gây tranh cãi.",
    swatch: ["#e8f1e4", "#4a90a4", "#e63946", "#f1c453", "#2d3a2e"],
  },
  {
    id: "weather-report",
    name: { vi: "Bản tin thời tiết", en: "Weather Report" },
    summary: {
      vi: "Mặt trời và mây, nhiệt độ lớn và dự báo từng ngày bằng biểu tượng.",
      en: "Sun and cloud, big temperature and a day-by-day forecast of icons.",
    },
    guide:
      "Dựng bằng SVG với biểu tượng thời tiết đơn giản: mặt trời tia quay, mây trôi, giọt mưa rơi, bông tuyết, tia chớp, mỗi biểu tượng một vòng lặp riêng. Bảng màu nền trời xanh, trắng mây, vàng nắng, xám than cho chữ và xanh nhạt cho mưa. Bố cục có nhiệt độ hiện tại cỡ khổng lồ ở giữa, hàng 5 ngày tới ở dưới, mỗi ô vào lần lượt cách nhau 0.2 giây. Nền chuyển gradient theo thời điểm trong ngày. Phông chữ không chân mỏng cho số nhiệt độ lớn. Tránh số liệu bịa khi dùng cho bản tin thật và tránh quá nhiều chỉ số phụ như áp suất, độ ẩm trên cùng một màn.",
    swatch: ["#4facfe", "#ffffff", "#fcd34d", "#334155", "#93c5fd"],
  },
  {
    id: "sports-score",
    name: { vi: "Tỉ số thể thao", en: "Sports Score" },
    summary: {
      vi: "Bảng điện tử tỉ số hai đội, quả bóng và sân cỏ, nhịp như bản tin thể thao.",
      en: "Scoreboard with two teams, a ball and a pitch, paced like a sports bulletin.",
    },
    guide:
      "Dựng bằng SVG và HTML với bảng tỉ số hai hàng, logo đội là hình khiên đơn giản tự vẽ, số tỉ số đổi bằng lật thẻ khi có bàn thắng. Bảng màu xanh sân cỏ rất đậm, xanh lá, vàng cho bàn thắng, trắng cho chữ và đỏ cho thẻ phạt. Bàn thắng mới kích hoạt cú phóng to số 0.4 giây kèm vệt sáng, thời gian trận chạy bằng đồng hồ phút giây theo số khung. Cuối clip có bảng tóm tắt người ghi bàn từng phút. Phông chữ nén đậm cho số. Tránh dùng logo hoặc tên cầu thủ có bản quyền thật và tránh cá cược hay dự đoán tiền bạc.",
    swatch: ["#0a1f0a", "#16a34a", "#fde047", "#ffffff", "#dc2626"],
  },
  {
    id: "market-ticker",
    name: { vi: "Bảng giá thị trường", en: "Market Ticker" },
    summary: {
      vi: "Biểu đồ nến, dải chạy mã và mức tăng giảm; chỉ minh họa, không phải lời khuyên đầu tư.",
      en: "Candlestick chart, scrolling tickers and up-down moves; illustration only, not investment advice.",
    },
    guide:
      "Dựng bằng SVG và Canvas 2D: các cây nến xanh lục tăng và đỏ hồng giảm vẽ dần từ trái sang phải, dải mã chạy ngang ở đáy bằng dịch chuyển theo số khung. Bảng màu nền xanh đen gần như đen, lục ngọc cho tăng, hồng đỏ cho giảm, xám xanh cho lưới và trắng lam cho chữ. Mỗi cụm dữ liệu 4-5 giây, số đổi bằng đếm lên làm tròn, mũi tên tăng giảm nảy một lần. Phông chữ số cùng độ rộng. Bắt buộc có dòng chú thích Dữ liệu minh họa, không phải lời khuyên đầu tư ở cuối. Tránh số liệu giả trình bày như thật và tránh lời hứa lợi nhuận.",
    swatch: ["#060b13", "#00c896", "#ff4d6d", "#7a8aa3", "#e6edf5"],
  },
  {
    id: "science-lesson",
    name: { vi: "Khoa học trực quan", en: "Science Lesson" },
    summary: {
      vi: "Nguyên tử với các quỹ đạo electron, bình thí nghiệm và nhãn giải thích khái niệm.",
      en: "Atom with electron orbits, a lab flask and labels explaining the concept.",
    },
    guide:
      "Dựng bằng SVG và Canvas 2D: hạt nhân tròn ở giữa, các quỹ đạo elip nghiêng và electron chạy theo vị trí tính từ góc quay theo số khung. Bảng màu xanh hải quân đậm, xanh lơ điện, vàng cho hạt nhân, hồng cho điểm cần chú ý và trắng xanh cho nhãn. Mỗi khái niệm 4-6 giây, thu phóng từ vật thể lớn xuống cấp nhỏ hơn, nhãn nối bằng đường chỉ mảnh. Hiện công thức hoặc đơn vị bằng chữ monospace nhỏ ở góc. Chuyển cảnh bằng mờ nhẹ giữa các cấp thu phóng. Tránh giải thích sai kiến thức, tránh quỹ đạo quá nhiều làm rối và tránh thí nghiệm nguy hiểm có thể bắt chước.",
    swatch: ["#041c32", "#04d9ff", "#ffd700", "#ff5d8f", "#e0fbfc"],
  },
  {
    id: "history-timeline",
    name: { vi: "Dòng thời gian lịch sử", en: "History Timeline" },
    summary: {
      vi: "Trục năm trên giấy cổ với cột đá, mốc sự kiện và ảnh chụp thời đại.",
      en: "A year axis on aged paper with stone columns, event markers and era snapshots.",
    },
    guide:
      "Dựng bằng SVG với trục thời gian ngang, các mốc năm là cột đá hoặc vòng tròn có đường chỉ lên thẻ sự kiện, nền giấy cũ có vân mờ. Bảng màu be giấy cổ, nâu đất, đỏ gạch cho mốc quan trọng và xám xanh tối cho chữ. Camera trượt ngang đều dọc theo trục, mỗi mốc dừng 3-4 giây hiện năm cỡ lớn, một câu mô tả và biểu tượng. Khoảng cách giữa mốc tỉ lệ theo số năm thật. Phông chữ có chân kiểu sách cổ cho tiêu đề. Tránh phán xét chính trị hay xuyên tạc sự kiện và tránh ghi niên đại khi chưa kiểm chứng nguồn.",
    swatch: ["#e8dcc4", "#8b5e34", "#a4161a", "#3d405b", "#fff8e7"],
  },
  {
    id: "math-formula",
    name: { vi: "Công thức toán học", en: "Math Formula" },
    summary: {
      vi: "Bảng đen phấn trắng, công thức hiện dần, hình học và số pi minh họa từng bước.",
      en: "Chalkboard with formulas appearing stroke by stroke, geometry and pi as visual steps.",
    },
    guide:
      "Dựng bằng SVG với nền bảng xanh đen và nét phấn: công thức viết bằng đường stroke-dashoffset, hình học như tam giác vuông, hình tròn và trục tọa độ vẽ dần. Bảng màu xanh bảng đen, trắng phấn, vàng phấn cho kết quả, xanh bạc hà cho hình phụ và hồng đỏ cho bước sai cần sửa. Mỗi bước biến đổi 3-5 giây, thay đổi giữa hai vế bằng mũi tên và hiệu ứng thế chữ mờ dần. Chữ số và ký hiệu phông có chân kiểu toán học, kích thước lớn. Tránh bỏ các bước trung gian quan trọng và tránh dùng quá 3 công thức cùng lúc trên một màn.",
    swatch: ["#1b3a2d", "#f8f8f2", "#ffd166", "#7ee0c3", "#ef476f"],
  },
  {
    id: "language-flashcard",
    name: { vi: "Thẻ học ngoại ngữ", en: "Language Flashcard" },
    summary: {
      vi: "Thẻ từ vựng lật mặt, bong bóng hội thoại hai ngôn ngữ và phát âm từng từ.",
      en: "Vocabulary card that flips, two-language speech bubbles and per-word pronunciation.",
    },
    guide:
      "Dựng bằng HTML/CSS 3D với thẻ lật quanh trục dọc: mặt trước từ ngoại ngữ cỡ lớn, mặt sau nghĩa tiếng Việt, ví dụ và phiên âm. Bảng màu nền kem, đỏ cho từ mới, xanh dương cho nghĩa, xanh lá cho đúng và xám than cho chữ. Mỗi thẻ 4 giây: hiện từ 1.5 giây, lật 0.5 giây, giữ nghĩa 2 giây, sau đó hai bong bóng hội thoại minh họa câu ví dụ. Mỗi 5 thẻ có một màn ôn tập chọn đáp án đúng. Phông chữ không chân tròn, phiên âm monospace. Tránh dịch sai hoặc phiên âm không kiểm chứng và tránh quá 8 thẻ mỗi video.",
    swatch: ["#fffaf0", "#ef4444", "#2563eb", "#22c55e", "#1f2937"],
  },
  {
    id: "meditation-relax",
    name: { vi: "Thư giãn thiền định", en: "Meditation Relax Loop" },
    summary: {
      vi: "Hoa sen, trăng và vòng tròn lan tỏa chậm theo nhịp thở, lặp vô tận.",
      en: "Lotus, moon and slowly spreading rings in a breathing rhythm, looping forever.",
    },
    guide:
      "Dựng bằng SVG với hoa sen nhiều cánh ở giữa, vầng trăng phía trên và các vòng tròn đồng tâm nở dần rồi tan. Bảng màu chàm đêm, tím xanh, xanh nhạt, hồng phấn và trắng lam mềm, độ tương phản thấp dễ chịu. Nhịp thở 8 giây: hít 4 giây vòng nở và cánh hoa mở, thở ra 4 giây vòng co lại, tính bằng hàm sin của số khung để vòng lặp khớp hoàn toàn. Không chữ hoặc chỉ một dòng nhỏ mờ gợi ý hít vào thở ra. Chuyển động chậm, easing mềm, tuyệt đối không cắt cảnh cứng. Tránh chớp sáng, tránh màu rực và tránh thêm hiệu ứng làm phân tán sự tập trung.",
    swatch: ["#1a1b3a", "#6a5acd", "#a0c4ff", "#ffc8dd", "#e0e7ff"],
  },
];
