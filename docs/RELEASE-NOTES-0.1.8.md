# TNF CLI 0.1.8 — Release notes / Ghi chú phát hành

Installer / Bộ cài: `TNF-CLI-Setup-0.1.8.exe` (25.9 MB, 27,119,297 bytes)
SHA-256: `a7a2f1444c01407ce7b4214128ed8abffee298f2defc6ddd6c45972816b39aa6`

---

## English

**TNF CLI** is a local Windows web app (runs only on `127.0.0.1`) that orchestrates the [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) on your own machine using your claude.ai subscription (no API key). Installing over 0.1.7 keeps your data in `%LOCALAPPDATA%\TNF\Controller`.

### What's new in 0.1.8

- **New look:** card-style sidebar that collapses to an icon rail (the command box floats at the bottom of the scene), a full-scene mode (⛶ button, Esc to exit), and a status chip showing **running commands, working agents and each role by name**. Primary buttons meet the contrast standard, no text is smaller than 12 px, and keyboard focus rings were added.
- **Idea splitter:** no more rejections for research commands without files; a **"Approve all and run" tick** after splitting; the critic step now runs **inside one run** (coordinator, read-only critic, coordinator) instead of 3 runs; ideas of 600+ characters skip the interview step.
- **Scout (Proposals):** runs as **one read-only agent** (no worktree, no five role subagents); new groups *Testing and reliability* and *Performance and latency*; **each selected group gives exactly 5 proposals** (2 groups = 10).
- **Repo audit:** after the scan, a **critic agent** re-checks every finding against the real repo and drops false alarms (with reasons); dismissed items are remembered and **not shown again in later scans**.
- **Token-saving queue:** small commands and the auto "integrate" and "final review" commands run as one agent; the final review is skipped when integrate ran clean; a clean review is no longer marked as failed.
- **Speed:** the login check is cached for 60 seconds (starting a run is 0.5-2 s faster); neighbouring stream text chunks are merged for 150 ms and written to SQLite in one batch (far fewer writes and WebSocket messages).
- **On-demand Library skills (optional):** enable in Settings; Library skills are written as a temporary skill folder per run, agents get only the name and description and read the body when needed (fewer tokens, no 64 KB cap). If the CLI does not support it, the app falls back to pasting the full text. See `docs/library-skills.md`.
- **Office:** enough desks for 4 parallel commands (Analysis 8, Critic 4, Implementer 4, QA 4); when a role is called again (second plan) the right person sits at their desk again; the chip count matches the people in the office; the role chips in the sidebar are gone.
- **Less AI in the repo audit:** the plain fixes (remove unused imports, add `.gitignore` lines, save the report) are made by code on a separate branch with no agent; a rule filter drops the familiar false alarms (vendor libraries, fixtures, script-generated copies) before the critic agent reads anything.
- **Less AI in the queue:** a command that names its files needs no agent to guess its scope; a mechanical lint of the idea split (file conflicts, contracts, dependencies, verify, size); the QA agent no longer runs the whole suite for test-only or doc-only changes; the optional `queue.integratePreflight` setting (off by default) runs typecheck, test and build by code before the integrate command.
- **Parallel command count:** floors and the sidebar now show the true number of commands running at once (it used to show 1).

### Upgrade notes
- Close the app completely (tray icon, then Exit) before installing, otherwise the old process keeps serving the old UI and server code. After installing, reopen the app and press Ctrl+F5.
- New queue settings (on by default, in `controller.json` under `queue`): `splitter.singleRun`, `splitter.lint`, `smallSingleAgent`, `skipCleanReview` (and the off-by-default `integratePreflight`). Set any to `false` to return to the old behaviour.
- Estimated costs are estimates, not invoices.

### Requirements
- Windows 10 or 11 (64-bit).
- [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and signed in with your claude.ai account. Do not set `ANTHROPIC_API_KEY`.
- Git, for coding environments.

---

## Tiếng Việt

**TNF CLI** là app web chạy cục bộ trên Windows (chỉ ở `127.0.0.1`), điều phối [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) trên máy bạn bằng gói thuê bao claude.ai (không dùng API Key). Cài đè lên 0.1.7 vẫn giữ dữ liệu trong `%LOCALAPPDATA%\TNF\Controller`.

### Có gì mới trong 0.1.8

- **Giao diện mới:** thanh bên dạng thẻ, thu gọn được thành cột icon (ô ra lệnh nổi ở đáy cảnh), chế độ toàn cảnh (nút ⛶, Esc để thoát), chip trạng thái ở góc cảnh cho biết **số lệnh đang chạy, số agent đang làm việc và tên từng vai**. Nút chính đạt độ tương phản chuẩn, chữ không nhỏ hơn 12 px, vòng focus cho bàn phím.
- **Chia ý tưởng:** hết lỗi bị từ chối vì lệnh nghiên cứu không có tệp; tick **"Tự duyệt tất cả và chạy lệnh"** sau khi chia; bước phản biện chạy **trong cùng một run** (điều phối, phản biện chỉ đọc, điều phối) thay vì 3 run; ý tưởng dài từ 600 ký tự bỏ qua bước phỏng vấn.
- **Đề xuất:** chạy như **một agent chỉ đọc** (không tạo worktree, không gọi 5 vai); thêm nhóm *Kiểm thử và độ tin cậy* và *Hiệu năng và độ trễ*; **mỗi nhóm đã chọn cho đúng 5 đề xuất** (chọn 2 nhóm = 10).
- **Rà Repo:** sau khi quét, **agent phản biện** kiểm lại từng phát hiện với repo thật và loại báo động giả (kèm lý do); các mục đã loại được nhớ và **không hiện lại ở lần quét sau**.
- **Hàng đợi tiết kiệm token:** lệnh cỡ nhỏ, lệnh "tích hợp" và "rà soát cuối" chạy bằng một agent; bỏ qua "rà soát cuối" khi bước tích hợp chạy sạch; lệnh rà soát sạch không còn bị đánh "lỗi".
- **Tốc độ:** nhớ kết quả kiểm tra đăng nhập 60 giây (bấm chạy nhanh hơn 0,5-2 giây mỗi lần); gộp các đoạn chữ stream liền nhau trong 150 ms rồi ghi một lô vào SQLite (ít ghi và ít tin WebSocket hơn nhiều).
- **Skill Thư viện theo nhu cầu (tùy chọn):** bật trong Cài đặt, skill trong Thư viện được ghi thành thư mục skill tạm cho từng run; agent chỉ nhận tên và mô tả, đọc thân skill khi cần (giảm token, gỡ trần 64 KB). CLI không hỗ trợ thì tự quay về dán toàn văn. Xem `docs/library-skills.md`.
- **Văn phòng:** đủ bàn cho 4 lệnh chạy song song (Phân tích 8, Phản biện 4, Thực thi 4, QA 4); khi một vai được gọi lại (kế hoạch lần 2) đúng người của vai đó ngồi lại bàn; chip đếm khớp số người trong văn phòng; bỏ nhãn vai ở thanh bên.
- **Rà Repo bớt AI:** phần sửa cơ học (gỡ import thừa, bổ sung `.gitignore`, lưu báo cáo) làm bằng mã trên một nhánh riêng, không dùng agent; bộ lọc quy tắc loại sẵn các báo động giả quen thuộc (thư viện vendor, fixtures, bản sao do script sinh ra) trước khi agent phản biện đọc.
- **Hàng đợi bớt AI:** lệnh nêu sẵn đường dẫn thì không cần agent đoán phạm vi; kiểm tra cơ học bản chia ý tưởng (xung đột tệp, hợp đồng, phụ thuộc, verify, độ lớn); agent QA không chạy cả bộ test cho thay đổi chỉ có test hoặc tài liệu; tùy chọn `queue.integratePreflight` (mặc định tắt) chạy typecheck, test, build bằng mã trước lệnh tích hợp.
- **Đếm lệnh song song:** tầng và thanh bên hiện đúng số lệnh đang chạy cùng lúc (trước đó chỉ báo 1).

### Lưu ý khi nâng cấp
- Thoát hẳn app (biểu tượng khay, chọn Thoát) trước khi cài, nếu không tiến trình cũ vẫn phục vụ giao diện và mã server cũ. Cài xong mở lại app rồi nhấn Ctrl+F5.
- Cài đặt hàng đợi mới (mặc định bật, trong `controller.json` mục `queue`): `splitter.singleRun`, `splitter.lint`, `smallSingleAgent`, `skipCleanReview` (và `integratePreflight`, mặc định tắt). Đặt `false` để quay lại hành vi cũ.
- Chi phí hiển thị chỉ là ước tính, không phải hóa đơn.

### Yêu cầu
- Windows 10 hoặc 11 (64-bit).
- Đã cài và đăng nhập [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) bằng tài khoản claude.ai. Không đặt `ANTHROPIC_API_KEY`.
- Git, cho các môi trường lập trình.
