# TNF CLI 0.1.11 — Release notes / Ghi chú phát hành

Installer / Bộ cài: `TNF-CLI-Setup-0.1.11.exe` (25.9 MB, 27,133,335 bytes)
SHA-256: `c15fd14c66507e6eec8bf753cda08284e8b304070f4dbdcf58d8e76c6b86cd8c`

---

## English

**TNF CLI** is a local Windows web app (runs only on `127.0.0.1`) that orchestrates the [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) on your own machine using your claude.ai subscription (no API key). Installing over 0.1.10 keeps your data in `%LOCALAPPDATA%\TNF\Controller`.

### What's new in 0.1.11

A maintenance release: less duplicated and dead code, and a new "reuse before you write" rule for agents. No visible feature changes; everything from [0.1.10](RELEASE-NOTES-0.1.10.md) is included.

- **Reuse-first rule for agents:** queue commands, the implementer role and the small-command coordinator are now told to search the repo for an existing function, constant or type and reuse it instead of writing a copy, and to delete code their change leaves unused. The same rule is item 10 of `AGENTS.md`.
- **Dead code removed:** unused exports and constants, an unused critique helper in the skill workshop, a leftover report variable in the 3D presentation, a duplicated phone-info helper, and unused imports.
- **Duplicates merged:** the materials and variants routes share one set of JSON/body helpers (`json-route-util.ts`); the skill input form re-exports the core validation instead of keeping a second copy; the office and gym path finders share one BFS.
- **New `npm run dead:scan`:** lists exports nobody imports and duplicated blocks of 12+ lines (report only, downloads nothing).

### Upgrade notes
- Close the app completely (tray icon, then Exit) before installing, otherwise the old process keeps serving the old UI and server code. After installing, reopen the app and press Ctrl+F5.
- Estimated costs are estimates, not invoices.

### Requirements
- Windows 10 or 11 (64-bit).
- [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and signed in with your claude.ai account. Do not set `ANTHROPIC_API_KEY`.
- Git, for coding environments.

---

## Tiếng Việt

**TNF CLI** là app web chạy cục bộ trên Windows (chỉ ở `127.0.0.1`), điều phối [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) trên máy bạn bằng gói thuê bao claude.ai (không dùng API Key). Cài đè lên 0.1.10 vẫn giữ dữ liệu trong `%LOCALAPPDATA%\TNF\Controller`.

### Có gì mới trong 0.1.11

Bản bảo trì: bớt mã trùng và mã chết, thêm quy tắc "tái sử dụng trước khi viết thêm" cho agent. Không đổi tính năng nhìn thấy được; đã gồm mọi thay đổi của [0.1.10](RELEASE-NOTES-0.1.10.md).

- **Quy tắc tái sử dụng cho agent:** lệnh hàng đợi, vai implementer và coordinator của lệnh nhỏ được dặn tìm trong repo hàm, hằng số, kiểu đã có để dùng lại thay vì viết bản sao, và xóa mã mà thay đổi của mình làm hết người dùng. Quy tắc này cũng là mục 10 của `AGENTS.md`.
- **Xóa mã chết:** export và hằng số không ai dùng, hàm chấm phản biện thừa trong xưởng skill, biến báo cáo thừa trong bản trình bày 3D, hàm thông tin điện thoại bị lặp, và các import thừa.
- **Gộp mã trùng:** route materials và variants dùng chung một bộ hàm JSON/đọc body (`json-route-util.ts`); form nhập của skill re-export phần kiểm tra ở lõi thay vì giữ bản thứ hai; bộ tìm đường của văn phòng và phòng gym dùng chung một BFS.
- **Lệnh mới `npm run dead:scan`:** liệt kê export không ai import và khối trùng từ 12 dòng (chỉ báo cáo, không tải gì về).

### Lưu ý khi nâng cấp
- Thoát hẳn app (biểu tượng khay, chọn Thoát) trước khi cài, nếu không tiến trình cũ vẫn phục vụ giao diện và mã server cũ. Cài xong mở lại app rồi nhấn Ctrl+F5.
- Chi phí hiển thị chỉ là ước tính, không phải hóa đơn.

### Yêu cầu
- Windows 10 hoặc 11 (64-bit).
- Đã cài và đăng nhập [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) bằng tài khoản claude.ai. Không đặt `ANTHROPIC_API_KEY`.
- Git, cho các môi trường lập trình.
