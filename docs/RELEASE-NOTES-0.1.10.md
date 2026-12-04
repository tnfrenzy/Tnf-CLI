# TNF CLI 0.1.10 — Release notes / Ghi chú phát hành

Installer / Bộ cài: `TNF-CLI-Setup-0.1.10.exe` (25.9 MB, 27,132,756 bytes)
SHA-256: `7ee35802be858da29a6cbfef5690320fd103a640c2f76e9e2f49e4a42261c7a5`

---

## English

**TNF CLI** is a local Windows web app (runs only on `127.0.0.1`) that orchestrates the [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) on your own machine using your claude.ai subscription (no API key). Installing over 0.1.9 keeps your data in `%LOCALAPPDATA%\TNF\Controller`.

### What's new in 0.1.10

This is a security update. It has no new features; everything from [0.1.9](RELEASE-NOTES-0.1.9.md) is included.

- **`ws` 8.22.0 → 8.23.1** (GHSA, high): fixes memory exhaustion (denial of service) through unbounded automatic pong replies on the WebSocket server.
- **`dompurify` 3.4.17 → 3.5.1** (high and medium): fixes two `SAFE_FOR_TEMPLATES` bypasses where template expressions could reassemble when sanitized output is parsed again (nested `<form>` and orphaned end tags). Used by the Markdown view.
- `npm audit` reports 0 vulnerabilities; the three open Dependabot alerts are resolved.

### Upgrade notes
- Close the app completely (tray icon, then Exit) before installing, otherwise the old process keeps serving the old UI and server code. After installing, reopen the app and press Ctrl+F5.
- Estimated costs are estimates, not invoices.

### Requirements
- Windows 10 or 11 (64-bit).
- [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and signed in with your claude.ai account. Do not set `ANTHROPIC_API_KEY`.
- Git, for coding environments.

---

## Tiếng Việt

**TNF CLI** là app web chạy cục bộ trên Windows (chỉ ở `127.0.0.1`), điều phối [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) trên máy bạn bằng gói thuê bao claude.ai (không dùng API Key). Cài đè lên 0.1.9 vẫn giữ dữ liệu trong `%LOCALAPPDATA%\TNF\Controller`.

### Có gì mới trong 0.1.10

Đây là bản cập nhật bảo mật, không có tính năng mới; đã gồm mọi thay đổi của [0.1.9](RELEASE-NOTES-0.1.9.md).

- **`ws` 8.22.0 → 8.23.1** (mức cao): vá lỗi cạn bộ nhớ (tấn công từ chối dịch vụ) do server WebSocket trả pong tự động không giới hạn.
- **`dompurify` 3.4.17 → 3.5.1** (mức cao và trung bình): vá hai cách vượt `SAFE_FOR_TEMPLATES`, khiến biểu thức mẫu tái lắp ráp khi chuỗi đã làm sạch được phân tích lại (thẻ `<form>` lồng nhau và thẻ đóng mồ côi). Dùng trong khung hiển thị Markdown.
- `npm audit` báo 0 lỗ hổng; ba cảnh báo Dependabot đang mở đã được xử lý.

### Lưu ý khi nâng cấp
- Thoát hẳn app (biểu tượng khay, chọn Thoát) trước khi cài, nếu không tiến trình cũ vẫn phục vụ giao diện và mã server cũ. Cài xong mở lại app rồi nhấn Ctrl+F5.
- Chi phí hiển thị chỉ là ước tính, không phải hóa đơn.

### Yêu cầu
- Windows 10 hoặc 11 (64-bit).
- Đã cài và đăng nhập [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) bằng tài khoản claude.ai. Không đặt `ANTHROPIC_API_KEY`.
- Git, cho các môi trường lập trình.
