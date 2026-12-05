# Che bí mật trong run (secret redaction)

Tài liệu này mô tả cách controller che giá trị bí mật trong luồng và sự kiện của một run trước khi ghi xuống đĩa, vào `controller.db` hoặc phát qua WebSocket. Chỉ loại, vị trí và số lần che được lưu; giá trị gốc không bao giờ được lưu, log hay ném trong lỗi.

Lưu ý: tài liệu mô tả thiết kế chung. Phần nào đã có trong mã và phần nào còn chờ được tách rõ ở mục "Trạng thái triển khai" ngay dưới đây; các mục sau đánh dấu **(đã có)** hoặc **(chờ)**.

## Trạng thái triển khai

Đã có trong mã (`src/core/run/`):

- Che giá trị literal (`redactText` với `extraValues`), nhãn duy nhất hiện tại là `[ĐÃ CHE:gia-tri-env]` (`redactLabel` chưa phân theo kind).
- Nguồn literal: `buildRunRedactValues`, `collectEnvSecretValues`, `collectSensitiveEnvValues`.
- Điểm che: `StreamParser`, `RunEventSink`, dòng `stream.jsonl` qua `RunRedactor.jsonLine`, đuôi stderr, `test-result.txt`.
- Báo cáo `redactions.json` (`writeRedactionReport`, `finalizeRunRedaction`) và notice `secrets_redacted` (`redactionNoticeText`).
- `splitSafeTail` và tùy chọn `holdTail` của `DeltaCoalescer`.

Thuộc lệnh khác hoặc đang chờ (chưa có trong mã, đừng coi là đã hoạt động):

- Bộ luật gitleaks (`redact-rules.ts`, `REDACT_RULES`, `GITLEAKS_SOURCE`) và các kind theo luật.
- `redactLabel` theo kind và `REDACTED_LABEL_RE`.
- `isLikelyHash` (không che mã băm git).
- Ngân sách thời gian thực sự: hiện `redactText` trả `budgetExceeded: 0` cố định, chưa có `maxScanChars`; `budgetMs` mới chỉ là tùy chọn khai báo.
- Dữ liệu giả cho test (`fakeToken`, `tests/run/redact-fixtures.ts`) chưa có.
- Việc bỏ dòng delta khỏi `stream.jsonl` (mục 8) chưa được xác minh trong mã.

## 1. Nơi che (đã có)

| Nơi | Thành phần | Ghi chú |
| --- | --- | --- |
| parser | `StreamParser` (`stream-parser.ts`) nhận hàm `redact` để che trạng thái nội bộ | che trước khi cắt hay lưu |
| sink | `RunEventSink` (`run-event-sink.ts`) che mọi lô sự kiện trước `appendEvents`, `applyEffects` và `emit` | dùng `runner.redactor`, nếu thiếu thì bộ che dự phòng theo `runId` |
| `stream.jsonl` | runner ghi từng dòng đã qua `RunRedactor.jsonLine` vào `runs/<runId>/stream.jsonl` | xem mục 8 về dòng delta |
| stderr | `stderrTail` trong `run-launch.ts` được che bằng `redactor.text(..., "stderr")` | |
| `test-result.txt` | lệnh và đầu ra test được che với `where = "test-result"` | |

`DeltaCoalescer` có tùy chọn `holdTail` (dùng `splitSafeTail`) để giữ đuôi delta có thể là nửa token sang lần xả sau, tránh bí mật bị cắt giữa hai delta mà không bị nhận ra.

## 2. Nhãn thay thế và danh sách kind

Thiết kế: giá trị bị che được thay bằng `[ĐÃ CHE:<kind>]`; nhãn đã che không được khớp lại bất kỳ luật nào.

Hiện tại **(đã có)** chỉ dùng một nhãn là `[ĐÃ CHE:gia-tri-env]` cho giá trị literal. Các kind sau thuộc bộ luật **(chờ)**, chỉ là danh sách dự kiến (ascii kebab): `khoa-anthropic`, `khoa-openai`, `token-github`, `khoa-aws`, `token-slack`, `khoa-google`, `khoa-rieng`, `jwt`, `token-bearer`, `chuoi-ket-noi`, `token-stripe`, `token-npm`, `gan-bi-mat`, và `gia-tri-env` (đã dùng).

`redactText(text, opts)` (`redact.ts`) hiện che giá trị literal (`extraValues`) và trả `text`, các lần che, `budgetExceeded` (đang cố định 0). Thứ tự luật tier `fast` rồi `generic` là thiết kế **(chờ)**.

## 3. Nguồn giá trị literal (đã có)

`buildRunRedactValues` (`redact-launch.ts`) gom giá trị cần che cho mỗi run từ:

1. **`.env` đã đồng bộ**: các tệp đã sao chép vào worktree (`copiedFiles`), đọc bằng `collectEnvSecretValues` (`redact-env.ts`; bỏ tệp `.example`, `.sample`, `.template`, giá trị quá ngắn và placeholder).
2. **`.env` gốc**: các tệp `.env*` ở thư mục gốc repo (chỉ đọc).
3. **Biến môi trường nhạy cảm**: `collectSensitiveEnvValues` lấy giá trị của biến có tên chứa KEY, TOKEN, SECRET, PASSWORD, PAT, từ env của tiến trình con và env của tiến trình controller.

Danh sách được truyền cho runner qua `ProviderRunnerOptions.redactValues` và cho `createRunRedactor({ extraValues })`.

## 4. redactions.json (đã có)

Khi run kết thúc, `finalizeRunRedaction` gọi `writeRedactionReport(dir, tally)` để ghi `runs/<runId>/redactions.json`. Tệp chỉ có `total`, `byKind`, `budgetExceeded`, `positions` và `notice`: **chỉ loại và vị trí, không có giá trị gốc**. Nếu `total` bằng 0 thì không tạo tệp. Giới hạn số mục của `positions` xem `redact-report.ts`.

## 5. Notice secrets_redacted (đã có)

`RunEventSink` chèn sự kiện `notice` với khóa `secrets_redacted` ngay trước sự kiện kết thúc đầu tiên. Nội dung do `redactionNoticeText` tạo: số lần che, theo loại, và cảnh báo nếu có lần quét vượt ngân sách.

## 6. Ngân sách thời gian và giới hạn (ReDoS) (chờ)

Thiết kế khi bộ luật regex được thêm:

- Luật không dùng lượng từ lồng nhau.
- Ngân sách tính cho mỗi lời gọi `redactText` (dự kiến 25 ms, `budgetMs`), cửa sổ quét giới hạn bởi `maxScanChars`. Hai tham số này chưa hoạt động trong mã hiện tại.
- Ngân sách chỉ kiểm được **giữa các luật và giữa các cửa sổ quét**. **Không ngắt được regex giữa chừng** vì regex JS chạy đồng bộ; một regex đã bắt đầu sẽ chạy hết.
- Khi vượt ngân sách, `budgetExceeded` được đặt và cộng vào tally, kèm cảnh báo trong notice. Không bao giờ im lặng: có thể còn sót bí mật ở phần chưa quét.

## 7. Không che mã băm git (chờ)

Thiết kế: luật generic không che chuỗi chỉ gồm hex dài 7-64 ký tự (SHA git, sha256); hàm `isLikelyHash` sẽ nhận biết trường hợp này. Hiện hàm chưa tồn tại; vì chưa có luật generic nên mã băm cũng chưa bị che, trừ khi trùng một giá trị literal.

## 8. Bỏ dòng delta khỏi stream.jsonl (chưa xác minh)

Thiết kế: các dòng delta (`text.delta`, `thinking.delta`) bị cắt nhỏ tùy ý nên bí mật có thể nằm vắt qua nhiều dòng và không che được từng dòng; vì vậy không ghi chúng vào `stream.jsonl`, nội dung đầy đủ đến từ các sự kiện hoàn chỉnh (đã che qua parser và sink). Mã hiện tại che từng dòng qua `jsonLine`; việc loại dòng delta cần kiểm tra lại trong `run-launch.ts` trước khi dựa vào.

## 9. Gỡ lỗi khi bị che nhầm

1. Mở `runs/<runId>/redactions.json`, xem `byKind` và `positions` để biết loại nào và ở đâu.
2. Kind `gia-tri-env` nghĩa là một giá trị literal trùng chuỗi trong `.env` hoặc biến môi trường nhạy cảm; giá trị ngắn hoặc phổ biến sẽ che nhầm. Đổi giá trị thật hoặc đặt tên biến không chứa KEY/TOKEN/SECRET/PASSWORD/PAT.
3. Khi bộ luật được thêm, kind `gan-bi-mat` sẽ đến từ luật generic (gán kiểu `secret = ...`); kiểm tra ngữ cảnh quanh vị trí.
4. Nếu `budgetExceeded` lớn hơn 0 (sau khi có ngân sách), kết quả có thể chưa quét hết, không phải che nhầm.
5. Không bao giờ in giá trị gốc khi gỡ lỗi; dùng `redactText` với dữ liệu giả tự ghép lúc chạy.

## 10. Nguồn bộ luật (chờ)

Bộ luật sẽ được chuyển từ `config/gitleaks.toml` của dự án gitleaks (https://github.com/gitleaks/gitleaks), giấy phép **MIT**, sang `RegExp` JS (bỏ cờ nội tuyến kiểu Go, dùng cờ JS). Ghi chú nguồn và giấy phép sẽ nằm ở đầu tệp luật (`GITLEAKS_SOURCE`). Hiện chưa có tệp luật nào trong mã.
