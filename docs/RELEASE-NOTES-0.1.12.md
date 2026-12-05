# TNF CLI 0.1.12 — Release notes / Ghi chú phát hành

Installer / Bộ cài: `TNF-CLI-Setup-0.1.12.exe` (25.9 MB, 27,158,798 bytes)
SHA-256: `84d967e46d971e983b0d2f012b0c380abc50be685c8cd3a9c5ebbf13570c63a5`

---

## English

**TNF CLI** is a local Windows web app (runs only on `127.0.0.1`) that orchestrates the [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) on your own machine using your claude.ai subscription (no API key). Installing over 0.1.11 keeps your data in `%LOCALAPPDATA%\TNF\Controller`.

### What's new in 0.1.12

Queue ideas now tidy up after themselves, research commands stop failing for the wrong reasons, and four ideas built by the queue itself are merged in. Everything from 0.1.11 is included.

- **Idea finish (queue):** when the run-all of an idea ends cleanly, the small branches that were folded into its last branch are deleted (`queue.pruneIdeaBranches`), and the last branch is merged into the base branch (`queue.autoMergeIdea`), so the next idea starts from a base that already has it. Both are skipped, with a reason in the log, when the idea is not cleanly finished.
- **Research commands are read-only:** they see the worktrees of the commands they depend on, are told they cannot run commands or tests, and are no longer asked to run `verify`, which removes false "NOT PASSED" verdicts.
- **Stale-branch badge:** committed queue commands show whether their branch is fresh, behind the base branch, or would conflict, with an "update branch from main" action (needs Git 2.38+ for the conflict check).
- **Secret redaction:** secrets (API keys, tokens, `.env` values) are masked in run events, notes, reports, agent replies and `stream.jsonl`, with a short notice and a `redactions.json` count (never the secret itself). Streamed text is held back briefly so a secret split across two chunks is still masked.
- **Faster live updates:** a lighter polling fallback for the WebSocket feed.
- **Code video:** genre and style tabs in the catalog, create dialog and room.
- **Office:** run feed hook for the isometric office.

### Upgrade notes
- Close the app completely (tray icon, then Exit) before installing, otherwise the old process keeps serving the old UI and server code. After installing, reopen the app and press Ctrl+F5.
- Estimated costs are estimates, not invoices.

### Requirements
- Windows 10 or 11 (64-bit).
- [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and signed in with your claude.ai account. Do not set `ANTHROPIC_API_KEY`.
- Git, for coding environments.

---

## Tiếng Việt

**TNF CLI** là app web chạy cục bộ trên Windows (chỉ ở `127.0.0.1`), điều phối [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) trên máy bạn bằng gói thuê bao claude.ai (không dùng API Key). Cài đè lên 0.1.11 vẫn giữ dữ liệu trong `%LOCALAPPDATA%\TNF\Controller`.

### Có gì mới trong 0.1.12

Ý tưởng trong hàng đợi tự dọn khi xong, lệnh nghiên cứu không còn bị báo lỗi oan, và bốn ý tưởng do chính hàng đợi làm đã được gộp vào. Đã gồm mọi thay đổi của 0.1.11.

- **Kết thúc ý tưởng (hàng đợi):** khi chạy hết một ý tưởng thành công, các nhánh nhỏ đã được gộp vào nhánh cuối bị xóa (`queue.pruneIdeaBranches`), và nhánh cuối được gộp vào nhánh gốc (`queue.autoMergeIdea`), để ý tưởng kế tiếp bắt đầu từ nhánh gốc đã có ý tưởng này. Cả hai bị bỏ qua (có ghi lý do vào log) nếu ý tưởng chưa xong sạch.
- **Lệnh nghiên cứu chỉ đọc:** thấy được worktree của các lệnh mà nó phụ thuộc, được dặn là không chạy lệnh hay test, và không còn bị yêu cầu chạy `verify`, nên hết kết luận "CHƯA ĐẠT" oan.
- **Nhãn nhánh lỗi thời:** lệnh đã commit hiện nhánh còn mới, đi sau nhánh gốc hay sẽ xung đột, kèm nút "cập nhật nhánh từ main" (kiểm xung đột cần Git 2.38 trở lên).
- **Che bí mật:** khóa API, token, giá trị `.env` được che trong sự kiện, ghi chú, báo cáo, câu trả lời của agent và `stream.jsonl`, kèm thông báo ngắn và tệp `redactions.json` chỉ ghi số lượng (không ghi bí mật). Văn bản phát trực tiếp được giữ lại một lúc ngắn để bí mật bị cắt đôi giữa hai đoạn vẫn bị che.
- **Cập nhật trực tiếp nhẹ hơn:** cơ chế poll dự phòng cho kênh WebSocket.
- **Video mã:** thêm tab thể loại và phong cách ở danh mục, hộp tạo và phòng.
- **Văn phòng:** hook luồng chạy cho văn phòng isometric.

### Lưu ý khi nâng cấp
- Thoát hẳn app (biểu tượng khay, chọn Thoát) trước khi cài, nếu không tiến trình cũ vẫn phục vụ giao diện và mã server cũ. Cài xong mở lại app rồi nhấn Ctrl+F5.
- Chi phí hiển thị chỉ là ước tính, không phải hóa đơn.

### Yêu cầu
- Windows 10 hoặc 11 (64-bit).
- Đã cài và đăng nhập [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) bằng tài khoản claude.ai. Không đặt `ANTHROPIC_API_KEY`.
- Git, cho các môi trường lập trình.
