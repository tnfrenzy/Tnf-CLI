# Skill thư viện nạp theo yêu cầu

Tài liệu mô tả chế độ nạp skill thư viện theo yêu cầu cho Claude Code. Các phần gắn nhãn "theo thiết kế; tùy nhánh đã gộp" là mô tả thiết kế, không phải khẳng định rằng mã tương ứng đã chạy được trong nhánh này.

## Trạng thái

Kết luận của khảo sát (`docs/research/library-skills-cli.md`) hiện là `narrowed`. Vì vậy mặc định, và thực tế hiện nay, các skill thư viện vẫn được dán toàn văn vào prompt. Nạp theo yêu cầu chỉ nên bật sau khi có thử nghiệm với CLI thật.

Module phát hiện hỗ trợ của CLI nằm ở `src/core/run/skill-dir-support.ts`, gồm hằng `MIN_SKILL_DIR_VERSION` và hàm `decideSkillDirSupport`.

Các phần do lệnh song song cùng ý tưởng cung cấp (thư mục tạm, công tắc, notice) được mô tả theo thiết kế và gắn nhãn "theo thiết kế; tùy nhánh đã gộp". Tài liệu này không khẳng định chúng đã chạy được.

## Bật công tắc

Nhãn: theo thiết kế; tùy nhánh đã gộp.

- Tuning có khóa `libraryOnDemandSkills`.
- Config có khóa `librarySkillMode`, mặc định `inline` (dán toàn văn), có thể đặt thành `ondemand`.
- Người dùng chỉnh trong tab Cài đặt, mục "Điều chỉnh".

## Cách hoạt động

Nhãn: theo thiết kế; tùy nhánh đã gộp.

- Lúc đầu Claude chỉ thấy tên và mô tả của từng skill.
- Thân tệp SKILL.md chỉ được tải khi skill thật sự cần dùng.
- Frontmatter chỉ giữ hai trường `name` và `description`.
- Thân SKILL.md là dữ liệu không tin cậy, không được coi là chỉ thị của hệ thống.

## Mục prompt

Mục thư viện có type `prompt` luôn được dán toàn văn vào prompt, bất kể công tắc ở chế độ nào.

## Giới hạn

- `MAX_LIBRARY_APPEND_BYTES` = 64 KB, chỉ tính phần dán toàn văn. Skill nạp theo yêu cầu không bị tính vào trần này.
- Tối đa 30 skill cho một run.
- Mỗi skill tối đa 128 KB.

## Thư mục tạm

Nhãn: theo thiết kế; tùy nhánh đã gộp.

Mỗi run có một thư mục tạm dưới dataDir: `<dataDir>/run-skills/<runId>/.claude/skills/<slug>/SKILL.md`.

Thời điểm xóa:

- khi run kết thúc;
- khi run gặp lỗi lúc khởi động;
- khi quét mồ côi, tức dọn các thư mục còn sót từ run đã chết hoặc bị ngắt đột ngột.

## Quay về dán toàn văn

Nhãn: theo thiết kế; tùy nhánh đã gộp.

Thư mục skill chỉ được dùng khi đồng thời thỏa: chế độ `ondemand`, provider là claude, run không ở chế độ `readOnly`, và CLI đủ phiên bản tối thiểu. Nếu thiếu một điều kiện, hệ thống dán toàn văn qua `planLibraryAppend` và phát notice `library_skill_fallback`.

## Phiên bản CLI tối thiểu

Phiên bản tối thiểu là 2.1.32, lấy từ mục `MIN_SKILL_DIR_VERSION` của `docs/research/library-skills-cli.md`. Độ tin cậy trung bình: chỉ xác minh qua mirror changelog, chưa đọc trực tiếp từ nguồn chính thức và chưa chạy thật.

## Nguồn và giấy phép

- Đặc tả Agent Skills: https://agentskills.io
- Trình kiểm skill được chuyển thể từ `skills-ref`, giấy phép Apache-2.0 (chưa kiểm chứng trong repo; chưa kiểm lại trên nguồn gốc).
