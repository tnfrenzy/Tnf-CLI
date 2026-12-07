# Dự báo hạn mức khung 5 giờ (ước tính)

Tính năng này **ước tính** thời điểm khung 5 giờ đang mở có thể chạm hạn mức, dựa trên tốc độ tiêu token gần đây. Kết quả hiện ở bảng trái và thành hộp cảnh báo vàng trước nút Chạy. Mọi con số đều là **ước tính**, không phải hóa đơn.

## Luồng dữ liệu

`usage-blocks.ts` (`scanUsage`, trường `activeMinutes`) → `usage-limit-estimate.ts` (ước lượng tổng token hạn mức) → `usage-forecast.ts` (`projectBlockEnd`, hàm thuần) → `usage-forecast-service.ts` (bộ nhớ đệm, quét nền, không chặn) → `GET /api/status` trả `usage_forecast` và `coding_run_median_ms`.

## Cách tính

1. **Tốc độ 30 phút gần nhất**: tổng token của các bucket phút trong 30 phút cuối chia cho số phút.
2. **Tốc độ trung bình cả khung**: tổng token của khung chia cho số phút từ lúc có hoạt động đầu tiên.
3. **Làm mượt**: `tốc độ = 0,7 × tốc độ 30 phút + 0,3 × tốc độ trung bình cả khung`.
4. **Thời điểm chạm**: `hitAt = bây giờ + (hạn mức − đã dùng) / tốc độ`. Nếu `hitAt` trước thời điểm khung được đặt lại thì `willHitBeforeReset = true`.
5. **Ẩn khi dữ liệu ít**: dữ liệu của khung **dưới 10 phút** thì không dự báo (`insufficient_data`).

Trạng thái: `ok`, `no_block` (không có khung mở), `insufficient_data`, `no_limit` (chưa ước lượng được hạn mức), `idle` (tốc độ bằng 0).

## Hai nguồn ước lượng hạn mức

- **`rate_limit`**: dùng `five_hour_pct` (0..100) từ mẫu rate limit gần nhất. Tổng token ứng với 100% = token khung hiện tại ÷ phần trăm. Thời điểm đặt lại lấy từ `five_hour_resets_at` (giây hoặc mili giây, chuẩn hóa bằng `resetsMs()`), chỉ khi mẫu còn hiệu lực.
- **`max_block`** (khung cao nhất trước đây): khi không có mẫu hợp lệ, lấy tổng token của khung lớn nhất đã quét làm mốc hạn mức. Thời điểm đặt lại là cuối khung.

Trường `limitSource` cho biết nguồn nào đang dùng (`null` nếu không có).

## Giới hạn

- Hạn mức thật **không công khai**, nên hạn mức chỉ là ước lượng tương đối.
- Khung cục bộ (suy ra từ jsonl) **có thể lệch** khung của máy chủ.
- Đây **chỉ là ước tính**, không phải hóa đơn; mọi số hiển thị đều kèm chữ "ước tính".

## Quyền riêng tư

Dữ liệu **chỉ đọc cục bộ**: tệp jsonl trong thư mục projects mà `scanUsage` đã đọc và `manager.lastRateLimit`. Không gọi dịch vụ ngoài, **không đọc token chứng thực** hay OAuth.

## Nguồn ý tưởng

Ý tưởng tốc độ tiêu (burn rate) và khung 5 giờ học từ [ccusage](https://github.com/ryoppippi/ccusage) (giấy phép MIT). Chỉ học ý tưởng, không chép mã.
