# StallWatch: phát hiện run bị kẹt

Tài liệu này là **đặc tả/thiết kế theo blueprint**, không xác nhận bằng mã nguồn. Tệp nguồn dự kiến: `src/core/run/stall-detector.ts` (hai điều kiện phát hiện) và `src/core/run/stall-watch.ts` (vòng quét). Mọi tên trong tài liệu là thiết kế do các lệnh khác triển khai, có thể chưa có trong `src/` lúc viết.

## Mục lục
1. Tổng quan
2. Hai điều kiện phát hiện
3. Ngưỡng và giá trị mặc định
4. Cấu hình
5. Giao diện: huy hiệu, Dừng, Bỏ qua
6. Tự dừng
7. Bảo mật và webhook

## 1. Tổng quan

StallWatch quét các run đang chạy mỗi tick 30 giây. Khi một run đáp ứng một trong hai điều kiện bên dưới, run được đánh dấu "Có thể kẹt". Mỗi đợt kẹt chỉ báo một lần: sau khi đã báo, StallWatch không báo lại cho đến khi run có hoạt động mới (đợt kẹt mới).

## 2. Hai điều kiện phát hiện

1. **idle**: run im lặng, không có sự kiện mới, quá `idleMinutes` phút.
2. **repeat**: cùng một `agent_id` gọi cùng một công cụ với cùng input liên tiếp nhiều hơn `repeatLimit` lần.

### Đếm lặp theo từng agent

Bộ đếm lặp giữ riêng cho từng `agent_id`. Lệnh gọi của agent khác không làm đứt hay cộng dồn chuỗi lặp của agent này; chuỗi chỉ đứt khi chính agent đó gọi công cụ hoặc input khác.

### Nới ngưỡng cho Bash dài

Khi một lệnh Bash đã bắt đầu mà chưa có `tool.result`, ngưỡng im lặng là `max(idleMinutes, longToolMinutes)`, tính từ lúc Bash bắt đầu. `longToolMinutes` là ngưỡng bổ sung, chỉ áp dụng cho trường hợp này, để build hoặc test dài không bị báo nhầm.

## 3. Ngưỡng và giá trị mặc định

| Ngưỡng | Khoảng | Mặc định |
|---|---|---|
| `idleMinutes` | 5..240 | 20 |
| `repeatLimit` | 3..50 | 8 |
| `longToolMinutes` | 10..360 | 90 |
| `enabled` | bật/tắt | true |
| `autoStop` | bật/tắt | false |

## 4. Cấu hình

Khối `stallWatch` trong `config/controller.json` gồm các khóa `enabled`, `idleMinutes`, `repeatLimit`, `longToolMinutes`, `autoStop`. Khóa thiếu thì dùng mặc định; giá trị ngoài khoảng bị kẹp về biên gần nhất.

Tab Điều chỉnh có 4 khóa: `stallWatchEnabled`, `stallIdleMinutes`, `stallRepeatLimit`, `stallAutoStop`. Ở đây giá trị ngoài khoảng bị từ chối (không lưu), khác với việc kẹp khi đọc từ `controller.json`.

## 5. Giao diện: huy hiệu, Dừng, Bỏ qua

Run bị nghi kẹt hiện huy hiệu "Có thể kẹt" kèm lý do. Hai nút:
- **Dừng**: dừng run ngay.
- **Bỏ qua**: giữ run chạy và ẩn huy hiệu của đợt kẹt này.

## 6. Tự dừng

autoStop: mặc định tắt (false). Khi bật, run bị phát hiện kẹt được tự dừng mà không cần bấm Dừng. Khi tắt, StallWatch chỉ báo, không tự dừng.

## 7. Bảo mật và webhook

Chi tiết (`detail`) được che bí mật trước khi lưu và trước khi gửi webhook, rồi mới cắt còn 200 ký tự.

Payload webhook `run.stalled` gồm `id`, `project`, `prompt`, `reason`, `detail`, `detected_at`:

```json
{
  "event": "run.stalled",
  "id": "run-123",
  "project": "demo",
  "prompt": "Sửa lỗi đăng nhập",
  "reason": "repeat",
  "detail": "Bash lặp 9 lần cùng input",
  "detected_at": "2026-11-30T10:00:00.000Z"
}
```

Webhook chỉ gửi một lần mỗi đợt kẹt.
