# Sao lưu và khôi phục

Controller có thể sao lưu `controller.db`, hàng đợi, tài khoản CLI và thiết lập vào một tệp `.zip`, để không mất lịch sử khi cài đè, khi DB hỏng hoặc khi chuyển máy.

## Có gì và không có gì trong bản sao lưu

Có (danh sách trắng):

- `controller.db`: bản chụp nhất quán (VACUUM INTO), không kèm `-wal`/`-shm`.
- `cli-accounts.json`
- `app-settings.json`
- `projects/<p>/queue.json`
- `controller.json`: chỉ để tham khảo.
- `manifest.json`: phiên bản định dạng, phiên bản lược đồ, phiên bản app, thời điểm tạo, loại.

Không có (không bao giờ được sao lưu):

- `controller.token`: token truy cập.
- `cli-profiles`: hồ sơ đăng nhập của các CLI.
- `app-profile`.
- Các tệp `-wal` và `-shm`.

Vì `controller.token` và `cli-profiles` không được sao lưu, khi chuyển sang máy khác bạn cần **đăng nhập lại** các CLI và token mới sẽ được sinh ra.

## Nơi lưu

Tệp nằm ở `%LOCALAPPDATA%\TNF\Controller\backups`, tên `tnf-backup-YYYYMMDD-HHmmss.zip`. Nếu thiếu biến `LOCALAPPDATA` thì lệnh báo lỗi.

## Cảnh báo riêng tư

Tệp sao lưu chứa **prompt** và **lịch sử** của bạn (nội dung các lệnh, kết quả run). Hãy giữ như dữ liệu nhạy cảm: không gửi lên GitHub, không chia sẻ công khai.

## Lệnh CLI

```
tnf backup [--keep N] [--list]
tnf restore <tên|đường dẫn> [--yes] [--include-config]
```

- `tnf backup`: tạo một bản sao lưu mới rồi xoay vòng.
- `--keep N`: số bản `tnf-backup-` giữ lại (mặc định 10).
- `--list`: chỉ liệt kê các bản hiện có, mới nhất trước.
- `tnf restore <tên|đường dẫn>`: khôi phục từ một bản.
- `--yes`: bỏ qua bước xác nhận.
- `--include-config`: ghi đè cả `controller.json`.

Khi server đang chạy, `tnf restore` chỉ stage tệp vào `<dataDir>/restore-pending/`; việc thay tệp làm lúc `tnf serve` khởi động lần sau.

## Khôi phục từ UI

Trong Cài đặt, mục Sao lưu và khôi phục cho tạo bản mới và chọn bản để khôi phục. Khôi phục từ UI chỉ stage, nên **cần khởi động lại** controller để áp dụng. Server không bao giờ thay tệp khi đang mở DB.

## Bản an toàn tnf-prerestore-

Trước khi thay tệp, controller tạo bản an toàn `tnf-prerestore-YYYYMMDD-HHmmss.zip` chứa dữ liệu hiện tại. Nếu việc áp dụng lỗi, toàn bộ tệp cũ được trả lại. Muốn quay lại, khôi phục chính bản `tnf-prerestore-` đó.

## Xoay vòng

Giữ N bản `tnf-backup-` gần nhất (mặc định 10) và riêng 3 bản `tnf-prerestore-` gần nhất; hai loại không tính lẫn nhau.

## Quy tắc lược đồ

`PRAGMA user_version` của bản chụp và `schemaVersion` trong manifest ghi phiên bản lược đồ.

- Bản **mới hơn** phiên bản của app: bị từ chối (`schema_newer`); hãy cập nhật app trước.
- Bản **cũ hơn**: được chấp nhận và được **migrate** khi mở DB, vì migration là idempotent.

## controller.json

`controller.json` **không bị ghi đè** khi khôi phục, trừ khi bạn chọn rõ bằng `--include-config` (CLI) hoặc tùy chọn tương ứng trong UI.
