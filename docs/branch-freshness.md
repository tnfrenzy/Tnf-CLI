# Độ mới của nhánh (branch freshness)

## Mục đích

Với mỗi lệnh hàng đợi ở trạng thái "đã commit" nhưng chưa gộp, controller định kỳ đo xem nhánh `tnf/...` của run đã đi sau nhánh gốc bao nhiêu commit và có xung đột khi gộp hay không. Kết quả lưu trong `queue.json`, hiện thành huy hiệu "lỗi thời/xung đột" ở hàng đợi và tab Diff, kèm nút "Cập nhật nhánh từ main". Nhờ vậy xung đột được thấy sớm, trước khi gộp.

## Cách tính behind/ahead và dò xung đột

- Nhánh gốc lấy từ `project.base_branch` (mặc định `main`), không viết cứng.
- Cả hai ref được resolve thành sha, sau đó `git rev-list --left-right --count` trên sha cho ra `behind` (commit của nhánh gốc mà nhánh tnf chưa có) và `ahead` (commit riêng của nhánh tnf).
- Xung đột được dò bằng `git merge-tree --write-tree` (qua `previewMerge`): chỉ tạo object tạm, không đụng worktree hay index. Danh sách tệp xung đột nằm trong `conflictFiles`.
- Trạng thái: `fresh` (không đi sau), `stale` (đi sau, gộp sạch hoặc chưa kiểm được xung đột), `conflict` (merge-tree báo xung đột), `unknown` (không kiểm được).

## Yêu cầu git 2.38+ và đường lùi

`git merge-tree --write-tree` cần git 2.38 trở lên. Với git cũ hơn, `mergeTreeSupported = false`: vẫn đếm behind/ahead bằng rev-list, trạng thái là `stale` khi `behind > 0`, ngược lại `unknown`. Không bao giờ báo `fresh` khi chưa kiểm được xung đột mà nhánh đi sau. Khi đó nút cập nhật bị ẩn.

## Giới hạn tần suất (FRESHNESS_DEFAULTS)

`FreshnessWatcher` quét định kỳ với `FRESHNESS_DEFAULTS`:

- `intervalMs`: 60 000 ms, chu kỳ mỗi tick.
- `minGapMs`: 30 000 ms, khoảng tối thiểu giữa hai lần kiểm cùng project.
- `maxPerTick`: 5, số nhánh tối đa kiểm mỗi tick.
- `maxAgeMs`: 30 phút, tuổi tối đa của kết quả.

Các tick không chồng nhau. Một nhánh chỉ được kiểm lại khi `baseSha` hoặc `branchSha` đổi, hoặc kết quả đã quá `maxAgeMs`.

## Trường freshness trong queue.json

Mỗi lệnh có thể có `freshness: BranchFreshness | null` gồm `status`, `behind`, `ahead`, `conflictFiles`, `baseSha`, `branchSha`, `mergeTreeSupported`, `checkedAt`. Ghi bằng `QueueStore.setFreshness` (không đổi `updatedAt`); tự xóa về `null` khi lệnh rời trạng thái "đã commit". Dữ liệu sai dạng khi đọc lại bị bỏ qua. Tệp cũ không có trường này vẫn đọc bình thường.

## Hai route

- `POST /api/projects/:name/queue/:id/freshness-check`: kiểm lại ngay, lưu kết quả, trả `200 { command }`.
- `POST /api/projects/:name/queue/:id/update-branch`: cập nhật nhánh tnf từ nhánh gốc, rồi chạy lại kiểm tra và lưu; trả `200 { command, result }`, hoặc `409 update_refused` kèm lý do.

Cả hai chỉ chấp nhận lệnh "đã commit" có run và nhánh. `update-branch` còn từ chối khi run đang chạy hoặc worktree không còn.

## Điều kiện nút "Cập nhật nhánh từ main"

Nút chỉ hiện (`canUpdate`) khi đồng thời: status là `stale`, `mergeTreeSupported` là true, không có tệp xung đột, và lệnh đang "đã commit". Phía server, việc cập nhật còn yêu cầu worktree sạch, đúng nhánh và merge-tree báo sạch.

## Cam kết an toàn

- Khi kiểm chỉ đọc ref và tạo object tạm.
- Không `reset`, không đẩy lên remote.
- Không checkout hay đổi nhánh của repo chính.
- Cập nhật chỉ diễn ra trong worktree tnf của run, và chỉ khi người dùng bấm nút.
- Gộp lỗi thì chạy `merge --abort` để trả worktree về nguyên trạng.

## Vai debug

Vai debug chỉ được gọi khi người dùng chủ động bấm gỡ xung đột; watcher và các route kiểm tra không bao giờ tự gọi debug.
