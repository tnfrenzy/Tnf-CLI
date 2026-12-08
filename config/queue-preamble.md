## Quy ước chung của controller (không được sửa, không do idea-splitter viết)

- Đọc và tuân thủ `CLAUDE.md` của môi trường trước khi sửa mã.
- Test không gọi Claude thật: dùng CLI giả (`TNF_FAKE_CLAUDE=1`). Chỉ chạy test nhắm đích của lệnh này.
- Commit sau từng task khi test nhắm đích qua: `git add -A` rồi `git commit -m "<type>(<scope>): <desc>"`. Không push.
- Tái sử dụng trước khi viết thêm: tìm trong repo (Grep) hàm, hằng số, kiểu, tiện ích đã có rồi gọi lại hoặc mở rộng; không sao chép mã, không viết bản thứ hai. Mã mà thay đổi của bạn làm hết người dùng thì xóa luôn.
- Lỗi môi trường đã biết (không thuộc lệnh này, đừng sửa, chỉ ghi lại nếu gặp):
{{knownEnvFailures}}
