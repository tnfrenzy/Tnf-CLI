# TNF CLI 0.1.14 — Release notes / Ghi chú phát hành

Installer / Bộ cài: `TNF-CLI-Setup-0.1.14.exe` (26.0 MB, 27,272,001 bytes)
SHA-256: `30ee2f24775003c3140971032627f5cc365c21618054778a748e140cccb2ddfc`

---

## English

**TNF CLI** is a local Windows web app (runs only on `127.0.0.1`) that orchestrates the [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) on your own machine using your claude.ai subscription (no API key). Installing over 0.1.13 keeps your data in `%LOCALAPPDATA%\TNF\Controller`.

### What's new in 0.1.14

A release about **Video Studio**. Everything from 0.1.13 is included.

- **62 genres and 62 styles:** up from 30 each, every one with its own illustration made in code that matches its meaning. The lists are split into pages so the grids stay quick to browse.
- **Edit tools for a built video:**
  - change the length of a scene, or move it up or down, without a Claude run;
  - build a clip from a single scene;
  - restyle a video with another genre or style;
  - version history with restore (the last 10 versions are kept);
  - duplicate a video, and edit its name and description.
- Ideas and sources for the new entries are listed in `docs/codevideo-genres-styles.md`.

### Known limits
- The restyle run with Claude was covered by tests but not yet run end to end on a real project.

### Upgrade notes
- Close the app completely (tray icon, then Exit) before installing, otherwise the old process keeps serving the old UI and server code. After installing, reopen the app and press Ctrl+F5.
- Estimated costs are estimates, not invoices.

### Requirements
- Windows 10 or 11 (64-bit).
- [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and signed in with your claude.ai account. Do not set `ANTHROPIC_API_KEY`.
- Git, for coding environments.

---

## Tiếng Việt

**TNF CLI** là app web chạy cục bộ trên Windows (chỉ ở `127.0.0.1`), điều phối [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) trên máy bạn bằng gói thuê bao claude.ai (không dùng API Key). Cài đè lên 0.1.13 vẫn giữ dữ liệu trong `%LOCALAPPDATA%\TNF\Controller`.

### Có gì mới trong 0.1.14

Bản tập trung vào **Dựng Video**. Đã gồm mọi thay đổi của 0.1.13.

- **62 thể loại và 62 phong cách:** tăng từ 30 mỗi loại, mỗi mục có hình minh họa riêng tự sinh bằng code, đúng với ý nghĩa của nó. Danh sách chia trang để lưới vẫn dễ duyệt.
- **Công cụ chỉnh sửa video đã tạo:**
  - đổi độ dài một cảnh hoặc dời cảnh lên xuống, không cần chạy Claude;
  - tạo đoạn clip từ một cảnh;
  - đổi phong cách video sang thể loại hoặc phong cách khác;
  - lịch sử phiên bản có khôi phục (giữ 10 bản gần nhất);
  - nhân đôi video, sửa tên và mô tả.
- Ý tưởng và nguồn tham khảo của các mục mới ghi trong `docs/codevideo-genres-styles.md`.

### Giới hạn đã biết
- Lượt chạy Claude của chức năng đổi phong cách đã có test nhưng chưa chạy trọn vẹn trên một dự án thật.

### Lưu ý khi nâng cấp
- Thoát hẳn app (biểu tượng khay, chọn Thoát) trước khi cài, nếu không tiến trình cũ vẫn phục vụ giao diện và mã server cũ. Cài xong mở lại app rồi nhấn Ctrl+F5.
- Chi phí hiển thị chỉ là ước tính, không phải hóa đơn.

### Yêu cầu
- Windows 10 hoặc 11 (64-bit).
- Đã cài và đăng nhập [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) bằng tài khoản claude.ai. Không đặt `ANTHROPIC_API_KEY`.
- Git, cho các môi trường lập trình.
