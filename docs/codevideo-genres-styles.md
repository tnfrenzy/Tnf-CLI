# Thể loại và phong cách của Xưởng Dựng Video (codevideo)

Tài liệu ghi lại danh mục cố định trong mã (`src/core/codevideo/catalog.ts`), nguồn tham khảo ý tưởng và các lựa chọn tối ưu dựng video đã cân nhắc.

## 1. Danh mục hiện có

- Mỗi tab (Thể loại, Phong cách) có **30 thể loại** và **30 phong cách**, hiển thị thành lưới 5 thẻ mỗi hàng; mỗi thẻ gồm hình minh họa, tiêu đề và mô tả (thu hẹp còn 3 rồi 2 cột trên cửa sổ hẹp).
- **Hình minh họa do mã tự vẽ, mỗi mục một hình riêng** (`src/core/codevideo/art.ts`): SVG nhúng dưới dạng data URI trong thẻ `<img>`, không tải ảnh ngoài, không có tệp ảnh trong repo. Mỗi id được ánh xạ tường minh tới một hàm vẽ (`GENRE_ART`, `STYLE_ART`), không chọn theo hash. **Thể loại** được vẽ như cảnh hoặc biểu tượng của chủ đề (quảng cáo, hướng dẫn, bản tin, đếm ngược, dòng thời gian...). **Phong cách** được vẽ bằng cùng một chủ thể mẫu (tòa tháp thang máy ban ngày) với hiệu ứng riêng của phong cách đó (neon, pixel, nét mảnh, màu nước, nhiễu, bản vẽ...), nên so sánh được với nhau. Màu luôn lấy từ `swatch`. Id lạ nhận hình dấu hỏi chung. Test `catalog-art.test.ts` bắt lỗi: thiếu ánh xạ, hai mục trùng hình, id lạ bị gán hình bừa.
- Mỗi phong cách có token màu, phông và CSS tĩnh trong `config/codevideo/lib/tnf-styles.js` (không dùng animation, không ngẫu nhiên, không mạng); test `styles-lib.test.ts` đối chiếu màu với `swatch` trong danh mục.
- Cách thêm mục mới: xem phần đầu `catalog.ts`; hai bài kiểm `catalog.test.ts` và `styles-lib.test.ts` bắt các lỗi thường gặp (id trùng, thiếu bản dịch, guide ngoài 4 đến 8 câu, swatch sai, thiếu token).

### Thể loại (30)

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

### Phong cách (30)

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

## 2. Nguồn tham khảo (chỉ lấy ý tưởng và tên gọi)

Đã tìm trên web và GitHub bằng tìm kiếm công khai, **chỉ đọc kết quả tìm kiếm, không tải hay chạy mã nào**. Không sao chép nguyên văn mã hay nội dung có bản quyền; phần mô tả và hướng dẫn trong danh mục do chúng tôi tự viết.

- [Opus Motion Library (GovinduSasanka/opus-motion-library)](https://github.com/GovinduSasanka/opus-motion-library) (qua trang tổng hợp [Gitee](https://gitee.com/snailheihei/opus-motion-library)): thư viện Remotion/React có nhóm xử lý ảnh (Ken Burns, duotone, halftone, glitch, phim) và bộ "styles engine" (woodcut, risograph, blueprint, neon-noir, anime-cel). Gợi ý các phong cách duotone, halftone-pop, glitch-vhs, risograph, blueprint.
- [bang-motion (bangtutorial/bang-motion)](https://github.com/bangtutorial/bang-motion): bộ prompt và kỹ năng với các dạng video mở đầu, quảng bá, demo sản phẩm, chữ chuyển động, giải thích. Gợi ý các thể loại product-demo, kinetic-typography, intro-outro, explainer.
- [zhuyansen/awesome-opus-5.5-video](https://github.com/zhuyansen/awesome-opus-5.5-video) và [LeaddeOpenLab/awesome-opus-5-5-video-prompts](https://github.com/LeaddeOpenLab/awesome-opus-5-5-video-prompts): bộ sưu tập video và prompt do mô hình viết; gợi ý các thể loại lyric-video, music-visualizer, trailer-teaser, countdown-teaser.
- [Chủ đề motion-graphics trên GitHub](https://github.com/topics/motion-graphics) và các bài tổng hợp xu hướng đồ họa chuyển động 2026 (kinetic typography, glitch, Y2K chrome, isometric, duotone, grunge): gợi ý y2k-chrome, isometric, brutalist, memphis, vaporwave, cyberpunk.
- Trang so sánh chính thức [Remotion so với Motion Canvas](https://www.remotion.dev/docs/compare/motion-canvas) và các bài so sánh Remotion, Motion Canvas, Revideo: thể loại giải thích, biểu đồ dữ liệu, hướng dẫn giao diện.
- Phong cách cổ điển (Bauhaus, Swiss, Art Deco, Memphis, Neumorphism, Claymorphism, Watercolor...) là tên gọi chung của ngành thiết kế, không thuộc về một kho mã nào.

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
