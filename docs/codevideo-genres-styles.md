# Thể loại và phong cách của Xưởng Dựng Video (codevideo)

Tài liệu ghi lại danh mục cố định trong mã (`src/core/codevideo/catalog.ts`), nguồn tham khảo ý tưởng và các lựa chọn tối ưu dựng video đã cân nhắc.

## 1. Danh mục hiện có

- Mỗi tab (Thể loại, Phong cách) có **62 thể loại** và **62 phong cách** (30 mục gốc cộng 32 mục mới ở `catalog-genres-more.ts`, `catalog-styles-more.ts`), hiển thị thành lưới 5 thẻ mỗi hàng, 3 hàng mỗi trang (xem mục 7); mỗi thẻ gồm hình minh họa, tiêu đề và mô tả (thu hẹp còn 3 rồi 2 cột trên cửa sổ hẹp).
- **Hình minh họa do mã tự vẽ, mỗi mục một hình riêng** (`src/core/codevideo/art.ts`): SVG nhúng dưới dạng data URI trong thẻ `<img>`, không tải ảnh ngoài, không có tệp ảnh trong repo. Mỗi id được ánh xạ tường minh tới một hàm vẽ (`GENRE_ART`, `STYLE_ART`), không chọn theo hash. **Thể loại** được vẽ như cảnh hoặc biểu tượng của chủ đề (quảng cáo, hướng dẫn, bản tin, đếm ngược, dòng thời gian...). **Phong cách** được vẽ bằng cùng một chủ thể mẫu (tòa tháp thang máy ban ngày) với hiệu ứng riêng của phong cách đó (neon, pixel, nét mảnh, màu nước, nhiễu, bản vẽ...), nên so sánh được với nhau. Màu luôn lấy từ `swatch`. Id lạ nhận hình dấu hỏi chung. Test `catalog-art.test.ts` bắt lỗi: thiếu ánh xạ, hai mục trùng hình, id lạ bị gán hình bừa.
- Mỗi phong cách có token màu, phông và CSS tĩnh trong `config/codevideo/lib/tnf-styles.js` (không dùng animation, không ngẫu nhiên, không mạng); test `styles-lib.test.ts` đối chiếu màu với `swatch` trong danh mục.
- Cách thêm mục mới: xem phần đầu `catalog.ts`; hai bài kiểm `catalog.test.ts` và `styles-lib.test.ts` bắt các lỗi thường gặp (id trùng, thiếu bản dịch, guide ngoài 4 đến 8 câu, swatch sai, thiếu token).

### Thể loại (62)

| # | id | Tên | Mô tả |
|---|----|-----|-------|
| 1 | `animation-2d` | Hoạt hình 2D / 2D Animation | Nhân vật và hình khối phẳng chuyển động mượt, kể chuyện bằng hình. |
| 2 | `scene-3d` | Dựng cảnh 3D / 3D Scene | Cảnh 3D dựng bằng mã với camera chuyển động và ánh sáng. |
| 3 | `explainer` | Giải thích / Explainer | Video giải thích khái niệm bằng sơ đồ, biểu tượng và chữ rõ ràng. |
| 4 | `post-fx` | Xử lý hậu kỳ / Post-processing | Hiệu ứng hình ảnh kiểu hậu kỳ: bóng mờ, nhiễu, quang sai, chuyển cảnh. |
| 5 | `tvc` | TVC / TVC | Quảng cáo ngắn nhịp nhanh, thông điệp sản phẩm rõ và lời kêu gọi hành động. |
| 6 | `product-demo` | Giới thiệu sản phẩm / Product Demo | Trình bày tính năng sản phẩm theo từng bước, có cận cảnh và chú thích. |
| 7 | `kinetic-typography` | Chữ chuyển động / Kinetic Typography | Chữ là nhân vật chính, nhảy theo nhịp lời nói hoặc nhạc. |
| 8 | `data-viz` | Biểu đồ dữ liệu / Data Visualization | Biểu đồ và số liệu động, kể câu chuyện bằng con số. |
| 9 | `infographic` | Đồ họa thông tin / Infographic | Thông tin cô đọng thành biểu tượng, số lớn và khối màu. |
| 10 | `tutorial-howto` | Hướng dẫn từng bước / Tutorial / How-to | Các bước đánh số rõ ràng, mỗi bước một hình minh họa. |
| 11 | `lyric-video` | Video lời bài hát / Lyric Video | Lời hiện theo nhịp nhạc trên nền hình động nhẹ. |
| 12 | `logo-reveal` | Hiện logo / Logo Reveal | Màn hiện logo ngắn, gọn, có điểm nhấn thương hiệu. |
| 13 | `social-short` | Video dọc ngắn / Social Short | Video dọc 9:16 nhịp nhanh cho mạng xã hội, chữ lớn, mở đầu bắt mắt. |
| 14 | `testimonial` | Lời chứng thực / Testimonial | Trích lời khách hàng kèm tên, chức danh và ảnh đại diện. |
| 15 | `event-promo` | Quảng bá sự kiện / Event Promo | Thông báo sự kiện với ngày giờ, địa điểm và lời mời tham gia. |
| 16 | `real-estate-tour` | Tham quan công trình / Property / Site Tour | Lướt qua các không gian, có nhãn tên khu vực và thông số chính. |
| 17 | `photo-slideshow` | Trình chiếu ảnh / Photo Slideshow | Chuỗi ảnh với chuyển cảnh mượt và chú thích ngắn. |
| 18 | `news-ticker` | Bản tin chạy chữ / News Ticker | Khung tin tức với tiêu đề, dòng chữ chạy và logo kênh. |
| 19 | `countdown-teaser` | Đếm ngược / Countdown Teaser | Đếm ngược hồi hộp dẫn tới một lần công bố. |
| 20 | `quote-card` | Thẻ trích dẫn / Quote Card | Một câu nói đáng nhớ trên nền đẹp, hiện chậm rãi. |
| 21 | `music-visualizer` | Hình ảnh theo nhạc / Music Visualizer | Cột, vòng và sóng nhảy theo biên độ âm thanh định sẵn. |
| 22 | `process-timeline` | Dòng thời gian quy trình / Process Timeline | Các mốc nối nhau trên một đường thời gian rõ ràng. |
| 23 | `comparison` | So sánh / Comparison | Đặt hai phương án cạnh nhau với tiêu chí và kết luận. |
| 24 | `comic-story` | Truyện tranh chuyển động / Comic Storytelling | Các ô tranh hiện lần lượt kèm bong bóng thoại. |
| 25 | `whiteboard` | Bảng trắng / Whiteboard | Nét vẽ tay xuất hiện dần trên nền bảng trắng. |
| 26 | `showcase-reel` | Giới thiệu kỹ thuật / Technical Showcase | Trình bày thông số, sơ đồ và ưu điểm của thiết bị hay công trình kỹ thuật. |
| 27 | `trailer-teaser` | Trailer / Teaser / Trailer / Teaser | Cắt nhanh các khoảnh khắc, tiêu đề lớn và nhịp dồn tới đoạn kết. |
| 28 | `intro-outro` | Mở đầu và kết thúc / Intro / Outro | Đoạn mở và đoạn đóng tái sử dụng được, có logo và kêu gọi theo dõi. |
| 29 | `ui-walkthrough` | Hướng dẫn giao diện / UI Walkthrough | Mô phỏng thao tác trên giao diện phần mềm, con trỏ di chuyển và nhấp. |
| 30 | `faq-qa` | Hỏi đáp nhanh / FAQ / Q&A | Câu hỏi hiện trước, câu trả lời gọn hiện sau, lần lượt từng cặp. |
| 31 | `podcast-audiogram` | Audiogram podcast / Podcast Audiogram | Đoạn trích podcast với micro, sóng âm nhảy theo giọng nói và phụ đề từng câu. |
| 32 | `unboxing` | Mở hộp sản phẩm / Unboxing | Hộp các tông mở nắp, sản phẩm bật ra cùng tia sáng và nhãn giới thiệu. |
| 33 | `before-after` | Trước và sau / Before / After | Khung chia đôi với thanh trượt quét qua, so sánh hiện trạng và kết quả. |
| 34 | `recipe-cooking` | Công thức nấu ăn / Recipe / Cooking | Nguyên liệu rơi vào chảo, hơi bốc lên, từng bước nấu kèm thời gian và định lượng. |
| 35 | `travel-vlog` | Nhật ký du lịch / Travel Vlog | Vali, ghim địa điểm và núi biển chuyển cảnh theo từng điểm đến của chuyến đi. |
| 36 | `fitness-workout` | Bài tập thể hình / Fitness Workout | Tạ đòn, đếm số lần và hiệp nghỉ, nhịp mạnh dứt khoát theo từng động tác. |
| 37 | `game-trailer` | Trailer trò chơi / Game Trailer | Tay cầm, chỉ số nhân vật và cảnh hành động nhịp nhanh kết bằng tên game. |
| 38 | `safety-training` | Đào tạo an toàn / Safety Training | Mũ bảo hộ, biển cảnh báo tam giác và quy trình an toàn từng bước, ví dụ thang máy hay công trường. |
| 39 | `case-study` | Nghiên cứu điển hình / Case Study | Hồ sơ khách hàng: vấn đề, giải pháp và kết quả đo bằng con số lớn. |
| 40 | `year-in-review` | Tổng kết cả năm / Year in Review | Thẻ tổng kết kiểu wrapped: top xếp hạng, số lớn và khoảnh khắc nổi bật của năm. |
| 41 | `release-notes` | Ghi chú phát hành / Release Notes | Nhật ký thay đổi theo phiên bản: thẻ số phiên bản, mục mới, sửa lỗi và cải tiến. |
| 42 | `onboarding-welcome` | Chào mừng người mới / Onboarding Welcome | Bong bóng chào, các bước làm quen đánh dấu hoàn thành và lời mời bắt đầu. |
| 43 | `recruiting-job` | Tuyển dụng / Recruiting / Job Post | Thẻ tin tuyển dụng có hình người, vị trí, quyền lợi và nút ứng tuyển. |
| 44 | `webinar-promo` | Quảng bá hội thảo / Webinar Promo | Màn hình laptop có diễn giả, lịch ngày giờ, chấm trực tiếp và nút đăng ký. |
| 45 | `code-walkthrough` | Giải thích mã nguồn / Code Walkthrough | Cửa sổ trình soạn mã, dòng được tô sáng lần lượt kèm chú thích giải thích. |
| 46 | `product-launch` | Ra mắt sản phẩm / Product Launch | Tên lửa cất cánh với đếm ngược và tiết lộ sản phẩm mới đầy phấn khích. |
| 47 | `flash-sale` | Khuyến mãi chớp nhoáng / Flash Sale | Nhãn giá giảm mạnh với tia chớp, phần trăm khổng lồ và đồng hồ đếm lùi. |
| 48 | `holiday-greeting` | Thiệp chúc mừng lễ / Holiday Greeting | Cây thông có đèn và quả cầu, tuyết rơi nhẹ cùng lời chúc ấm áp. |
| 49 | `wedding-invitation` | Thiệp mời cưới / Wedding Invitation | Phong bì mở ra thiệp có đôi nhẫn, trái tim, tên cô dâu chú rể và ngày giờ. |
| 50 | `memorial-tribute` | Tưởng niệm tri ân / Memorial Tribute | Ngọn nến lung linh, ánh sáng dịu và dòng chữ tri ân trang nghiêm. |
| 51 | `startup-pitch` | Gọi vốn startup / Startup Pitch | Bộ slide pitch với bóng đèn ý tưởng, đường tăng trưởng hình gậy khúc côn cầu và mục tiêu. |
| 52 | `roadmap-quarters` | Lộ trình theo quý / Roadmap by Quarter | Con đường uốn lượn qua các cột mốc quý, mỗi cột mốc là một lá cờ và mục tiêu. |
| 53 | `team-intro` | Giới thiệu đội ngũ / Team Introduction | Sơ đồ tổ chức dạng cây với ảnh chân dung tròn, tên và chức danh từng người. |
| 54 | `map-route` | Hành trình trên bản đồ / Map Route | Bản đồ mảng màu, đường đi nét đứt chạy từ điểm xuất phát đến đích có ghim. |
| 55 | `weather-report` | Bản tin thời tiết / Weather Report | Mặt trời và mây, nhiệt độ lớn và dự báo từng ngày bằng biểu tượng. |
| 56 | `sports-score` | Tỉ số thể thao / Sports Score | Bảng điện tử tỉ số hai đội, quả bóng và sân cỏ, nhịp như bản tin thể thao. |
| 57 | `market-ticker` | Bảng giá thị trường / Market Ticker | Biểu đồ nến, dải chạy mã và mức tăng giảm; chỉ minh họa, không phải lời khuyên đầu tư. |
| 58 | `science-lesson` | Khoa học trực quan / Science Lesson | Nguyên tử với các quỹ đạo electron, bình thí nghiệm và nhãn giải thích khái niệm. |
| 59 | `history-timeline` | Dòng thời gian lịch sử / History Timeline | Trục năm trên giấy cổ với cột đá, mốc sự kiện và ảnh chụp thời đại. |
| 60 | `math-formula` | Công thức toán học / Math Formula | Bảng đen phấn trắng, công thức hiện dần, hình học và số pi minh họa từng bước. |
| 61 | `language-flashcard` | Thẻ học ngoại ngữ / Language Flashcard | Thẻ từ vựng lật mặt, bong bóng hội thoại hai ngôn ngữ và phát âm từng từ. |
| 62 | `meditation-relax` | Thư giãn thiền định / Meditation Relax Loop | Hoa sen, trăng và vòng tròn lan tỏa chậm theo nhịp thở, lặp vô tận. |

### Phong cách (62)

| # | id | Tên | Mô tả |
|---|----|-----|-------|
| 1 | `pixel-art` | Pixel Art / Pixel Art | Ảnh điểm vuông kiểu game 8-bit, bảng màu giới hạn. |
| 2 | `hud` | HUD / HUD | Giao diện hiển thị kiểu khoa học viễn tưởng với khung, số liệu và đường quét. |
| 3 | `bauhaus` | Bauhaus / Bauhaus | Hình học cơ bản, màu nguyên sắc, bố cục bất đối xứng táo bạo. |
| 4 | `flat-vector` | Flat Vector / Flat Vector | Hình vector phẳng, màu tươi, không bóng đổ, gọn và hiện đại. |
| 5 | `aurora-glass` | Aurora & Glassmorphism / Aurora & Glassmorphism | Nền cực quang chuyển sắc mềm với thẻ kính mờ nổi lên. |
| 6 | `swiss-minimal` | Swiss Minimal / Swiss Minimal | Tối giản kiểu Thụy Sĩ: lưới chặt, chữ lớn, nhiều khoảng trắng. |
| 7 | `neon-synthwave` | Neon Synthwave / Neon Synthwave | Thẩm mỹ thập niên 80: neon tím hồng, lưới phối cảnh và mặt trời lặn. |
| 8 | `paper-cutout` | Paper Cutout / Paper Cutout | Hình cắt giấy xếp lớp với bóng đổ nhẹ, cảm giác thủ công. |
| 9 | `glitch-vhs` | Glitch VHS / Glitch VHS | Nhiễu băng từ, tách kênh màu và đường quét kiểu video cũ. |
| 10 | `duotone` | Duotone / Duotone | Ảnh và hình khối chỉ gồm hai tông màu đối lập. |
| 11 | `halftone-pop` | Halftone Pop / Halftone Pop | Chấm bi in báo màu rực kiểu pop art. |
| 12 | `isometric` | Isometric / Isometric | Hình khối nhìn nghiêng 30 độ như sơ đồ kiến trúc. |
| 13 | `blueprint` | Bản vẽ kỹ thuật (Blueprint) / Blueprint | Nét trắng trên nền xanh bản vẽ, lưới và ghi chú kỹ thuật. |
| 14 | `neumorphism` | Neumorphism / Neumorphism | Khối nổi và lõm mềm cùng màu nền, bóng sáng tối nhẹ. |
| 15 | `brutalist` | Brutalist / Brutalist | Khối thô, viền đen dày, màu gắt và chữ to không trau chuốt. |
| 16 | `retro-70s` | Retro thập niên 70 / Retro 70s | Dải màu cam nâu vàng, chữ tròn dày và nền kem ấm. |
| 17 | `y2k-chrome` | Y2K Chrome / Y2K Chrome | Kim loại bóng, bong bóng và chữ cong của đầu những năm 2000. |
| 18 | `memphis` | Memphis / Memphis | Hình học vui mắt: chấm, zigzag, tam giác trên nền sáng. |
| 19 | `vaporwave` | Vaporwave / Vaporwave | Hồng tím pastel, tượng cổ, lưới mặt đất và chữ rộng. |
| 20 | `cyberpunk` | Cyberpunk / Cyberpunk | Đô thị đêm mưa neon, chữ kỹ thuật và cảnh báo vàng. |
| 21 | `noir-mono` | Noir đơn sắc / Noir Monochrome | Đen trắng tương phản cao, bóng đổ dài và hạt phim. |
| 22 | `watercolor` | Màu nước / Watercolor | Vệt màu loang mềm trên giấy, rìa nhòe và sắc độ nhẹ. |
| 23 | `risograph` | Risograph / Risograph | In hai ba màu chồng lệch nhẹ, hạt giấy và mực đậm. |
| 24 | `low-poly` | Low Poly / Low Poly | Mặt đa giác phẳng ghép thành cảnh, màu chia khối rõ. |
| 25 | `claymorphism` | Claymorphism / Claymorphism | Khối đất sét phồng mềm, bóng trong và ngoài tròn trịa. |
| 26 | `art-deco` | Art Deco / Art Deco | Đối xứng sang trọng, đường vàng trên nền đen, hình quạt và bậc thang. |
| 27 | `comic-book` | Truyện tranh Mỹ (Comic Book) / Comic Book | Nét đen dày, chấm bi, bong bóng thoại và chữ tượng thanh. |
| 28 | `terminal-code` | Terminal / Mã nguồn / Terminal / Code | Giao diện dòng lệnh: chữ xanh lá trên nền đen, gõ từng ký tự. |
| 29 | `newspaper-print` | Báo in cổ điển / Newspaper Print | Cột chữ có chân, tiêu đề kẻ đôi, ảnh hạt và giấy ngà. |
| 30 | `minimal-dark` | Tối giản nền tối / Minimal Dark | Nền gần đen, thẻ xám đậm, một màu nhấn và nhiều khoảng thở. |
| 31 | `ukiyo-e` | Tranh khắc gỗ Ukiyo-e / Ukiyo-e Woodblock | Tranh khắc gỗ Nhật: nét viền đậm, mảng màu phẳng, sóng vảy cá và vầng mặt trời đỏ. |
| 32 | `anime-cel` | Hoạt hình anime cel / Anime Cel Shading | Đổ bóng cel cứng hai tầng, nét viền tím đậm, tia tốc độ và lấp lánh kiểu anime. |
| 33 | `chalkboard` | Bảng phấn / Chalkboard | Nét phấn trắng nhòe trên bảng xanh lục, có vết lau và công thức viết tay. |
| 34 | `neon-sign` | Biển đèn neon ống / Neon Tube Sign | Ống đèn neon uốn cong phát sáng trước tường gạch tối, treo bằng dây điện. |
| 35 | `pencil-sketch` | Phác thảo bút chì / Pencil Sketch | Nét chì xám chồng nhiều lớp, gạch bóng chéo, đường dựng hình kéo dài và một nét chì đỏ. |
| 36 | `sumi-e` | Thủy mặc Sumi-e / Sumi-e Ink Wash | Mực tàu loang nhiều sắc xám, vài nét cọ dứt khoát, sương mù và con dấu đỏ. |
| 37 | `stained-window` | Kính màu nhà thờ / Cathedral Window | Các ô kính màu ngăn bằng gờ chì đen dày, khung vòm và ánh sáng xuyên qua. |
| 38 | `mosaic-tile` | Tranh khảm gạch men / Mosaic Tiles | Hình dựng từ các viên gạch nhỏ vuông, giữa các viên là vữa trắng, màu hơi lệch từng viên. |
| 39 | `cross-stitch` | Thêu chữ thập / Cross-stitch | Hình thêu bằng các mũi chéo chữ X trên vải aida có lưới lỗ. |
| 40 | `knitted-wool` | Len đan / Knitted Wool | Mặt phẳng phủ họa tiết mũi đan hình chữ V, gân len và cuộn len kèm sợi vắt. |
| 41 | `origami` | Gấp giấy Origami / Origami | Hình gấp từ giấy với các mặt phẳng chéo sáng tối, nếp gấp rõ và một chú hạc giấy. |
| 42 | `brick-toy` | Khối gạch đồ chơi / Toy Brick Build | Công trình xếp từ gạch nhựa có núm tròn, hàng gạch so le và tấm nền xanh lá. |
| 43 | `voxel` | Khối voxel / Voxel Blocks | Thế giới xếp từ khối lập phương nhỏ, đất cỏ và tháp bậc, nhìn chéo ba mặt. |
| 44 | `wireframe-3d` | Khung dây 3D / 3D Wireframe | Vật thể chỉ còn cạnh sáng xanh trên nền đen: nét khuất đứt, đỉnh vuông và trục tọa độ. |
| 45 | `topographic` | Bản đồ địa hình đường đồng mức / Topographic Contours | Đường đồng mức uốn lượn quanh ngọn đồi, sông xanh, la bàn và điểm độ cao. |
| 46 | `star-map` | Bản đồ sao chòm sao / Star Chart Constellation | Hình dựng bằng các ngôi sao nối nhau thành chòm sao trên nền trời đêm có vòng thiên cầu. |
| 47 | `holo-foil` | Lá ánh kim ba chiều / Holographic Foil | Bề mặt ánh cầu vồng hồng, lục lam, xanh chanh, tia phản chiếu chéo và sao lấp lánh. |
| 48 | `gradient-mesh` | Lưới chuyển sắc mềm / Gradient Mesh | Nền màu pastel hòa lẫn như lưới chuyển sắc, vật thể là bóng tối mảnh khảnh nổi trên đó. |
| 49 | `grain-gradient` | Chuyển sắc có nhiễu hạt / Grainy Gradient | Bầu trời hoàng hôn chuyển sắc kèm hạt nhiễu, vật thể là bóng đen xanh và mặt trời quầng sáng. |
| 50 | `win95-ui` | Giao diện Windows 95 / Windows 95 UI | Màn hình nền xanh mòng két, cửa sổ viền nổi, thanh tiêu đề xanh navy và thanh tác vụ xám. |
| 51 | `ascii-art` | Tranh ký tự ASCII / ASCII Art | Hình ghép từ ký tự monospace xanh nhạt trên nền đen, ký tự đặc hơn ở vùng sáng. |
| 52 | `led-dot-matrix` | Bảng đèn LED ma trận điểm / LED Dot Matrix | Lưới bóng LED tròn, chỉ vài điểm sáng đỏ cam tạo hình, các điểm còn lại tối mờ. |
| 53 | `sticker-die-cut` | Nhãn dán cắt viền / Die-cut Sticker | Hình dán với viền trắng dày, bóng đổ nhẹ, tem nhỏ kèm góc bong ở cuối. |
| 54 | `torn-paper-collage` | Ghép giấy xé / Torn Paper Collage | Các mảnh giấy xé mép răng cưa chồng lớp, băng dính và bóng đổ cứng. |
| 55 | `polaroid-tape` | Ảnh polaroid dán băng / Polaroid & Washi Tape | Ảnh polaroid nghiêng với viền trắng dày, chú thích viết tay và băng dính washi ở góc. |
| 56 | `sticky-note` | Giấy note ghi nhớ / Sticky Memo Notes | Những tờ giấy note vàng hồng xanh dán lệch, nét bút lông vẽ tay, góc giấy bong. |
| 57 | `mono-line` | Biểu tượng nét đơn / Mono-line Icon | Nét đơn dày bo tròn một màu, mảng tô cam lệch khỏi nét như in lệch, nền xám sáng. |
| 58 | `kawaii-pastel` | Kawaii pastel dễ thương / Kawaii Pastel | Nền hồng chấm bi, mọi vật có mặt cười, má hồng, tim và sao nhỏ. |
| 59 | `steampunk-brass` | Hơi nước đồng thau Steampunk / Steampunk Brass | Tấm đồng đóng đinh tán, bánh răng, ống dẫn hơi, đồng hồ áp suất và kính xanh rỉ. |
| 60 | `art-nouveau` | Art Nouveau uốn lượn / Art Nouveau | Đường cong roi uốn lượn như dây leo, khung vòm hoa lá, bảng màu vàng đồng và lục thẫm. |
| 61 | `constructivism` | Áp phích kiến tạo Xô Viết / Constructivist Poster | Bố cục chéo mạnh, vòng tròn đỏ, dải đen, chữ khối nghiêng và ba màu đỏ đen kem. |
| 62 | `psychedelic-60s` | Ảo giác thập niên 60 / Psychedelic 60s | Các vòng tròn đồng tâm cong lượn sóng, màu hồng vàng xanh chói và hình méo như tan chảy. |

## 2. Nguồn tham khảo (chỉ lấy ý tưởng và tên gọi)

Đã tìm trên web và GitHub bằng tìm kiếm công khai, **chỉ đọc kết quả tìm kiếm, không tải hay chạy mã nào**. Không sao chép nguyên văn mã hay nội dung có bản quyền; phần mô tả và hướng dẫn trong danh mục do chúng tôi tự viết.

- [Opus Motion Library (GovinduSasanka/opus-motion-library)](https://github.com/GovinduSasanka/opus-motion-library) (qua trang tổng hợp [Gitee](https://gitee.com/snailheihei/opus-motion-library)): thư viện Remotion/React có nhóm xử lý ảnh (Ken Burns, duotone, halftone, glitch, phim) và bộ "styles engine" (woodcut, risograph, blueprint, neon-noir, anime-cel). Gợi ý các phong cách duotone, halftone-pop, glitch-vhs, risograph, blueprint.
- [bang-motion (bangtutorial/bang-motion)](https://github.com/bangtutorial/bang-motion): bộ prompt và kỹ năng với các dạng video mở đầu, quảng bá, demo sản phẩm, chữ chuyển động, giải thích. Gợi ý các thể loại product-demo, kinetic-typography, intro-outro, explainer.
- [zhuyansen/awesome-opus-5.5-video](https://github.com/zhuyansen/awesome-opus-5.5-video) và [LeaddeOpenLab/awesome-opus-5-5-video-prompts](https://github.com/LeaddeOpenLab/awesome-opus-5-5-video-prompts): bộ sưu tập video và prompt do mô hình viết; gợi ý các thể loại lyric-video, music-visualizer, trailer-teaser, countdown-teaser.
- [Chủ đề motion-graphics trên GitHub](https://github.com/topics/motion-graphics) và các bài tổng hợp xu hướng đồ họa chuyển động 2026 (kinetic typography, glitch, Y2K chrome, isometric, duotone, grunge): gợi ý y2k-chrome, isometric, brutalist, memphis, vaporwave, cyberpunk.
- Trang so sánh chính thức [Remotion so với Motion Canvas](https://www.remotion.dev/docs/compare/motion-canvas) và các bài so sánh Remotion, Motion Canvas, Revideo: thể loại giải thích, biểu đồ dữ liệu, hướng dẫn giao diện.
- Phong cách cổ điển (Bauhaus, Swiss, Art Deco, Memphis, Neumorphism, Claymorphism, Watercolor...) là tên gọi chung của ngành thiết kế, không thuộc về một kho mã nào.

- **Đợt mở rộng lên 62 mục mỗi tab** (chỉ lấy tên và ý tưởng, không sao chép mã hay nội dung, không tải hay chạy mã nào):
  - Thể loại: các bài liệt kê định dạng video ([castmagic](https://castmagic.io/blog/types-of-youtube-videos), [klap](https://klap.app/blog/types-of-video), [podcastle](https://podcastle.ai/blog/short-form-content), [hotmart](https://hotmart.com/en/blog/types-of-videos-examples)) gợi ý unboxing, audiogram, hướng dẫn, quảng bá; mẫu [Remotion audiogram](https://www.remotion.dev/templates/audiogram) và các dự án tổng kết năm kiểu GitHub Unwrapped gợi ý `podcast-audiogram`, `year-in-review`, `release-notes`; các thể loại còn lại (đào tạo an toàn, lộ trình theo quý, thiệp mời, bản tin thời tiết, thẻ học ngoại ngữ...) do chúng tôi tự chọn để khác hẳn 30 mục gốc. Danh sách chi tiết ở bảng phía trên.
  - Phong cách: các bài xu hướng thiết kế đồ họa 2026 ([G2](https://learn.g2.com/graphic-design-trends), [Adobe Express](https://www.adobe.com/express/learn/blog/graphic-design-trends-2026), [Creative Bloq](https://www.creativebloq.com), [Jukebox Print](https://www.jukeboxprint.com), [DesignRush](https://www.designrush.com/trends/state-of-design)) cùng nhắc collage, đồ họa thủ công xúc giác, hoài cổ (retro/punk), 3D, bento, neo-brutalism, icon vẽ tay; từ đó chọn `torn-paper-collage`, `polaroid-tape`, `sticky-note`, `sticker-die-cut`, `win95-ui`, `led-dot-matrix`, `voxel`, `wireframe-3d`, `brick-toy`, `cross-stitch`, `knitted-wool`... Các trường phái cổ điển (ukiyo-e, sumi-e, kính màu, khảm, art nouveau, kiến tạo Xô Viết, ảo giác thập niên 60) là tên gọi chung của ngành. Đổi id `stained-glass` thành `stained-window` vì ô tìm kiếm quét cả id và mô tả, và bài kiểm lọc "glass" chỉ được ra `aurora-glass`.

Lưu ý trung thực: các bài so sánh bên thứ ba có chỗ mâu thuẫn nhau (ví dụ nguồn gốc của Revideo), nên chỉ dùng làm gợi ý, không coi là số liệu.

## 3. Cài đặt theo tầng

Tầng là một dự án video của tòa nhà thứ 5. **Mọi cài đặt dựng nằm trong `project.json` của chính tầng đó** (trường `settings` cùng khung hình, fps, thời lượng; bộ nhận diện thương hiệu nằm trong `brand.json` của tầng), không có cài đặt chung của cả tòa nhà trong giao diện (cửa sổ cài đặt xưởng đã bỏ). Mở phòng của tầng, mục "Cài đặt tầng".

| Cài đặt | Giá trị | Ý nghĩa |
|---|---|---|
| Kích thước, fps, thời lượng | 240 đến 3840 px; 24, 25, 30, 50, 60; 3 đến 180 giây | Khung hình của video tầng này |
| `preset` | nhanh, cân bằng, chất lượng cao (mặc định), nhẹ tệp | CRF, preset x264/NVENC và chất lượng JPEG của khung chụp |
| `bitrateKbps` | 300 đến 80000 hoặc trống | Bitrate mục tiêu thay cho CRF (có maxrate và bufsize); hiện dung lượng ước tính |
| `workers` | 1 đến 4 (mặc định 1) | Số trang trình duyệt chụp khung song song |
| `frameCache` | bật/tắt (mặc định tắt) | Giữ khung bản cuối trong `out/.framecache` để dựng lại nhanh khi trang không đổi |
| `previewScale` | 0.25 đến 1 (mặc định 0.5) | Kích thước bản nháp và bản xem nhanh (xem trước nhẹ) |
| `reviewRounds` | 0 đến 3 (mặc định lấy từ cài đặt xưởng cũ, thường 1) | Số vòng Claude xem bảng khung rồi tự sửa |

API: `GET/PUT /api/codevideo/<slug>/settings` (PUT bị từ chối khi tầng đang bận hoặc qua đường hầm). Cài đặt xưởng cũ (`/api/codevideo/settings`: bộ nhận diện mặc định, đường dẫn trình duyệt và ffmpeg) vẫn còn ở API làm giá trị khởi tạo cho tầng mới, nhưng không còn giao diện.

Xóa tư liệu đã tải lên: `DELETE /api/codevideo/<slug>/assets?path=assets/<tên>` xóa tệp trên đĩa (và bỏ tham chiếu âm thanh nếu có); giao diện có nút Xóa kèm bước xác nhận từng tệp; bị từ chối qua đường hầm và khi tầng đang bận; chỉ xóa được tệp trong `assets/`.

## 4. Tùy chọn của các công cụ dựng video bằng mã đã cân nhắc

Kết quả tìm kiếm lần này không nêu chi tiết cấu hình của từng công cụ (chỉ có so sánh tổng quan), nên cột "Công cụ" dưới đây dựa trên hiểu biết chung về tài liệu công khai của chúng; chưa đối chiếu từng cờ với mã nguồn.

| Ý tưởng | Công cụ gợi ý | Quyết định | Lý do |
|---|---|---|---|
| Dựng song song nhiều luồng | Remotion `--concurrency` | **Đã làm** (`workers`, 1 đến 4) | Nhiều trang chụp cùng lúc, nhưng khung vẫn được đẩy vào ffmpeg theo đúng thứ tự; mặc định 1 vì máy yếu |
| Dùng lại khung không đổi | Cơ chế cache của các công cụ dựng theo khung | **Đã làm** (`frameCache`) | Khóa là băm nội dung trang, tư liệu và tham số; đổi âm thanh hoặc dựng lại y nguyên thì bỏ qua trình duyệt; khóa đổi thì xóa cache cũ |
| Preset chất lượng | Manim `-ql/-qm/-qh`, x264 preset | **Đã làm** (4 preset) | Một lựa chọn thay cho nhiều tham số |
| CRF hoặc bitrate | Remotion `--crf`, `--video-bitrate` | **Đã làm** (preset + `bitrateKbps`) | Bitrate cho người cần dung lượng dự đoán được |
| Giảm kích thước | Remotion `--scale`, preset nén | **Đã làm** (preset "nhẹ tệp", `previewScale`) | Bản nháp và xem nhanh nhỏ hơn; bản cuối nén kỹ hơn |
| Chất lượng ảnh khung | Remotion `--jpeg-quality` | **Đã làm** (nằm trong preset) | Giảm dữ liệu đẩy qua ống ffmpeg |
| Xem trước nhẹ | Bản xem trước độ phân giải thấp của Motion Canvas, Revideo | **Đã làm** (`previewScale` + bản xem nhanh 10 giây sẵn có) | Không cần dựng cả video để xem |
| Dựng song song nhiều tầng | Hàng đợi dựng của các dịch vụ render | Chưa làm | Giữ một lần dựng tại một thời điểm cho cả máy để không quá tải |
| ffmpeg.wasm | ffmpeg.wasm (`core` đơn luồng, `core-mt` đa luồng) | Không dùng | App đã có ffmpeg gốc nhanh hơn; bản wasm cần SharedArrayBuffer và tiêu đề cô lập nguồn gốc |
| Đóng gói MP4 trong trình duyệt | mp4-muxer (đã ngừng, thay bằng Mediabunny), mp4-wasm, WebCodecs | Không dùng | Chụp khung và mã hóa đã chạy qua ffmpeg; chuyển sang WebCodecs đòi viết lại ống dựng, và chất lượng/độ ổn định phụ thuộc trình duyệt |
| Render phía đám mây | Remotion Lambda, Cloud Run | Không dùng | Ngoài phạm vi: ứng dụng chạy cục bộ, không đưa tư liệu lên dịch vụ ngoài |
| Hoạt hình theo khung chính xác | Manim, Motion Canvas (tiến trình theo thời gian) | Đã tương thích | Hợp đồng `window.__seek(t)` của codevideo vốn đã là hàm thuần của thời gian, nên chụp song song và cache an toàn |

## 5. Kiểm chứng

- `tests/codevideo/catalog.test.ts`, `catalog-art.test.ts`, `styles-lib.test.ts`: danh mục, hình minh họa, token phong cách.
- `tests/codevideo/render-tune.test.ts`: tham số ffmpeg theo preset và bitrate, chụp song song vẫn đúng thứ tự khung, phát lại từ cache không mở trình duyệt, khóa băm.
- `tests/codevideo/floor-and-assets.test.ts`: cài đặt chỉ đổi đúng tầng, từ chối giá trị sai, bị chặn khi bận hoặc qua đường hầm; xóa tư liệu (đĩa, tham chiếu, đường dẫn lạ).

## 6. Chỉnh sửa video đã tạo (không dựng lại từ đầu)

Khảo sát: một dự án là trang `index.html` cùng `scenes/*.js`; mỗi cảnh khai báo `TNF.scene({ id, start, end, ... })` và hoạt họa theo thời gian cục bộ của cảnh, nên chỉ cần đổi hai con số (và tổng thời lượng ở `index.html`) là đổi được nhịp mà không cần Claude. Phần chỉnh nằm trong `scenes.ts`, `versions.ts`, `core.ts`, route `src/server/codevideo-routes.ts` và bảng "Chỉnh sửa nhanh" trong phòng dự án (`CodeVideoEditPanel.tsx`). Mọi thao tác ghi bị từ chối qua đường hầm và khi tầng đang bận.

| Ý tưởng | Quyết định | Cách làm / lý do |
|---|---|---|
| Chỉnh thời lượng từng cảnh | **Đã làm** | `PUT /<slug>/scenes {op:"duration"}`: cảnh sau dời theo, cập nhật tổng thời lượng ở `index.html` và `project.json`, tối thiểu 0,5 giây, tổng 3 đến 180 giây. Cảnh nào dùng mốc thời gian tuyệt đối có thể cần nhờ Claude chỉnh |
| Sắp xếp lại thứ tự cảnh | **Đã làm** | `{op:"move", dir}`: đổi chỗ với cảnh kề rồi xếp các cảnh nối nhau (mất phần chồng chéo cho hiệu ứng chuyển cảnh). Cảnh sai khuôn (thiếu `id/start/end` theo thứ tự chuẩn) không chỉnh được và được báo rõ, không đoán |
| Dựng lại chỉ một cảnh | **Đã làm** (xem thử) | `POST /<slug>/scene-clip`: dựng bản nháp riêng khoảng `[start,end)` ra `out/scene-<id>.mp4` (`RenderOptions.startSec`), không đụng trạng thái hay video đã có, không dùng cache khung. Không ghép lại thành video cuối từ đoạn lẻ vì chuyển cảnh và âm thanh chạy xuyên cảnh |
| Đổi thể loại / phong cách rồi dựng lại, giữ tư liệu | **Đã làm** | `POST /<slug>/restyle`: đổi `genre/style` của dự án rồi chạy một lượt sửa của Claude với hướng dẫn của mục mới (`buildRestyleInstruction`), giữ chữ, thứ tự cảnh và tư liệu; cache khung tự đổi khóa |
| Hoàn tác / khôi phục bản trước | **Đã làm** | Trang (`index.html`, `scenes/`, brand) được lưu vào `versions/<id>/` trước mỗi lượt Claude sửa, đổi phong cách, chỉnh cảnh hoặc khôi phục, giữ 10 bản mới nhất; tư liệu và video không sao chép (nặng, không đổi theo trang). Khôi phục cũng lưu trang hiện tại nên hoàn tác được cả việc hoàn tác; sau đó bấm Dựng lại. `versions/` không tính vào khóa cache khung |
| Nhân bản dự án | **Đã làm** | `POST /<slug>/duplicate`: chép trang, tư liệu, brand, lib và cài đặt tầng; bản chép bắt đầu ở trạng thái nháp, không có video, phiên bản hay chi phí |
| Sửa tiêu đề, mô tả | **Đã làm** | `PUT /<slug>/meta`; mô tả là chữ Claude đọc ở lần dựng sau |
| Đổi chữ trên cảnh | Dùng ô "Nhắn Claude sửa video" sẵn có | Chữ nằm trong mã từng cảnh, không có mô hình dữ liệu riêng; sửa tay bằng biểu mẫu sẽ phải đoán chuỗi trong mã nên không làm |
| Đổi nhạc | Dùng phần tư liệu sẵn có | Âm thanh là tệp trong `assets/` (có xóa và tải lên); đổi tệp rồi Dựng lại, cache khung vẫn dùng được vì chỉ âm thanh đổi |
| Phụ đề riêng | Không làm | Phụ đề là chữ trong cảnh, đi theo mục "đổi chữ" ở trên |
| Xóa hoặc thêm cảnh bằng biểu mẫu | Không làm | Thêm cảnh cần viết mã hoạt họa; xóa cảnh cần gỡ thẻ script và bù thời lượng, dễ làm hỏng trang. Nhờ Claude sửa |

Kiểm chứng: `tests/codevideo/edit-tools.test.ts` (đọc, sửa, đảo cảnh trên thư mục thật; phiên bản; khôi phục; nhân bản; restyle; xem thử một cảnh; bị chặn khi bận) và `tests/codevideo/routes-edit.test.ts` (các route và chặn qua đường hầm).

## 7. Phân trang danh mục

Lưới thể loại và phong cách vẫn 5 thẻ mỗi hàng, 3 hàng (15 thẻ) mỗi trang. Logic nằm trong hàm thuần `ui/src/codevideo/pagination.ts` (`paginate`, `pageNumbers`, `clampPage`, `pageOfIndex`) có test ở `tests/codevideo/catalog-pagination.test.ts`. Trang đang xem và ô tìm kiếm của từng tab do cửa sổ "Tạo video mới" giữ (`CodeVideoPopups.tsx`), nên chuyển tab qua lại không mất trang; gõ tìm kiếm thì quay về trang 1.
