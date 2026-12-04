# TNF CLI 0.1.9 — Release notes / Ghi chú phát hành

Installer / Bộ cài: `TNF-CLI-Setup-0.1.9.exe` (25.9 MB, 27,131,365 bytes)
SHA-256: `6b14b3419d878c3cf35190ae52559a3de8dff6175c5209a2281be69f489ec7ed`

---

## English

**TNF CLI** is a local Windows web app (runs only on `127.0.0.1`) that orchestrates the [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) on your own machine using your claude.ai subscription (no API key). Installing over 0.1.8 keeps your data in `%LOCALAPPDATA%\TNF\Controller`.

### What's new in 0.1.9

- **Shorter queue prompts:** the idea's shared frame (goal, architecture, constraints, interfaces) and the controller conventions are now written once to files under `queue-docs/<environment>/` in the data folder. A queue run's prompt holds only the command body, its own contract and two paths to read, so each run is easier to inspect. Set `queue.docsAsFiles` to `false` to paste them into the prompt again.
- **Research commands that end "NOT MET" get fix rounds:** a research report whose last line is `TRẠNG THÁI: CHƯA ĐẠT` now starts up to 2 read-only fix rounds before the command is marked failed.
- **Research commands see unmerged code:** a research command can now read the worktrees of its dependencies that are committed but not merged yet. Before, it only read the main repo and reported "the code does not exist" (this blocked the integrate and final-review commands behind it).
- **Small commands get a small team:** size-1 queue commands run the main agent plus only the `qa` (verify) and `debug` (fix a QA failure) subagents; no analyst, planner or critic. Setting: `queue.smallQaDebug` (on by default; `false` = one agent).
- **Office fixes:** the coordinator now sits at a desk again after runs merge or split (its id used to flip and its seat was lost); the zoom-reset button and the idle/working/done legend are gone; the 2.5D office now fills the stage down to the bottom edge; the status chip is also shown in full-scene mode.
- **Library skill-linter:** skills and roles are checked by code before saving (front matter, length, extra tool rights, suspicious sentences); an optional read-only deep check by the `skill-linter` role; results appear as a PASS/WARN table with fix hints, and you decide whether to save.
- **Repo audit documents** from the latest audit run were merged.

### Upgrade notes
- Close the app completely (tray icon, then Exit) before installing, otherwise the old process keeps serving the old UI and server code. After installing, reopen the app and press Ctrl+F5.
- Estimated costs are estimates, not invoices.

### Requirements
- Windows 10 or 11 (64-bit).
- [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and signed in with your claude.ai account. Do not set `ANTHROPIC_API_KEY`.
- Git, for coding environments.

---

## Tiếng Việt

**TNF CLI** là app web chạy cục bộ trên Windows (chỉ ở `127.0.0.1`), điều phối [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) trên máy bạn bằng gói thuê bao claude.ai (không dùng API Key). Cài đè lên 0.1.8 vẫn giữ dữ liệu trong `%LOCALAPPDATA%\TNF\Controller`.

### Có gì mới trong 0.1.9

- **Prompt hàng đợi ngắn hơn:** khung chung của ý tưởng (mục tiêu, kiến trúc, ràng buộc, giao diện) và quy ước chung của controller được ghi một lần ra tệp trong `queue-docs/<môi trường>/` ở thư mục dữ liệu. Prompt của lệnh run chỉ còn thân lệnh, hợp đồng riêng và hai đường dẫn cần đọc, nên dễ kiểm tra hơn. Đặt `queue.docsAsFiles` là `false` để dán lại vào prompt như cũ.
- **Lệnh nghiên cứu "CHƯA ĐẠT" được sửa lại:** báo cáo nghiên cứu có dòng cuối `TRẠNG THÁI: CHƯA ĐẠT` giờ được chạy tối đa 2 vòng sửa chỉ đọc trước khi lệnh bị đánh "lỗi".
- **Lệnh nghiên cứu thấy được mã chưa gộp:** lệnh nghiên cứu đọc được worktree của các lệnh phụ thuộc đã commit nhưng chưa gộp. Trước đây chỉ đọc repo chính nên báo "mã chưa tồn tại" (làm lệnh tích hợp và rà soát cuối phía sau bị chặn).
- **Lệnh cỡ nhỏ có đội nhỏ:** lệnh size 1 chạy agent chính cùng hai vai phụ `qa` (kiểm thử) và `debug` (gỡ lỗi khi QA báo lỗi); không có phân tích, kế hoạch, phản biện. Cài đặt: `queue.smallQaDebug` (mặc định bật; `false` = một agent).
- **Sửa văn phòng:** agent điều phối ngồi lại đúng bàn sau khi các run gộp hoặc tách (trước đây mã định danh bị đổi nên mất chỗ ngồi); bỏ nút đặt lại zoom và dòng chú thích rảnh/đang làm/xong; văn phòng 2.5D kéo xuống tới sát đáy khung; chip trạng thái cũng hiện ở chế độ toàn cảnh.
- **Kiểm tra skill trong Thư viện (skill-linter):** skill và vai được kiểm bằng mã trước khi lưu (frontmatter, độ dài, quyền công cụ thừa, câu đáng ngờ); tùy chọn chấm sâu bằng vai `skill-linter` chỉ đọc; kết quả là bảng PASS/WARN kèm gợi ý sửa, bạn tự quyết có lưu hay không.
- **Gộp tài liệu rà soát repo** của lần rà gần nhất.

### Lưu ý khi nâng cấp
- Thoát hẳn app (biểu tượng khay, chọn Thoát) trước khi cài, nếu không tiến trình cũ vẫn phục vụ giao diện và mã server cũ. Cài xong mở lại app rồi nhấn Ctrl+F5.
- Chi phí hiển thị chỉ là ước tính, không phải hóa đơn.

### Yêu cầu
- Windows 10 hoặc 11 (64-bit).
- Đã cài và đăng nhập [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) bằng tài khoản claude.ai. Không đặt `ANTHROPIC_API_KEY`.
- Git, cho các môi trường lập trình.
