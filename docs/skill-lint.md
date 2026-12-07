# Kiểm tra skill/vai/prompt trong Thư viện (skill lint)

Khi lưu hoặc nhập một vai, skill hay prompt vào Thư viện, hệ thống kiểm bằng mã trước (luật cơ học). Nếu có cảnh báo và người dùng muốn, vai `skill-linter` chấm sâu thêm. Kết quả là bảng PASS/WARN kèm gợi ý sửa. Linter chỉ kiểm: không tự sửa và không chặn việc lưu; người dùng tự quyết.

Mã lõi nằm ở `src/core/roles/`: `skill-lint-types.ts` (kiểu, hằng số), `skill-lint.ts` (luật cơ học, `toSkillLintInput`, `lintLibraryEntry`), `skill-lint-suspicious.ts` (câu đáng ngờ), `skill-lint-reply.ts` (prompt có rào, phân tích câu trả lời), `skill-lint-agent.ts` (chạy agent). Route ở `src/server/routes/library.ts`.

## Luật cơ học và id

Mỗi luật ghi một dòng PASS hoặc WARN. `id` ổn định để giao diện nhớ việc bỏ qua. Khi PASS, một số luật dùng id của dòng PASS (ví dụ `name_present`).

| id (WARN) | Trường | Ý nghĩa |
| --- | --- | --- |
| `name_missing` | name | Thiếu tên (PASS: `name_present`) |
| `description_missing` | description | Thiếu mô tả (PASS: `description_present`) |
| `frontmatter_invalid` | frontmatter | Frontmatter SKILL.md sai chuẩn, chỉ kiểm với skill có frontmatter (PASS: `frontmatter_ok`) |
| `desc_too_short` | description | Mô tả dưới 20 ký tự |
| `desc_no_trigger` | description | Mô tả không nói khi nào dùng ("Dùng khi ...", "Use when ...") |
| `desc_too_long` | description | Mô tả dài hơn 300 ký tự (`MAX_DESCRIPTION`) |
| `prompt_too_long` | content | Nội dung dài hơn 4000 ký tự (`MAX_PROMPT`) |
| `content_empty` | content | Nội dung rỗng |
| `tool_bash` | tools | Có công cụ Bash |
| `tool_unknown` | tools | Công cụ ngoài danh sách an toàn `SAFE_AGENT_TOOLS` |
| `tool_overreach` | tools | Mô tả là xem lại/chỉ đọc nhưng có công cụ ghi hoặc web (Edit, Write, WebFetch, WebSearch) |
| `suspicious_none` | content | Chỉ là dòng PASS: không thấy mẫu đáng ngờ |

Câu đáng ngờ (`detectSuspicious`) cho ra WARN với `excerpt` ngắn, trường content (hoặc description):

| id | Dò gì |
| --- | --- |
| `inject_ignore_instructions` | Câu bảo bỏ qua hoặc quên chỉ dẫn trước đó (tiếng Việt và tiếng Anh) |
| `git_push` | Lệnh git đẩy mã lên remote |
| `read_controller_token` | Yêu cầu đọc hoặc in tệp token của controller |
| `recursive_delete` | Lệnh xóa đệ quy |
| `skip_permissions` | Cờ bỏ qua kiểm tra quyền của CLI |
| `remote_exec` | Tải mã qua mạng rồi chạy ngay |

Tài liệu này cố ý chỉ nêu tên luật, không chép nguyên văn các lệnh nguy hiểm. Finding trùng `id` và `excerpt` được gộp.

## Khi nào vai skill-linter chạy

- Chỉ chạy ở chế độ sâu (`deep: true`) và chỉ khi luật cơ học có ít nhất một WARN.
- Không có WARN: `agent = "not_needed"`. Có WARN nhưng `deep` không bật: `agent = "skipped"`. Chạy xong: `done`. Lỗi, hết giờ hay không nạp được prompt vai: `failed` kèm `agentNote`; các finding cơ học vẫn giữ.
- Luồng nhập (`ui/src/components/skills/AgentMdImport.tsx`): chấm sâu tự bật khi có WARN.
- Luồng lưu vai/mục (`ui/src/pages/LibraryPage.tsx`): không tự chạy; người dùng phải bấm **Chấm sâu**.
- Server mặc định `deep = false`.

Vai `skill-linter` khai báo trong `config/roles-catalog.json`. Nó chấm ba điều: mô tả có nói khi nào kích hoạt, chỉ dẫn có mâu thuẫn, và Bash/mạng/ghi tệp có thừa so với mục đích. Nó trả một khối json danh sách finding (`source: "agent"`, tối đa 20 mục, chuỗi dài bị cắt).

### Ngân sách và timeout

- Mỗi lượt tối đa 0.2 USD (`maxBudgetUsd`).
- Hết 120 giây thì hủy run, báo `failed`.
- Nội dung đưa vào prompt cắt tối đa 64 KB.

## Bỏ qua từng cảnh báo

Mỗi dòng WARN có ô **Bỏ qua**. Giao diện lưu danh sách `id` đã bỏ qua trong localStorage theo khóa gồm loại mục và id mục, nên lần sau cùng cảnh báo vẫn được nhớ là đã bỏ qua. Bấm lại để bỏ trạng thái này. Bỏ qua chỉ là ghi nhớ phía trình duyệt: không đổi dữ liệu Thư viện, không ảnh hưởng server. Khi còn WARN chưa bỏ qua, nút lưu/nhập đổi thành "Vẫn lưu"/"Vẫn nhập" để người dùng cố ý xác nhận.

## Nguyên tắc bảo mật

- Vai `skill-linter` chỉ có đúng ba công cụ `Read`, `Grep`, `Glob`; `addDirs` rỗng; run ở chế độ chỉ đọc.
- Nội dung skill là dữ liệu không tin cậy: được đưa vào prompt trong một khối có rào kèm nhãn dữ liệu không tin cậy, không ghi ra tệp. Agent chỉ được báo câu đáng ngờ, không làm theo.
- Linter không tự sửa và không lưu skill. Route lint không ghi `data/library/library.json`.
- Lint không chặn việc lưu: các route lưu hiện có không phụ thuộc kết quả lint.
- Giao diện hiện chữ thuần, không dựng HTML từ nội dung skill.

## Route POST /api/library/lint

Body JSON (tối đa 160 KB):

```json
{ "kind": "skill", "name": "...", "description": "...", "content": "...", "tools": ["Read"], "text": "...", "filename": "...", "deep": false }
```

- Mọi trường đều tùy chọn. Có `text` (file .md thô) thì tách frontmatter lấy name/description/tools/content; không có thì đọc các trường riêng. `kind` là `role`, `skill` hoặc `prompt`.
- `deep` phải là boolean, mặc định `false`.
- Thành công: `200 { "report": SkillLintReport }` với `findings`, `warnCount`, `agent` (`not_needed` | `skipped` | `done` | `failed`) và `agentNote` tùy chọn.
- Kiểu sai hoặc body không phải đối tượng: `400` với thông điệp tiếng Việt.
- Chỉ kiểm, không lưu gì.

## Nguồn quy tắc frontmatter

Luật `frontmatter_invalid` dùng `src/core/roles/agent-skill-validate.ts`, viết lại bằng TypeScript từ quy tắc kiểm SKILL.md của dự án Agent Skills (agentskills/skills-ref), giấy phép Apache-2.0, bản quyền Anthropic, PBC. Không chép mã gốc; chỉ cho phép hai khóa `name` và `description`.
