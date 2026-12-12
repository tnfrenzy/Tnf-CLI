<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-white.png">
  <img src="docs/assets/logo-black.png" alt="TNF" width="132">
</picture>

# TNF CLI

**Ra lệnh bằng một câu tiếng Việt hoặc tiếng Anh. Một đội agent Claude Code làm việc trên repo của bạn, và bạn xem từng vai làm gì ngay trên một màn hình.**

[English](README.en.md) | Tiếng Việt

[![Giấy phép](https://img.shields.io/badge/giấy_phép-Apache--2.0-blue.svg)](LICENSE)
[![Nền tảng](https://img.shields.io/badge/nền_tảng-Windows-0078D6.svg)](#cài-đặt)
[![Node](https://img.shields.io/badge/Node.js-%E2%89%A5_22.5-339933.svg)](#chạy-từ-mã-nguồn)
[![Phiên bản](https://img.shields.io/badge/phiên_bản-0.1.14-informational.svg)](package.json)
[![Tài trợ](https://img.shields.io/badge/♥_tài_trợ-GitHub_Sponsors-ea4aaa.svg)](https://github.com/sponsors/tnfrenzy)

<img src="docs/images/city.webp" alt="TNF Tower: mỗi môi trường là một tầng trong tòa nhà" width="920">

**[▶ Xem video giới thiệu (75 giây, có lời đọc và nhạc nền)](docs/images/tnf-cli-intro.vi.mov)**

</div>

---

**TNF CLI** là app web chạy **cục bộ trên Windows**, điều phối **[Claude Code CLI](https://docs.claude.com/en/docs/claude-code)** (`claude -p`) gốc trên máy của bạn bằng **hạn mức thuê bao claude.ai** (không dùng API Key, không tính phí theo token). Mỗi dự án là một **môi trường** (một tầng trong tòa nhà TNF Tower); mỗi lệnh lập trình chạy trong **git worktree riêng** nên repo chính của bạn luôn sạch.

> Giao diện mặc định là tiếng Việt, có sẵn bản tiếng Anh trong Cài đặt. Một số tài liệu trong `docs/` viết bằng tiếng Việt.

## Mục lục

- [Điểm nổi bật](#điểm-nổi-bật)
- [Giao diện](#giao-diện)
- [Cách hoạt động](#cách-hoạt-động)
- [Chức năng chính](#chức-năng-chính)
- [Cài đặt](#cài-đặt)
- [Cấu hình](#cấu-hình)
- [Dòng lệnh](#dòng-lệnh)
- [Dữ liệu được lưu ở đâu](#dữ-liệu-được-lưu-ở-đâu)
- [Nguyên tắc an toàn](#nguyên-tắc-an-toàn)
- [Bản đồ mã nguồn](#bản-đồ-mã-nguồn)
- [Tài liệu](#tài-liệu)

## Điểm nổi bật

| | |
|---|---|
| **Một câu lệnh, cả đội làm việc** | Gõ yêu cầu bằng tiếng Việt hoặc tiếng Anh; controller chia vai analyst, planner, critic, implementer, qa, debug và theo dõi từng bước. |
| **An toàn với repo thật** | Mỗi run lập trình chạy trong worktree và nhánh `tnf/<môi trường>/<mã run>`; agent được commit nhưng **bị cấm push**, `rm -rf`, `reset --hard`. |
| **Bằng chứng sau mỗi run** | Diff (gộp hoặc song song), kết quả test, verdict của QA, mốc commit, bình luận theo dòng và nút "Tiếp tục từ đây". |
| **Hàng đợi ý tưởng thành task** | Một ý tưởng được chia thành lệnh nhỏ có phụ thuộc, kiểm tra và chạy tuần tự hoặc song song. |
| **Nhiều tài khoản, tự chuyển dự phòng** | Mỗi tài khoản Claude có hồ sơ cô lập (`CLAUDE_CONFIG_DIR`); chạm hạn mức thì chuyển tài khoản khác hoặc hẹn giờ chạy tiếp đúng phiên cũ. |
| **Thấy agent đang làm gì** | Cảnh thành phố và văn phòng 2.5D isometric: mỗi vai là một nhân vật ngồi đúng bàn, có bong bóng thoại và hiệu ứng khi làm việc. |
| **Tiết kiệm token** | Việc cơ học (lint bản chia, quét repo, gộp ghi sự kiện) làm bằng mã, chỉ gọi agent khi cần suy luận. |
| **Rà Repo** | Quét cơ học không tốn token, agent phản biện loại báo động giả, phần sửa đơn giản làm bằng mã trên nhánh riêng. |
| **Dùng từ điện thoại** | Giao diện co theo khung 375 px, qua đường hầm có xác thực (Tailscale). |
| **Minh bạch chi phí** | Token và chi phí hiển thị là **ước tính**, luôn ghi rõ trên giao diện. |

## Giao diện

Giao diện là **một màn hình**: bảng điều khiển bên trái, cảnh thành phố hoặc văn phòng bên phải, mọi chức năng khác mở thành cửa sổ nổi.

**Văn phòng 2.5D.** Bấm một tầng để vào văn phòng. Mỗi lệnh đang chạy có agent của nó ngồi vào bàn trong 4 phòng làm việc; chip ở góc phải cho biết số lệnh, số agent đang làm việc và tên từng vai.

<p align="center"><img src="docs/images/office.webp" alt="Văn phòng 2.5D với các agent đang làm việc" width="920"></p>

**Hàng đợi task.** Mô tả một ý tưởng, hệ thống chia thành các lệnh nhỏ có phụ thuộc; bạn duyệt rồi chạy từng lệnh hoặc chạy tất cả.

<p align="center"><img src="docs/images/queue.webp" alt="Hàng đợi task với ý tưởng và các lệnh" width="920"></p>

<table>
<tr>
<td width="50%"><b>Rà Repo.</b> Chọn việc cần rà: sửa lỗi, code trùng/rác, cấu trúc thư mục, tài liệu, bảo mật.<br><br><img src="docs/images/audit.webp" alt="Cửa sổ Rà Repo"></td>
<td width="50%"><b>Agent đề xuất.</b> Chọn nhóm (tính năng, bảo mật, agent/skill, giao diện, kiểm thử, hiệu năng); mỗi nhóm cho 5 đề xuất.<br><br><img src="docs/images/scout.webp" alt="Cửa sổ Agent đề xuất"></td>
</tr>
<tr>
<td width="50%"><b>Cài đặt.</b> Tài khoản CLI, nhân vật, phím tắt, điều chỉnh, điện thoại, tự động hóa, phát hành, MCP, cấp quyền.<br><br><img src="docs/images/settings.webp" alt="Cửa sổ Cài đặt"></td>
<td width="50%"><b>Lịch sử.</b> Mọi lần chạy kèm chi phí ước tính, lọc theo môi trường và trạng thái.<br><br><img src="docs/images/history.webp" alt="Cửa sổ Lịch sử"></td>
</tr>
</table>

**Điện thoại.** Cùng giao diện, co theo khung hẹp; dùng qua đường hầm có xác thực.

<p align="center"><img src="docs/images/phone.webp" alt="Giao diện trên điện thoại" width="300"></p>

> Ảnh chụp từ chế độ demo (CLI giả, dữ liệu mẫu), không phải dữ liệu thật.

## Cách hoạt động

### Kiến trúc tổng quan

```mermaid
flowchart LR
  U["Người dùng<br/>trình duyệt hoặc điện thoại"] -->|"HTTP và WebSocket<br/>token + kiểm Origin"| S["Server cục bộ<br/>127.0.0.1:4800"]
  subgraph APP["TNF CLI"]
    S --> RM["RunManager<br/>vòng đời run"]
    RM --> Q["Hàng đợi lệnh<br/>ý tưởng thành task"]
    RM --> DB[("SQLite<br/>runs, events, artifacts")]
    RM --> GIT["Git worktree<br/>nhánh tnf/môi-trường/run-id"]
    S --> UI["Giao diện một màn hình<br/>cảnh thành phố và văn phòng"]
  end
  RM -->|"spawn không qua shell<br/>stream-json"| CLI["Claude Code CLI<br/>claude -p"]
  CLI --> AG["Subagent<br/>analyst, planner, critic,<br/>implementer, qa, debug"]
  AG -->|"sửa mã, chạy test, commit"| GIT
```

### Một lệnh đi qua hệ thống thế nào

```mermaid
sequenceDiagram
  actor U as Bạn
  participant UI as Giao diện
  participant S as Server
  participant R as RunManager
  participant G as Git worktree
  participant C as Claude Code CLI
  U->>UI: Ra lệnh bằng một câu
  UI->>S: POST /api/runs (kèm token)
  S->>R: startRun
  R->>R: kiểm tra đăng nhập thuê bao, chọn tài khoản và model
  R->>G: tạo worktree và nhánh riêng
  R->>C: spawn claude -p (prompt qua stdin)
  loop mỗi sự kiện stream-json
    C-->>R: text, tool, agent bắt đầu hoặc xong
    R-->>S: lưu SQLite, phát WebSocket
    S-->>UI: nhân vật ngồi bàn, bong bóng thoại
  end
  C-->>R: kết quả, chi phí ước tính
  R-->>UI: diff, test, verdict QA, commit
  U->>UI: xem, bình luận, gộp nhánh
```

### Vòng đời một run lập trình

```mermaid
flowchart LR
  A["analyst<br/>phân tích"] --> P["planner<br/>kế hoạch và task"]
  P --> C["critic<br/>phản biện"]
  C -->|"cần sửa"| P
  C -->|"đạt"| I["implementer<br/>tối đa 2 task mỗi lượt"]
  I --> QA["qa<br/>test, typecheck, build"]
  QA -->|"PASS"| OK["Commit trên nhánh tnf<br/>diff, test, verdict"]
  QA -->|"FAIL"| D["debug"]
  D --> QA
```

Lệnh nhỏ (cỡ 1) chạy bằng **một agent duy nhất** để đỡ tốn token; lệnh lớn dùng đủ các vai như trên.

### Từ ý tưởng đến mã đã gộp

```mermaid
flowchart TD
  IDEA["Ý tưởng bằng tiếng Việt hoặc tiếng Anh"] --> IV{"Ý tưởng đã chi tiết?"}
  IV -->|"chưa"| Q["Hỏi lại tối đa 5 câu"]
  IV -->|"rồi"| SP
  Q --> SP["Chia thành lệnh nhỏ có phụ thuộc<br/>kèm bản phản biện trong cùng một run"]
  SP --> LINT["Kiểm tra cơ học bằng mã<br/>xung đột tệp, hợp đồng, phụ thuộc, verify"]
  LINT --> AP["Bạn duyệt lệnh"]
  AP --> RUN["Chạy tất cả hoặc chạy song song<br/>mỗi lệnh một worktree"]
  RUN -->|"hết hạn mức"| WAIT["Hẹn tự chạy tiếp<br/>sau khi hạn mức làm mới"]
  WAIT --> RUN
  RUN --> INT["Lệnh tích hợp và rà soát cuối"]
  INT --> CM["Đã commit"]
  CM --> MG["Gộp nhánh vào main"]
```

### Trạng thái của một lệnh trong hàng đợi

```mermaid
stateDiagram-v2
  [*] --> chờ_duyệt
  chờ_duyệt --> đã_duyệt: duyệt
  chờ_duyệt --> bỏ_qua: bỏ qua
  đã_duyệt --> đang_chạy: chạy
  đang_chạy --> đã_commit: có commit hoặc xong sạch
  đang_chạy --> lỗi: run lỗi, hết giờ, bị hủy
  lỗi --> đã_duyệt: chạy lại
  đã_commit --> đã_gộp: gộp nhánh
  đã_gộp --> [*]
```

### Hạn mức, tài khoản và tự chạy tiếp

```mermaid
flowchart TD
  R["Run đang chạy"] --> L{"Chạm hạn mức 5 giờ?"}
  L -->|"không"| OK["Chạy tiếp bình thường"]
  L -->|"có"| N["Ghi cooldown bền của tài khoản"]
  N --> F{"Còn tài khoản dự phòng?"}
  F -->|"có, bật tự chuyển"| SW["Chuyển sang tài khoản khác"]
  F -->|"không"| T["Hẹn giờ theo thời điểm làm mới hạn mức"]
  SW --> R
  T --> RS["Tiếp tục đúng phiên cũ (--resume)"]
  RS --> R
```

## Chức năng chính

### Hàng đợi ý tưởng và task

- Mô tả ý tưởng (tối đa 2.000 ký tự). Agent chia ý tưởng thành tối đa 18 lệnh nhỏ; controller tự thêm lệnh **tích hợp** và **rà soát cuối**.
- Mỗi lệnh có tệp liên quan, phụ thuộc, lệnh kiểm tra (`verify`), tiêu chí nghiệm thu và hợp đồng giữa các lệnh (khung chung).
- Lệnh độc lập chạy song song (giới hạn `queue.maxParallel`), mỗi lệnh một worktree; lệnh phụ thuộc nối tiếp trên nhánh của lệnh trước.
- Có thể tick **"Tự duyệt tất cả và chạy lệnh"** ngay khi chia.
- Lệnh lỗi do xung đột khi gộp nhánh phụ thuộc được vai `debug` gỡ rồi chạy tiếp; bài học từ lệnh lỗi được ghi lại (`lessons.md`) để lần chia sau tránh lặp.
- Autopilot (mặc định tắt) có thể xóa lệnh đã gộp sau N ngày và dọn nhánh theo các điều kiện an toàn.

### Agent đề xuất

Chọn nhóm cần tìm ý tưởng (tính năng, bảo mật, agent/skill, giao diện, kiểm thử và độ tin cậy, hiệu năng). **Mỗi nhóm cho đúng 5 đề xuất** kèm mục tiêu, lý do, phạm vi, rủi ro và độ khó. Agent chỉ đọc repo (và web nếu bạn cho phép), không sửa gì. Bạn duyệt từng đề xuất rồi gửi cho bộ chia ý tưởng.

### Rà Repo

```mermaid
flowchart LR
  S["Quét cơ học<br/>không tốn token"] --> PF["Bộ lọc quy tắc<br/>vendor, fixtures, bản sao do script sinh ra"]
  PF --> CR["Agent phản biện chỉ đọc<br/>giữ hoặc loại từng phát hiện, kèm bằng chứng"]
  CR --> REP["Báo cáo cuối<br/>mục đã loại được nhớ cho lần quét sau"]
  REP --> MECH["Sửa cơ học bằng mã<br/>nhánh riêng, không dùng agent"]
  REP --> Q["Phần còn lại thành lệnh Hàng đợi<br/>chạy trong worktree, chờ bạn duyệt"]
```

Chọn 5 nhóm việc: sửa lỗi, code trùng/rác, cấu trúc thư mục, tài liệu (CLAUDE.md, AGENTS.md, README, HANDOVER), bảo mật (khóa viết thẳng trong mã, tệp nhạy cảm bị git theo dõi, mẫu mã rủi ro, `.gitignore` thiếu). Giá trị bí mật **không bao giờ** được in hay chép vào báo cáo. Có danh sách bỏ qua (`.audit-ignore` trong repo hoặc nút "Bỏ qua từ nay") và so sánh với lần quét trước.

### Văn phòng và cảnh thành phố

- Cảnh thành phố hiện các tòa nhà: TNF Tower (mỗi môi trường một tầng), Xưởng Mẫu 3D, Xưởng Video, Huấn luyện AI, Cổng API.
- Văn phòng 2.5D có 4 phòng làm việc, đủ bàn cho 4 lệnh chạy song song; khi hết bàn, agent đứng chờ ở dải chờ của phòng.
- Chip trạng thái và dòng "Tầng đang xem" cho biết số lệnh, số agent và tên từng vai đang làm việc.
- Thanh bên thu gọn được thành cột icon, có chế độ toàn cảnh (nút ⛶, `Esc` để thoát).

### Tài khoản, hạn mức và model

- Thêm nhiều tài khoản Claude Code (mỗi tài khoản một `CLAUDE_CONFIG_DIR` riêng), phân bổ tài khoản và model theo từng vai (Lập trình, Ý tưởng, Xưởng 3D).
- Cooldown hạn mức lưu bền trong `cli-accounts.json`; có thể tự chuyển dự phòng hoặc hẹn giờ chạy tiếp.
- Chỉ dùng đăng nhập thuê bao qua CLI. App chạy `claude auth status` (kết quả nhớ 60 giây) và từ chối chạy nếu phát hiện chế độ tính phí API.

### Phát hiện run kẹt và an toàn khi chạy

- Run không tiến triển hoặc lặp công cụ bị gắn huy hiệu; có nút Dừng hoặc Bỏ qua và webhook `run.stall`.
- Quyền công cụ theo môi trường (cấp quyền trong Cài đặt) và danh sách lệnh được phép riêng cho từng dự án.

### Thư viện vai và skill

Lưu phiên bản và khôi phục vai/skill, ca thử hồi quy cho từng vai (chạy thử `claude -p` chỉ đọc), bảng hiệu quả từng vai qua các run. Skill trong Thư viện có thể nạp **theo nhu cầu** (tùy chọn): agent chỉ nhận tên và mô tả, đọc thân skill khi cần.

### Xưởng dựng 3D

Agent dựng mẫu 3D bằng CadQuery, render bằng Blender, kiểm tra glTF, xuất `STEP`, `GLB`, `USDZ`. Xem [docs/DESIGN-3D.md](docs/DESIGN-3D.md).

### Xưởng dựng video

> **Thử nghiệm:** tòa nhà thứ 5 trong cảnh thành phố; tính năng còn thiếu và có thể thay đổi.

Bạn mô tả video cần làm; vai `video-coder` (Claude) viết mã một trang hoạt hình theo thư viện chuyển động và mẫu phong cách của dự án, app dựng bản nháp, chụp bảng khung để tự kiểm, rồi dựng bản cuối.

- **Cách dựng:** trang HTML/JS do Claude viết chạy trong Edge/Chrome headless; bộ render tua từng khung, chụp ảnh rồi ghép thành MP4 bằng ffmpeg.
- **An toàn:** agent chỉ đọc và ghi trong thư mục dự án video (Read, Grep, Glob, Write, Edit); không có Bash, không có mạng. Trang do Claude viết bị chặn mạng ở bộ render.
- Cần [ffmpeg](https://ffmpeg.org/) (trong PATH hoặc khai ở Cài đặt) và trình duyệt Edge hoặc Chrome. Thư viện chuyển động ở `config/codevideo/`, xem `config/codevideo/MOTION.md`.

### Công cụ ngoài và tự động hóa

Kết nối MCP và cấp quyền theo môi trường; Xem trước giao diện bằng ảnh chụp; webhook, Autopilot và đồng bộ tệp bị gitignore (ví dụ `.env`) vào worktree cùng lệnh setup có giới hạn thời gian ([docs/WORKTREE-SETUP.md](docs/WORKTREE-SETUP.md)). Tòa Cổng API cho phép gắn API chỉ-đọc của riêng bạn thành một tầng trong tòa nhà.

## Cài đặt

### Bằng Setup.exe (khuyên dùng, không cần Node)

1. Tải `TNF-CLI-Setup-<phiên bản>.exe` ở mục **Releases**, chạy. Bộ cài **không cần quyền admin**, cài vào `%LOCALAPPDATA%\TNF\Controller`, có biểu tượng ở khay hệ thống.
2. Máy cần sẵn: **Claude Code CLI đã đăng nhập** bằng tài khoản claude.ai (`claude auth status`), và **Git for Windows** trong PATH.
3. Mở **TNF CLI** từ Start Menu. Muốn thử không tốn hạn mức, chọn lối tắt **chế độ demo**.

Cài đè bản mới vẫn giữ `data\`, `workspace\` và `controller.json`. Trước khi cài đè, hãy **thoát hẳn app** (biểu tượng khay, chọn Thoát), rồi mở lại và nhấn Ctrl+F5.

### Chạy từ mã nguồn

Yêu cầu: Windows, Node.js ≥ 22.5, Git for Windows, Claude Code CLI đã đăng nhập thuê bao claude.ai (không đặt `ANTHROPIC_API_KEY`).

```powershell
git clone https://github.com/tnfrenzy/tnf-cli.git
cd tnf-cli
npm install
.\scripts\start.ps1            # chạy thật
.\scripts\start.ps1 -Demo      # CLI giả, phát lại fixture, không tốn token
```

Server in một địa chỉ dạng `http://127.0.0.1:4800/#token=...`, hãy mở đúng địa chỉ đó (token chỉ in một lần).

### Dựng bộ cài

```powershell
npm run package      # build\app\
npm run installer    # build\TNF-CLI-Setup-<phiên bản>.exe (cần Inno Setup 6)
```

## Cấu hình

Cấu hình nằm ở `config/controller.json` (bản cài giữ nguyên tệp này khi nâng cấp). Các nhóm thường chỉnh:

| Khóa | Ý nghĩa |
|---|---|
| `defaults.model`, `defaults.maxTurns`, `defaults.maxBudgetUsd` | Model và trần mặc định của một run |
| `limits.*` | Trần tối đa cho lượt, ngân sách và số lần gọi vai |
| `queue.maxParallel` | Số lệnh lập trình chạy song song (cũng chỉnh được trong giao diện) |
| `queue.splitter.*` | Chia ý tưởng: `webSearch`, `interview`, `critic`, `autoIntegrate`, `singleRun`, `lint` |
| `queue.smallSingleAgent`, `queue.skipCleanReview` | Tiết kiệm token: lệnh nhỏ chạy một agent, bỏ rà soát cuối khi tích hợp sạch |
| `queue.integratePreflight` | Chạy typecheck, test, build bằng mã trước lệnh tích hợp (mặc định tắt) |
| `queue.scopeGuard.enabled`, `queue.lessons.enabled`, `queue.replan.enabled` | Giữ lệnh có thể xung đột, ghi bài học, kế hoạch lại khi lệnh lỗi |
| `ideaAgents.*` | Model và trần chi phí của các agent ý tưởng (đề xuất, chia, phản biện) |
| `server.allowedOrigins` | Origin được phép khi dùng qua đường hầm (điện thoại) |
| `librarySkillMode` | Nạp skill Thư viện nguyên văn hoặc theo nhu cầu |

Phần lớn thiết lập cũng đổi được ở **Cài đặt** trong giao diện.

## Dòng lệnh

```powershell
npm run tnf -- status                               # đăng nhập và billing guard
npm run tnf -- accounts list                        # danh sách tài khoản Claude Code CLI
npm run tnf -- accounts add "Work"                  # thêm tài khoản Claude cô lập hồ sơ riêng
npm run tnf -- run "Thêm lệnh tnf version" --project controller
npm run tnf -- projects add controller --repo D:\code\repo --base main
npm run tnf -- list                                 # lịch sử các lần chạy
npm run typecheck                                   # kiểm tra TypeScript (server và giao diện)
npm run test:fast                                   # bộ test nhanh (accounts, stream, i18n, release)
npm test                                            # toàn bộ test suite, không gọi CLI thật
npm run privacy:scan                                # quét lộ dữ liệu cá nhân hoặc khóa bí mật
```

## Dữ liệu được lưu ở đâu

```
%LOCALAPPDATA%\TNF\Controller\            (bản cài)  hoặc  thư mục dự án (chạy từ mã nguồn)
├── app\        mã chương trình (bị thay khi nâng cấp)
├── data\       controller.db (SQLite), controller.token, cli-accounts.json, projects\<môi trường>\queue.json, audits\
└── workspace\  worktrees\ (mã đang làm), runs\ (stream và tệp của từng run), nm-cache\
```

Không có dữ liệu nào rời khỏi máy trừ các lệnh gọi `claude` bằng tài khoản của bạn. Thư mục `data\` không bao giờ được commit.

## Nguyên tắc an toàn

- Server chỉ lắng nghe `127.0.0.1`; mọi API và WebSocket cần token và được kiểm `Origin`/`Host`.
- Chạy ở chế độ thuê bao Claude Code: xóa `ANTHROPIC_API_KEY`, không bao giờ dùng `--bare` hay `--dangerously-skip-permissions`.
- Spawn `claude` không qua shell; không sửa `~/.claude/settings.json`, không cài hook toàn cục.
- Agent lập trình chỉ làm việc trong worktree; bị cấm push, `rm -rf`, `reset --hard`, đổi sang nhánh khác.
- Nội dung lấy từ web là dữ liệu không tin cậy, agent không làm theo chỉ dẫn nằm trong đó.
- Cấp quyền theo môi trường là **rào chắn cho agent hợp tác, không phải hộp cát bảo mật**.

## Bản đồ mã nguồn

| Thư mục | Nội dung |
|---|---|
| `src/core/run/` | Vòng đời run, tài khoản CLI và cooldown, stream parser, billing guard, quyền công cụ |
| `src/core/queue/`, `src/core/ideas/` | Hàng đợi lệnh, chia ý tưởng, phản biện, lint, bài học |
| `src/core/audit/` | Rà Repo: bộ quét, bộ lọc, phản biện, sửa cơ học, báo cáo |
| `src/core/git/` | Worktree, gộp nhánh, dọn nhánh |
| `src/server/` | HTTP và WebSocket, xác thực, các nhóm route |
| `src/cli.ts` | Lệnh `tnf` |
| `ui/src/` | Giao diện React: cảnh thành phố, văn phòng 2.5D, các cửa sổ |
| `config/` | Cấu hình, prompt của các vai, thư viện chuyển động video |
| `tests/` | Hơn 5.000 test (CLI giả, không tốn hạn mức) |

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [Hướng dẫn Agent (AGENTS.md)](AGENTS.md) | Quy tắc cứng, lệnh kiểm thử và bản đồ mã nguồn cho phiên agent mới |
| [Bàn giao (HANDOVER.md)](docs/HANDOVER.md) | Trạng thái hiện tại và các việc mở |
| [Hướng dẫn chi tiết](docs/GUIDE.md) | Cài đặt, cấu hình, điện thoại, thư viện vai, hàng đợi, Blender |
| [Đặc tả](docs/CONTEXT-SPEC-v1.md) | Đặc tả hiệu lực của hệ thống |
| [Hàng đợi và ý tưởng](docs/PLANNER-QUEUE.md) | Cách chia ý tưởng thành task |
| [Tự chạy tiếp khi hết hạn mức](docs/QUOTA-AUTO-RESUME.md) | Thiết kế hẹn giờ và khôi phục |
| [Skill Thư viện theo nhu cầu](docs/library-skills.md) | Nạp skill theo nhu cầu cho từng run |
| [Phát hiện run kẹt](docs/stall-watch.md) | Cách phát hiện và xử lý run kẹt |
| [Xưởng dựng 3D](docs/DESIGN-3D.md) | Agent dựng mẫu 3D và render Blender |
| [Đánh giá vai](docs/ROLE-EVAL.md) | Ca thử hồi quy theo vai và cách lưu điểm |
| [Hiệu quả vai](docs/ROLE-STATS.md) | Bảng hiệu quả từng vai và các gợi ý |
| [Chuẩn bị worktree](docs/WORKTREE-SETUP.md) | Chép tệp bị gitignore và chạy lệnh setup |
| [Ghi chú phát hành](https://github.com/tnfrenzy/tnf-cli/releases) | Thay đổi của từng bản |

## Tài trợ

Dự án do một người duy trì. Nếu app giúp ích cho công việc của bạn, bạn có thể ủng hộ qua **[GitHub Sponsors](https://github.com/sponsors/tnfrenzy)**. Cảm ơn bạn.

## Giấy phép

Apache-2.0, xem [LICENSE](LICENSE) và `NOTICE`. Bản quyền 2026 tnfrenzy. Thư viện bên thứ ba giữ giấy phép riêng của chúng.
