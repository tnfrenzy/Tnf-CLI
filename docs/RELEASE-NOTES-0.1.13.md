# TNF CLI 0.1.13 — Release notes / Ghi chú phát hành

Installer / Bộ cài: `TNF-CLI-Setup-0.1.13.exe` (25.9 MB, 27,184,811 bytes)
SHA-256: `994bfa0e7f338802791380cda65abd9bfa39203bba5b1fe1b17e9f2eb7fdfb8b`

---

## English

**TNF CLI** is a local Windows web app (runs only on `127.0.0.1`) that orchestrates the [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) on your own machine using your claude.ai subscription (no API key). Installing over 0.1.12 keeps your data in `%LOCALAPPDATA%\TNF\Controller`.

### What's new in 0.1.13

A release about **Video Studio** (code-only building videos). Everything from 0.1.12 is included.

- **Genres and Styles tabs:** 30 genres and 30 styles to choose from, shown five per row; each card has a generated illustration (made in code, no downloaded images), a title and a description. The ideas and sources are listed in `docs/codevideo-genres-styles.md`.
- **Delete uploads:** an image or video uploaded by mistake can be deleted (with confirmation); the file and its record are both removed.
- **Settings per floor:** settings now apply to one floor only, not the whole building, and there are new settings to tune video creation.
- **Faster rendering:** frames are rendered in parallel and cached, so a rebuild only draws what changed.

### Upgrade notes
- Close the app completely (tray icon, then Exit) before installing, otherwise the old process keeps serving the old UI and server code. After installing, reopen the app and press Ctrl+F5.
- Estimated costs are estimates, not invoices.

### Requirements
- Windows 10 or 11 (64-bit).
- [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and signed in with your claude.ai account. Do not set `ANTHROPIC_API_KEY`.
- Git, for coding environments.

---

## Tiếng Việt

**TNF CLI** là app web chạy cục bộ trên Windows (chỉ ở `127.0.0.1`), điều phối [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) trên máy bạn bằng gói thuê bao claude.ai (không dùng API Key). Cài đè lên 0.1.12 vẫn giữ dữ liệu trong `%LOCALAPPDATA%\TNF\Controller`.

### Có gì mới trong 0.1.13

Bản tập trung vào **Dựng Video** (dựng video tòa nhà bằng code thuần). Đã gồm mọi thay đổi của 0.1.12.

- **Tab Thể loại và Phong cách:** 30 thể loại và 30 phong cách để chọn, hiển thị năm mục mỗi hàng; mỗi thẻ có hình minh họa tự sinh bằng code (không tải ảnh về), tiêu đề và mô tả. Ý tưởng và nguồn tham khảo ghi trong `docs/codevideo-genres-styles.md`.
- **Xóa tư liệu tải lên:** hình hoặc video tải nhầm có thể xóa (có xác nhận); xóa cả tệp lẫn bản ghi.
- **Cài đặt theo từng tầng:** cài đặt chỉ áp dụng cho một tầng, không áp dụng cả tòa nhà, và có thêm cài đặt để tối ưu khi tạo video.
- **Dựng nhanh hơn:** các khung hình được dựng song song và lưu đệm, dựng lại chỉ vẽ phần thay đổi.

### Lưu ý khi nâng cấp
- Thoát hẳn app (biểu tượng khay, chọn Thoát) trước khi cài, nếu không tiến trình cũ vẫn phục vụ giao diện và mã server cũ. Cài xong mở lại app rồi nhấn Ctrl+F5.
- Chi phí hiển thị chỉ là ước tính, không phải hóa đơn.

### Yêu cầu
- Windows 10 hoặc 11 (64-bit).
- Đã cài và đăng nhập [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) bằng tài khoản claude.ai. Không đặt `ANTHROPIC_API_KEY`.
- Git, cho các môi trường lập trình.
