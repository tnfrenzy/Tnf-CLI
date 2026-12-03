# TNF CLI 0.1.7 (bug-fix build / bản sửa lỗi) — Release notes / Ghi chú phát hành

Installer / Bộ cài: `TNF-CLI-Setup-0.1.7.exe` (25.8 MB, 27,098,504 bytes) — rebuilt with bug fixes / đóng gói lại có sửa lỗi
SHA-256: `f269d738bb3e86db4a9e5ed6c874df9899ea4eaa44de58ad74d9cf14938cdf3c`

---

## English

**TNF CLI** is a local Windows web app (runs only on `127.0.0.1`) that orchestrates the [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) on your own machine using your claude.ai subscription (no API key). It runs coding work in isolated git worktrees, keeps your main repo clean, and shows everything in a 2.5D office.

### Bug-fix build (replaces the first 0.1.7 installer)
- **Repo audit, duplicate files:** identical files are now grouped by the folders they sit in (a dozen fixture copies become one finding), classified (vendor library, test fixture, asset, config, code), shown with the wasted size and the copy to keep, and turned into one queue command per group with merge steps that check every reference first.
- **Repo audit, fewer false alarms:** PascalCase `.tsx` components next to kebab-case modules are no longer flagged as a naming clash; private-key markers count only with a real key body; plain `password = "..."` in tests is ignored; `innerHTML` set to a fixed string is ignored; `.gitignore` is now read (it was reported missing); the scanner no longer reports its own source.
- **Repo audit, new:** an ignore list (an `.audit-ignore` file in the repo, plus an "Ignore from now on" button per finding) and a comparison with the previous scan (new / handled / unchanged).
- **Repo audit, docs mode:** history records (progress logs, plans, specs, results, `docs/superpowers`, `docs/archive`) are no longer checked for stale paths, bare file names are matched against every file in the repo, strings that are not repo paths (`tools/list`, branch names) and git-ignored runtime names are skipped, and `npm run x.` loses its sentence punctuation. On this repo the findings dropped from about 50 to 6.
- **Fix:** the report list could miss the newest report once an ignore list existed.
- **Cleanup:** unused imports removed in 8 files; `.env` and key files added to `.gitignore`.

### What's new in 0.1.7
- **Repo audit (🧹 button):** choose what to audit — bugs, duplicate/junk code, folder restructure, docs (CLAUDE.md, AGENTS.md…), security. A mechanical scan that costs no tokens turns findings into Queue commands that run in their own worktrees. Low-risk items can start automatically; medium and high risk always wait for your approval; the report is saved to `docs/audits/` in the repo. Secret values are never printed or copied into reports, and the restructure command only writes a plan (it never moves files).
- **Side-by-side diff:** a Unified / Split toggle on the Diff tab with syntax highlighting, line numbers, and line comments kept in both modes.
- **Stalled-run detection:** a badge plus Stop/Dismiss buttons on runs that stop making progress, with webhook support.
- **Office:** every running run of an environment now shows its agents (not only the newest run), and there are enough people for up to 10 concurrent runs of the same role.
- **Speed:** cost and thread queries are aggregated in SQL instead of loading every run.

### Requirements
- Windows 10 or 11 (64-bit).
- [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and signed in with your claude.ai account. Do not set `ANTHROPIC_API_KEY`.
- Git, for coding environments.

### Install and upgrade
- Run `TNF-CLI-Setup-0.1.7.exe`. It installs for the current user only (no administrator rights) into `%LOCALAPPDATA%\TNF\Controller`.
- Installing over an older version keeps your data and settings.
- The app listens on `127.0.0.1:4800` and is protected by a local token.

### Notes
- Token counts and costs shown in the app are estimates, not a bill.
- The "apply low-risk items automatically" switch in the Repo audit window starts real Claude runs, which use your subscription quota. Turn it off to approve every command yourself.

---

## Tiếng Việt

**TNF CLI** là ứng dụng web chạy cục bộ trên Windows (chỉ lắng nghe ở `127.0.0.1`), điều phối [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) trên máy của bạn bằng gói thuê bao claude.ai (không dùng API key). Việc lập trình chạy trong git worktree riêng nên repo chính luôn sạch, và mọi thứ hiển thị trong văn phòng 2.5D.

### Bản sửa lỗi (thay bộ cài 0.1.7 đầu tiên)
- **Rà Repo, tệp trùng:** các tệp giống hệt nhau được gom theo thư mục chứa chúng (hàng chục bản fixture thành một mục), phân loại (thư viện vendor, fixture test, tài nguyên, cấu hình, mã), hiện dung lượng thừa và bản nên giữ, và thành một lệnh Hàng đợi cho mỗi nhóm với các bước gộp kiểm tra mọi tham chiếu trước.
- **Rà Repo, bớt báo động giả:** component `.tsx` PascalCase cạnh module kebab-case không còn bị báo trộn kiểu đặt tên; dấu hiệu khóa riêng chỉ tính khi có thân khóa thật; `password = "..."` trong test bị bỏ qua; `innerHTML` gán chuỗi cố định bị bỏ qua; `.gitignore` nay được đọc (trước đây bị báo là thiếu); bộ quét không còn báo chính mã nguồn của nó.
- **Rà Repo, mới:** danh sách bỏ qua (tệp `.audit-ignore` trong repo và nút "Bỏ qua về sau" ở từng phát hiện) và so sánh với lần quét trước (mới / đã xử lý / còn lại).
- **Rà Repo, chế độ Tài liệu:** tài liệu lịch sử (nhật ký tiến độ, kế hoạch, đặc tả, kết quả, `docs/superpowers`, `docs/archive`) không còn bị kiểm đường dẫn cũ, tên tệp không kèm thư mục được đối chiếu với mọi tệp trong repo, chuỗi không phải đường dẫn repo (`tools/list`, tên nhánh) và tên tệp chạy do git bỏ qua được bỏ qua, và `npm run x.` được cắt dấu câu cuối. Trên chính repo này số phát hiện giảm từ khoảng 50 xuống 6.
- **Sửa lỗi:** danh sách báo cáo có thể bỏ sót báo cáo mới nhất khi đã có danh sách bỏ qua.
- **Dọn dẹp:** gỡ import thừa ở 8 tệp; thêm `.env` và tệp khóa vào `.gitignore`.

### Có gì mới trong 0.1.7
- **Rà Repo (nút 🧹):** chọn việc cần rà — sửa lỗi, code trùng/rác, cấu trúc lại thư mục, tài liệu (CLAUDE.md, AGENTS.md…), bảo mật. Bộ quét cơ học không tốn token, biến phát hiện thành lệnh Hàng đợi chạy trong worktree riêng. Mục mức thấp có thể tự chạy; mức vừa và cao luôn chờ bạn duyệt; báo cáo lưu vào `docs/audits/` trong repo. Giá trị bí mật không bao giờ bị in ra hay chép vào báo cáo, và lệnh cấu trúc lại chỉ lập kế hoạch (không di chuyển tệp).
- **Diff song song:** công tắc Gộp / Song song ở tab Diff, có tô màu cú pháp, số dòng, và bình luận theo dòng giữ nguyên ở cả hai chế độ.
- **Phát hiện run kẹt:** huy hiệu và nút Dừng/Bỏ qua cho run không tiến triển, hỗ trợ webhook.
- **Văn phòng:** hiện agent của mọi run đang chạy trong môi trường (không chỉ run mới nhất) và đủ nhân vật cho tối đa 10 run cùng vai chạy đồng thời.
- **Tốc độ:** truy vấn chi phí và chuỗi run được gom bằng SQL thay vì tải mọi run.

### Yêu cầu
- Windows 10 hoặc 11 (64-bit).
- Đã cài [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) và đăng nhập bằng tài khoản claude.ai. Không đặt `ANTHROPIC_API_KEY`.
- Git, cho các môi trường lập trình.

### Cài đặt và nâng cấp
- Chạy `TNF-CLI-Setup-0.1.7.exe`. Bộ cài chỉ cài cho người dùng hiện tại (không cần quyền quản trị) vào `%LOCALAPPDATA%\TNF\Controller`.
- Cài đè lên bản cũ thì giữ nguyên dữ liệu và cài đặt.
- Ứng dụng lắng nghe ở `127.0.0.1:4800` và được bảo vệ bằng token cục bộ.

### Lưu ý
- Số token và chi phí hiển thị trong app là ước tính, không phải hóa đơn.
- Công tắc "Tự áp dụng mức thấp" trong cửa sổ Rà Repo bắt đầu các lượt chạy Claude thật và dùng hạn mức thuê bao. Tắt công tắc nếu bạn muốn tự duyệt từng lệnh.
