# Kế hoạch tái cấu trúc thư mục — 2026-12-03

**Phạm vi:** chỉ lập kế hoạch. Chưa di chuyển hay đổi tên tệp nào.

## 0. Kết luận

Cấu trúc hiện tại **về cơ bản không cần đổi**. `src/core`, `tests` và `ui/src/components` đã chia theo miền chức năng (run, queue, roles, workshop3d, …). `src/core` hiện có 198 tệp trong 15 thư mục miền và một tệp chung `shared-types.ts`. Đổi lớn hơn sẽ làm hàng trăm import, `package.ts`, `setup.iss` và CI dễ vỡ, mà lợi ích không đáng kể.

Chỉ có **hai thay đổi nhỏ** thật sự đáng làm (mục 3). Phần còn lại ghi "không cần đổi" ở mục 7.

## 1. Cây thư mục hiện tại (rút gọn, số tệp theo `git ls-files`)

```
/
├─ AGENTS.md CLAUDE.md README*.md CONTRIBUTING SECURITY LICENSE NOTICE
├─ package.json tsconfig.json vitest.config.ts   (tsconfig: rootDir=src, include src/**; ui có tsconfig riêng)
├─ .github/workflows/ci.yml      (typecheck, build:ui, privacy:scan, test:fast, npm test)
├─ src/                          bin: dist/cli.js
│  ├─ cli.ts cli-cleanup.ts cli-skill.ts cli-w3d.ts merge-config-cli.ts
│  ├─ core/ (198)  app(13) audit(11) codevideo(7) design3d(3) git(9) ideas(7) mcp(3) preview(4)
│  │                queue(14) release(7) roles(17) run(38) skill-workshop(16) usage(6) workshop3d(32)  shared-types.ts
│  └─ server/ (23) http.ts index.ts auth.ts ... routes/ (14 tệp)
├─ ui/  index.html w3d-dev.html vite.config.ts tsconfig.json public/
│  └─ src/ (241) App.tsx api.ts i18n/ components/{audit,codevideo,common,office,queue,run,settings,skills,workshop3d}
│               pages/ lib/ office/ queue/ run/ settings/ skills/ codevideo/ dev/
│               + tệp lẻ: palette.ts paletteActions.ts paletteData.ts shortcuts.ts quotaCountdown.ts lazy-popups.ts
├─ tests/ (~600)  app audit automation codevideo office preview queue release run server settings skills ui usage workshop3d
│                 fixtures/ helpers/
│                 + 8 tệp lẻ ở gốc: cmdk-dep, command-palette, palette, palette-app, palette-data, palette-i18n, palette-qa, shortcuts (*.test.ts)
├─ config/  controller.json roles-*.json coordinator-*.md queue-*.md deny-settings.json ... roles-src/ skills/ codevideo/ spike/(7 tệp)
├─ fixtures/  fake-claude.mjs, *.stream.jsonl, mock-platform-api.mjs, workshop3d/, workshop3d-viewer/, workshop3d-model.py, skill-workshop/
├─ scripts/  package.ts installer.ts privacy-scan.mjs publish-snapshot.mjs never-publish.json smoke.ts start.ps1 stop.ps1 ...
├─ installer/  setup.iss tray.ps1 stop.ps1 make-icon.ps1 *.ico *.png
├─ tools/  cad/ workshop3d/ preview-capture.cs
├─ models/elevator-cabin  docs/ (archive, audits, design, images, research, reviews, superpowers, ... )
```

## 2. Cây đề xuất

Chỉ khác hai chỗ so với cây hiện tại:

```
tests/
└─ palette/                      MỚI — 8 tệp test palette/phím tắt lấy từ gốc tests/
config/
└─ (không còn spike/)            7 tệp chuyển sang docs/archive/spikes/config/
docs/archive/spikes/
└─ config/                       MỚI — nhận config/spike/*
```

## 3. Bảng di chuyển (từ → tới)

| # | Từ | Tới | Lý do |
|---|----|-----|-------|
| 1 | `tests/cmdk-dep.test.ts` | `tests/palette/cmdk-dep.test.ts` | Gom test palette vào một thư mục như các miền khác; gốc `tests/` chỉ nên có thư mục. |
| 2 | `tests/command-palette.test.ts` | `tests/palette/command-palette.test.ts` | như trên |
| 3 | `tests/palette.test.ts` | `tests/palette/palette.test.ts` | như trên |
| 4 | `tests/palette-app.test.ts` | `tests/palette/palette-app.test.ts` | như trên |
| 5 | `tests/palette-data.test.ts` | `tests/palette/palette-data.test.ts` | như trên |
| 6 | `tests/palette-i18n.test.ts` | `tests/palette/palette-i18n.test.ts` | như trên |
| 7 | `tests/palette-qa.test.ts` | `tests/palette/palette-qa.test.ts` | như trên |
| 8 | `tests/shortcuts.test.ts` | `tests/palette/shortcuts.test.ts` | như trên (kiểm `isPaletteKey`) |
| 9 | `config/spike/*` (7 tệp: `coordinator-coding.md`, `coordinator-prompt.md`, `deny-settings-v1.json`, `deny-settings.json`, `roles-coding.json`, `roles-probe.json`, `roles.json`) | `docs/archive/spikes/config/*` | Chỉ `docs/archive/spikes/spike-coding.ts` dùng (dòng 95, `spikeCfg`). Không có mã `src/`, UI hay script nào đọc. Hiện bị `scripts/package.ts` đóng gói thừa vào bộ cài vì nó chép toàn bộ `config/`. |

## 4. Tham chiếu phải sửa theo

**Nhóm 1 (test palette)**
- Import tương đối thêm một cấp: `../ui/src/...` → `../../ui/src/...`, `../src/core/app/util` → `../../src/core/app/util`.
  - Các tệp: `palette.test.ts`, `palette-app.test.ts`, `palette-data.test.ts`, `palette-i18n.test.ts`, `palette-qa.test.ts`, `shortcuts.test.ts`, `command-palette.test.ts`.
- Đường dẫn tính từ `__dirname`:
  - `palette-qa.test.ts:56` dùng `path.resolve(__dirname, "..")` → `"..", ".."`.
  - `cmdk-dep.test.ts:7` dùng `path.resolve(__dirname, "..", "package.json")` → `"..", "..", "package.json"`.
  - Rà thêm `command-palette.test.ts` và `shortcuts.test.ts` bằng grep `__dirname|import.meta.dirname|readFileSync` trước khi sửa.
- Script `package.json`: `test:fast` dùng `tests/ui` và các tệp cụ thể khác, không liệt kê tệp palette. **Không phải sửa.**
- `vitest.config.ts` dùng `tests/**/*.test.ts`. **Không phải sửa.**
- CI chỉ gọi `npm run test:fast` và `npm test`. **Không phải sửa.**
- Tài liệu có nhắc đường dẫn cũ: `grep -rn "tests/\(palette\|shortcuts\|cmdk\|command-palette\)" docs AGENTS.md`. Lần quét sơ bộ không thấy trong `AGENTS.md`, `HANDOVER.md`, `package.json`, `scripts` và `.github`. `docs/PROGRESS.md` là nhật ký lịch sử nên **không sửa**.

**Nhóm 2 (`config/spike`)**
- `docs/archive/spikes/spike-coding.ts:95`: `path.join(repoRoot, "config", "spike", f)` → trỏ tới `docs/archive/spikes/config` (tính từ vị trí tệp). Tệp nằm ngoài `tsconfig` (`include: src/**`) nên không ảnh hưởng typecheck.
- Mọi chuỗi `config/spike/...` trong `tests/audit/*.test.ts` chỉ là dữ liệu mẫu của bộ lọc audit, không đọc tệp thật. **Giữ nguyên.**
- Các `"spike"` trong `tests/queue/*` là tên dự án giả. **Không liên quan.**
- `docs/archive/spikes/README.txt`: cập nhật dòng nhắc vị trí cấu hình nếu có.
- `scripts/package.ts`, `installer/setup.iss`: không cần sửa. `package.ts` chép toàn bộ `config/` nên `spike/` tự biến mất khỏi bản đóng gói, bộ cài nhỏ hơn đôi chút.
- `scripts/never-publish.json` và `privacy:scan`: kiểm tra không có mẫu nào trỏ tới `config/spike` (bước 4 ở dưới).

## 5. Thứ tự thực hiện (mỗi bước giữ build xanh, một commit)

Dùng `git mv` để giữ lịch sử. Thông điệp commit bằng tiếng Anh.

1. **Đường chuẩn.** Chạy `npm run typecheck` và `npx vitest run tests/palette*.test.ts tests/shortcuts.test.ts tests/cmdk-dep.test.ts tests/command-palette.test.ts`. Ghi lại số test qua. Không commit.
2. **Palette tests.** `git mv` 8 tệp vào `tests/palette/`, sửa import và `__dirname` như mục 4. Chạy `npx vitest run tests/palette` (số test phải bằng bước 1) và `npm run test:fast`. Commit: `test(palette): group palette and shortcut tests under tests/palette`.
3. **Spike config.** `git mv config/spike docs/archive/spikes/config`, sửa dòng 95 của `spike-coding.ts` và README. Chạy `npx tsc -p tsconfig.json --noEmit`, `npx vitest run tests/audit` và `npm run privacy:scan`. Commit: `chore(config): archive the unused spike config next to the spike scripts`.
4. **Kiểm tra cuối.** Chạy `npm run typecheck`, `npm run build:ui`, `npm run privacy:scan` và `npm test`. Chỉ khi gói cài bị nghi ngờ: `npm run package` rồi xác nhận `build/app/config/` không còn `spike/` và `build/app/config/controller.json` vẫn có. Cập nhật `docs/PROGRESS.md` (mục đầu) kèm bằng chứng. **Không dùng `String.replace` với chuỗi chứa `$`** (xem bộ nhớ dự án).

Nếu bước nào đỏ vì thay đổi của mình thì hoàn tác commit của bước đó rồi dừng.

## 6. Rủi ro và cách hoàn tác

| Rủi ro | Khả năng | Giảm thiểu / hoàn tác |
|--------|----------|------------------------|
| Test palette sai đường dẫn tương đối sau khi dời | Trung bình | So số test với đường chuẩn; sửa import ngay trong cùng commit. |
| `audit-docs.test.ts` hoặc `audit-scan.ts` kiểm tài liệu và tệp theo đường dẫn | Thấp | Chạy `tests/audit` ở bước 3. Hai tệp này nhắc `RELEASE-NOTES` chứ không nhắc spike hay palette. |
| `config/spike` có người dùng ngoài repo (script cá nhân của người dùng) | Thấp | `git revert` commit bước 3. Nếu còn nghi ngờ thì **giữ nguyên và ghi vào "Bỏ qua"**. |
| Bộ đóng gói/cài đặt thiếu tệp | Rất thấp | Không động tới `package.ts`, `setup.iss`, `tray.ps1`. Chỉ `spike/` biến khỏi bản đóng gói. |
| Lỗi môi trường đã biết: `UNKNOWN: unknown error`, `-4094`, `EPERM junction` | Có thể gặp | Không phải lỗi do thay đổi; chỉ ghi lại, không sửa. |

**Hoàn tác:** mỗi nhóm là một commit riêng nên chỉ cần `git revert <sha>` hoặc `git reset --hard <sha-trước>` trong worktree này. Chưa push lên remote nên không ảnh hưởng nhánh chính.

## 7. Không cần đổi (đã xem xét, giữ nguyên)

- `src/core/*` (miền rõ ràng), `src/server/routes`: đã gọn.
- Các tệp `src/cli*.ts` ở gốc `src`: `dist/cli.js` là điểm vào (`bin`, `start.ps1`, `tray.ps1`, bộ cài). Gom vào `src/cli/` buộc sửa nhiều chỗ mà ít lợi.
- `ui/src` tệp lẻ (`palette*.ts`, `shortcuts.ts`, `quotaCountdown.ts`, `lazy-popups.ts`): có thể gom vào `ui/src/palette/`, nhưng phải sửa nhiều import trong UI và các test. Chưa đáng; làm khi có thêm tệp palette.
- `fixtures/` (gốc) so với `tests/fixtures/`: **không gộp.** `fixtures/` được `package.ts` đóng gói cho chế độ demo (`fake-claude.mjs`, các luồng ghi sẵn). Ngoài ra `ui/src/dev/w3d-dev.tsx` và `tests/workshop3d/*` đọc `fixtures/workshop3d-viewer` và `fixtures/workshop3d-model.py` bằng đường dẫn cứng.
- `docs/RELEASE-NOTES-*.md`: được `audit-scan.ts` và `audit-docs.test.ts` nhắc tới; không dời vì chưa kiểm hết tham chiếu.
- `models/`, `tools/`, `installer/`, `scripts/`: đúng chỗ, được `package.ts` và `setup.iss` tham chiếu cứng.
- `.github/workflows/ci.yml`: không phụ thuộc đường dẫn nào bị đổi.

## 8. Ghi chú thêm (ngoài phạm vi, chưa sửa)

- Chú thích ở `scripts/package.ts:58` nhắc `tests/package-config.test.ts` nhưng tệp này **không tồn tại**. Nên sửa chú thích hoặc thêm test, ở một đợt riêng.
