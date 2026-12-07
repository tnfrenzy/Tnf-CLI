# Khảo sát: nạp skill thư viện theo yêu cầu qua cờ thêm thư mục của Claude Code

Ngày khảo sát: 2026-12-02. Chỉ đọc tài liệu chính thức và mirror changelog; chưa chạy thật Claude CLI.

## MIN_SKILL_DIR_VERSION

2.1.32

Mức tin cậy: trung bình. Dòng changelog v2.1.32 ("skills trong .claude/skills/ của thư mục thêm bằng cờ thêm thư mục được nạp tự động") chỉ xác minh được qua mirror trang release và issue tài liệu #23404, không đọc được trực tiếp từ CHANGELOG.md chính thức (tệp quá lớn, bị cắt khi tải). Trang https://code.claude.com/docs/en/skills xác nhận hành vi nhưng không nêu phiên bản gốc. Báo cáo lỗi v2.1.89 (skill từ thư mục thêm không nạp) đã đóng ngày 2026-05-17 nhưng không rõ bản sửa, nên cần bản đủ mới và vẫn phải kiểm runtime.

## Add-dir flag

(1) Mỗi thư mục truyền bằng cờ `--add-dir` nạp skill trong `.claude/skills/` của nó (cùng `.claude/commands/` và `.claude/agents/`) cho phiên đó. Cài đặt `permissions.additionalDirectories` chỉ cấp quyền tệp, không nạp skill. Phiên bản: 2.1.32 (mirror changelog, tin cậy trung bình); v2.1.309+ cho tiền tố khi trùng tên.

(4) Subagent khai báo qua `--agents` có công cụ Skill theo mặc định (khi bỏ trường tools thì kế thừa mọi công cụ; Skill không nằm trong danh sách bị loại). Muốn chặn thì bỏ Skill khỏi tools hoặc thêm vào disallowedTools. Trường `skills` chỉ preload nội dung đầy đủ lúc khởi động, không quyết định subagent được truy cập skill nào. `--agents` nhận JSON; truyền đường dẫn tệp trong chế độ không tương tác cần v2.1.281+.

(5) Ban đầu chỉ mô tả (name/description, cắt ở 1.536 ký tự) vào ngữ cảnh; thân SKILL.md chỉ nạp khi skill được gọi (trừ skill có disable-model-invocation, bị ẩn khỏi danh sách).

Chỗ gắn trong mã (đã đọc lại số dòng):
- `src/core/run/run-launch.ts` dòng 235-236: nhánh chỉ đọc (readOnly) truyền `--setting-sources project` và `--add-dir` cho từng addDirs; nhánh coding có `addDirs: []` và chỉ dùng `tools.mcpExtraArgs` cùng `kd.extraArgs`.
- `run-launch.ts` dòng 268-270: validateSkills rồi stripUxSkill (ui-ux-pro-max đi bằng khối prompt, không thành quyền Skill). Dòng 511: `buildResearchAllowedTools(allowedTools, skills)` chỉ cho nhánh nghiên cứu; nhánh chỉ đọc (507-509) dùng allowedTools của readOnly, không thêm Skill.
- `src/core/run/claude-runner.ts` dòng 88-95: thứ tự cờ allowedTools, disallowedTools, `--agents`, system prompt, settings, resume, rồi extraArgs cuối cùng.
- `src/core/run/permissions.ts` dòng 25 (SKILL_NAME_RE), 28-36 (skillRules), 39-43 (buildResearchAllowedTools); quy tắc Skill của coding nằm quanh dòng 159 (không thuộc phần đã đọc lại ở đây).
- `src/core/app/config.ts` dòng 633: config coding có `extraArgs: ["--setting-sources", "project"]`.
- `src/core/mcp/mcp-cli.ts` dòng 69: `grantsAddDirs` đẩy `--add-dir` cho các thư mục được cấp.

## Skill permission rule

Cú pháp (từ trang permissions/skills): `Skill(<slug>)` khớp chính xác tên skill; `Skill(<slug> *)` khớp tiền tố kèm đối số bất kỳ. Quy tắc cho phép không giới hạn Claude chỉ trong các skill đó.

Trùng tên: skill từ thư mục thêm có tên thư mục trùng với skill của enterprise, cá nhân, dự án hoặc thư mục thêm trước đó thì được thêm tiền tố thư mục (v2.1.309+), ví dụ `/cli:verify`. Tài liệu KHÔNG nói rõ quy tắc quyền phải dùng tên có tiền tố hay không: chưa xác minh. Vì vậy slug thư viện nên tránh trùng tên với skill đang có; SKILL_NAME_RE hiện cho phép dấu hai chấm nên dạng có tiền tố vẫn hợp lệ về mặt định dạng.

## Setting sources

`--setting-sources` nhận danh sách trong user, project, local. Trang skills nói việc nạp skill từ thư mục thêm phụ thuộc nguồn `project` (bật mặc định), nên danh sách bỏ `project` mới chặn; `project` thì KHÔNG chặn theo tài liệu. Tuy nhiên chưa có bằng chứng chạy thật trong repo này. Cấu hình coding có extraArgs project (config.ts ~633) và nhánh chỉ đọc (run-launch.ts ~235) truyền cả `--setting-sources project` lẫn `--add-dir`; chế độ bare, `--safe-mode` hoặc chính sách strictPluginOnlyCustomization còn có thể hạn chế thêm.

## Conclusion

narrowed

Chưa xác minh được bằng runtime thật (phiên bản 2.1.32 chỉ qua mirror, lỗi v2.1.89 không rõ bản sửa, quy tắc quyền với tên có tiền tố chưa rõ). Tính năng thu hẹp thành bản dán rút gọn: planLibraryAppend dán toàn văn như cũ, không dựa vào nạp skill qua `--add-dir`. Nạp theo yêu cầu có thể bật sau khi có thử nghiệm thật.

## Nguồn chính thức

- https://code.claude.com/docs/en/skills
- https://code.claude.com/docs/en/cli-reference
- https://code.claude.com/docs/en/sub-agents
- https://code.claude.com/docs/en/permissions
- https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md (không đọc được dòng 2.1.32 trực tiếp)
- https://github.com/anthropics/claude-code/issues/23404 (issue tài liệu về v2.1.32)
