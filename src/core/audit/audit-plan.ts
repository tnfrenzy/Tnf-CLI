/**
 * Turns an audit report into queue commands. Each command runs in its own worktree (the queue's normal path), so the
 * main repo stays clean. `low` commands may be approved and started automatically; `medium` and `high` always wait
 * for the user. The restructure command only writes a plan: it never moves files.
 */
import type { AuditFinding, AuditMode, AuditPlan, AuditReport, PlannedCommand, RiskTier } from "./audit-types.js";

export type TaskKey = "docs-sync" | "fix-bugs" | "restructure-plan" | "security-review" | "report";
export const TASK_KEYS: readonly TaskKey[] = ["docs-sync", "fix-bugs", "restructure-plan", "security-review", "report"];

export const MAX_REPORT_IN_BODY = 9000;

const RULES = [
  "Quy tắc chung (bắt buộc):",
  "- Làm trong worktree này; không đụng thư mục dữ liệu (data/), tệp bí mật (.env, *.token, khóa), không cài gói toàn cục, không đẩy lên remote.",
  "- Tìm tham chiếu (grep, import, script, tài liệu, cấu hình) trước khi xóa hay đổi tên bất cứ thứ gì. Nếu còn nghi ngờ thì giữ lại và ghi vào mục Bỏ qua của báo cáo cuối.",
  "- Mỗi nhóm thay đổi một commit nhỏ, thông điệp commit tiếng Anh. Không thêm tính năng, không sửa chỗ không thuộc danh sách.",
  "- Chạy lệnh kiểm tra trước khi commit. Nếu đỏ vì thay đổi của mình thì hoàn tác phần đó.",
  "- Cuối cùng báo cáo ngắn: đã làm gì, bỏ qua gì và vì sao.",
].join("\n");

const list = (label: string, items: readonly string[], cap = 40): string =>
  items.length ? `${label}\n${items.slice(0, cap).map((i) => `- ${i}`).join("\n")}${items.length > cap ? `\n- ... và ${items.length - cap} mục nữa` : ""}` : "";

const short = (reportId: string): string => `rr-${reportId.replace("-", "").slice(2)}`;

function detailBlock(f: AuditFinding): string {
  return [`## ${f.title}`, f.detail, list("Tệp:", f.files), list("Bằng chứng:", f.evidence)].filter(Boolean).join("\n");
}

/** Replace what the queue's safety check refuses, so a report can always be embedded in a command body. */
export function neutralize(text: string): string {
  return text
    .replace(/git\s+push/gi, "git [đã ẩn]")
    .replace(/rm\s+-(?:rf|fr)/gi, "rm [đã ẩn]")
    .replace(/--dangerously-skip-permissions/gi, "[đã ẩn]")
    .replace(/bypassPermissions/gi, "[đã ẩn]")
    .replace(/ANTHROPIC_(?:API_KEY|AUTH_TOKEN)/gi, "[đã ẩn]");
}

function cmd(report: AuditReport, key: string, p: Omit<PlannedCommand, "id" | "files" | "findingIds"> & { files?: string[]; findingIds?: string[] }): PlannedCommand {
  const verify = p.verify ?? report.facts.verify ?? undefined;
  return { id: `${short(report.id)}-${key}`, files: p.files ?? [], findingIds: p.findingIds ?? [], ...p, ...(verify ? { verify } : {}), body: neutralize(p.body) };
}

export interface PlanSelection {
  /** Findings to act on (default: all). */
  findingIds?: readonly string[];
  /** Mode-wide tasks (default: the ones of the report's modes, plus the report file). */
  tasks?: readonly TaskKey[];
  /** Markdown of the report, written to docs/audits by the "report" task. */
  reportMarkdown?: string;
}

export function defaultTasks(modes: readonly AuditMode[]): TaskKey[] {
  const t: TaskKey[] = [];
  if (modes.includes("docs")) t.push("docs-sync");
  if (modes.includes("fix")) t.push("fix-bugs");
  if (modes.includes("restructure")) t.push("restructure-plan");
  if (modes.includes("security")) t.push("security-review");
  t.push("report");
  return t;
}

export function planCommands(report: AuditReport, sel: PlanSelection = {}): AuditPlan {
  const chosen = sel.findingIds ? new Set(sel.findingIds) : null;
  const fs = report.findings.filter((f) => !chosen || chosen.has(f.id));
  const tasks = new Set<TaskKey>(sel.tasks ?? defaultTasks(report.modes));
  const by = (c: AuditFinding["category"]) => fs.filter((f) => f.category === c);
  const out: PlannedCommand[] = [];
  const day = new Date(report.createdAt).toISOString().slice(0, 10);

  const imports = by("unused-import");
  if (imports.length) {
    out.push(
      cmd(report, "imports", {
        title: "Gỡ import thừa",
        tier: "low",
        mode: "cleanup",
        files: imports.flatMap((f) => f.files),
        findingIds: imports.map((f) => f.id),
        body: [
          "Gỡ các tên import không còn được dùng trong các tệp dưới đây. Chỉ xóa tên thừa (giữ nguyên import có tác dụng phụ như import \"x\"; giữ import kiểu nếu còn dùng). Nếu một import bị xóa hết tên thì xóa cả dòng, trừ khi nó có tác dụng phụ.",
          imports.map(detailBlock).join("\n\n"),
          "Chạy typecheck và test sau khi sửa.",
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  const docs = [...by("doc-path"), ...by("doc-script")];
  if (docs.length) {
    out.push(
      cmd(report, "doc-fixes", {
        title: "Sửa đường dẫn và lệnh sai trong tài liệu",
        tier: "low",
        mode: "docs",
        files: docs.flatMap((f) => f.files),
        findingIds: docs.map((f) => f.id),
        body: [
          "Các tài liệu dưới đây nhắc đường dẫn hoặc lệnh npm không còn tồn tại. Với mỗi mục: tìm vị trí thật hiện nay (git log, tìm theo tên) rồi sửa lại cho đúng; nếu đã bị xóa hẳn thì xóa dòng đã lỗi thời. Không sửa nội dung khác và không đụng docs/archive/.",
          docs.map(detailBlock).join("\n\n"),
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  const junk = by("junk");
  if (junk.length) {
    out.push(
      cmd(report, "junk", {
        title: "Dọn tệp rác trong git",
        tier: "medium",
        mode: "cleanup",
        files: junk.flatMap((f) => f.files),
        findingIds: junk.map((f) => f.id),
        body: [
          "Gỡ các tệp rác sau khỏi git (git rm) và bổ sung quy tắc tương ứng vào .gitignore nếu chưa có. Với tệp lớn: chỉ báo cáo, không xóa, trừ khi chắc chắn là tệp sinh ra.",
          junk.map(detailBlock).join("\n\n"),
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  // One command per cluster of duplicates: each has its own merge strategy and can be approved on its own.
  by("duplicate").slice(0, 8).forEach((f, i) => {
    out.push(
      cmd(report, `dup-${i + 1}`, {
        title: `Gộp tệp trùng: ${f.title}`.slice(0, 110),
        tier: "medium",
        mode: "cleanup",
        files: f.files,
        findingIds: [f.id],
        body: [
          "Mục tiêu: bỏ phần code/tệp bị lặp nhưng KHÔNG làm hỏng chỗ nào đang dùng chúng. Các tệp dưới đây có nội dung giống hệt nhau. Cách làm hợp lý cho loại này nằm ở mục Chi tiết; mỗi dòng Bằng chứng nêu bản nên giữ (\"giữ\") và các bản trùng.",
          "Làm theo thứ tự: (1) tìm MỌI tham chiếu tới từng bản (code, test, script npm, bộ cài setup.iss, cấu hình đóng gói, tài liệu); (2) chuyển các tham chiếu sang bản giữ lại hoặc thêm bước sao chép lúc build nếu một công cụ ngoài đọc đường dẫn riêng; (3) chỉ khi không còn tham chiếu nào mới xóa bản trùng; (4) chạy lệnh kiểm tra. Nếu không thể gộp an toàn thì giữ nguyên và ghi lý do vào báo cáo cuối.",
          detailBlock(f),
          RULES,
        ].join("\n\n"),
      }),
    );
  });

  const orphans = by("unreferenced");
  if (orphans.length) {
    out.push(
      cmd(report, "unreferenced", {
        title: "Xem xét tệp mã không ai import",
        tier: "medium",
        mode: "cleanup",
        files: orphans.flatMap((f) => f.files),
        findingIds: orphans.map((f) => f.id),
        body: [
          "Các tệp dưới đây không được import ở đâu theo phân tích tĩnh (độ tin cậy thấp). Với từng tệp: tìm tham chiếu động (đường dẫn trong chuỗi, cấu hình, script, tài liệu, nạp theo tên). Chỉ xóa khi chắc chắn không ai dùng; còn lại giữ và ghi lý do.",
          orphans.map(detailBlock).join("\n\n"),
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  const deps = by("unused-dep");
  if (deps.length) {
    out.push(
      cmd(report, "deps", {
        title: "Gỡ gói không dùng trong package.json",
        tier: "medium",
        mode: "cleanup",
        files: ["package.json"],
        findingIds: deps.map((f) => f.id),
        body: [
          "Các gói dưới đây không thấy được dùng trong mã, cấu hình hay script. Với từng gói: kiểm tra có được nạp ngầm không (plugin, preset, peer dependency của gói khác, import động). Chỉ gỡ gói chắc chắn thừa (cập nhật package.json và tệp khóa bằng lệnh của công cụ quản lý gói trong repo), sau đó chạy build và test.",
          deps.map(detailBlock).join("\n\n"),
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  if (tasks.has("docs-sync")) {
    out.push(
      cmd(report, "docs-sync", {
        title: "Cập nhật CLAUDE.md, AGENTS.md và tài liệu bàn giao",
        tier: "low",
        mode: "docs",
        body: [
          "Đối chiếu CLAUDE.md, AGENTS.md (và HANDOVER, README nếu có) với repo thật rồi sửa phần đã lệch: bản đồ mã nguồn (thư mục/tệp chính), lệnh thường dùng (theo package.json), quy tắc đã đổi. Giữ ngắn, giữ ngôn ngữ và giọng văn hiện có; không bịa; không chép lại lịch sử git; không đụng docs/archive/ và docs/audits/.",
          `Dữ kiện đã quét: ${report.facts.trackedFiles} tệp được git theo dõi; scripts: ${report.facts.scripts.slice(0, 30).join(", ") || "không có"}; tài liệu đã quét: ${report.facts.docFiles.slice(0, 20).join(", ") || "không có"}.`,
          "Nếu có tệp nhật ký tiến độ (PROGRESS) thì thêm một mục ngắn ghi ngày và việc đã làm.",
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  if (tasks.has("fix-bugs")) {
    out.push(
      cmd(report, "fix-bugs", {
        title: "Sửa lỗi theo kết quả typecheck và test",
        tier: "medium",
        mode: "fix",
        body: [
          report.facts.verify
            ? `Chạy lệnh kiểm tra của repo: ${report.facts.verify}. Gom các lỗi theo nguyên nhân gốc (một nguyên nhân có thể gây nhiều lỗi). Sửa từng nguyên nhân bằng thay đổi nhỏ nhất, kèm test hồi quy khi hợp lý, mỗi nguyên nhân một commit.`
            : "Repo chưa khai báo typecheck/test trong package.json. Tìm cách kiểm tra hiện có (README, script, thư mục tests), chạy thử, rồi gom lỗi theo nguyên nhân gốc và sửa từng cái bằng thay đổi nhỏ nhất. Nếu không có cách kiểm tra nào, chỉ báo cáo điều đó và dừng.",
          "Một test hỏng chập chờn (lúc qua lúc hỏng, nhất là khi máy tải nặng) thì chạy riêng để xác nhận; nếu qua khi chạy riêng, chỉ ghi vào báo cáo, không sửa bằng cách bỏ test.",
          "Không sửa bằng cách xóa hay nới lỏng test, tắt kiểm tra kiểu, hay thêm any/@ts-ignore.",
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  // ---- Bảo mật: giá trị bí mật không bao giờ được in ra hay chép vào báo cáo ----
  const SECRET_NOTE = "Tuyệt đối KHÔNG in, chép hay ghi giá trị của khóa/token/mật khẩu vào bất kỳ đâu (kể cả commit, báo cáo, nhật ký); chỉ nêu tên tệp, số dòng và loại.";
  const gi = by("gitignore-gap");
  if (gi.length) {
    out.push(
      cmd(report, "gitignore", {
        title: "Bổ sung .gitignore cho tệp nhạy cảm",
        tier: "low",
        mode: "security",
        files: [".gitignore"],
        findingIds: gi.map((f) => f.id),
        body: ["Thêm các dòng còn thiếu vào .gitignore (không xóa dòng nào có sẵn; nếu chưa có tệp thì tạo mới). Sau đó chạy git status để chắc không có tệp quan trọng nào bị ignore nhầm.", gi.map(detailBlock).join("\n\n"), RULES].join("\n\n"),
      }),
    );
  }

  const sens = by("sensitive-file");
  if (sens.length) {
    out.push(
      cmd(report, "sensitive-files", {
        title: "Gỡ tệp nhạy cảm khỏi git theo dõi",
        tier: "medium",
        mode: "security",
        files: sens.flatMap((f) => f.files),
        findingIds: sens.map((f) => f.id),
        body: [
          "Với các tệp dưới đây: chạy git rm --cached -- <tệp> (GIỮ nguyên tệp trên đĩa), thêm đường dẫn vào .gitignore, và nếu hợp lý tạo bản mẫu .example chỉ có tên khóa, không có giá trị thật. Đây là ngoại lệ duy nhất của quy tắc \"không đụng tệp bí mật\": không mở, không đọc nội dung các tệp này.",
          SECRET_NOTE,
          "Vì tệp đã nằm trong lịch sử git, trong báo cáo cuối hãy ghi rõ: mọi bí mật trong các tệp này phải coi là đã lộ và cần được thu hồi/đổi mới (việc của con người), kèm danh sách tên tệp.",
          sens.map(detailBlock).join("\n\n"),
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  const risky = by("risky-code");
  if (risky.length) {
    out.push(
      cmd(report, "risky-code", {
        title: "Xem xét mẫu mã rủi ro bảo mật",
        tier: "medium",
        mode: "security",
        files: risky.flatMap((f) => f.files),
        findingIds: risky.map((f) => f.id),
        body: [
          "Với từng chỗ dưới đây: xác định dữ liệu đầu vào có đến từ bên ngoài (người dùng, mạng, tệp, tham số) hay không. Nếu có, hoặc không chắc: sửa theo gợi ý nhưng giữ nguyên hành vi, kèm test. Nếu đầu vào do chính ứng dụng kiểm soát: thêm một bình luận ngắn nêu lý do và ghi audit-ignore ở cuối dòng để lần quét sau không báo lại. Không đổi chỗ không có trong danh sách.",
          risky.map(detailBlock).join("\n\n"),
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  const secrets = by("secret");
  if (secrets.length) {
    out.push(
      cmd(report, "secrets", {
        title: "Xử lý khóa/token viết thẳng trong mã",
        tier: "high",
        mode: "security",
        files: secrets.flatMap((f) => f.files),
        findingIds: secrets.map((f) => f.id),
        body: [
          "Với mỗi vị trí dưới đây: thay giá trị viết thẳng bằng việc đọc từ biến môi trường hoặc tệp cấu hình nằm ngoài git (thêm tệp đó vào .gitignore); nếu repo có .env.example thì thêm dòng mẫu chỉ có tên, không có giá trị thật. Nếu là giá trị giả trong test thì đổi sang dạng rõ ràng là giả (ví dụ token-gia-xxxx). Không viết lại lịch sử git.",
          SECRET_NOTE,
          `Ghi vào docs/audits/${report.id}-secrets-checklist.md: danh sách vị trí (tệp:dòng, loại) và các bước thu hồi dành cho con người: vào nơi cấp khóa để thu hồi, tạo khóa mới, cập nhật nơi đang dùng, cân nhắc xóa khỏi lịch sử git sau khi đã thu hồi. Xóa khỏi mã không làm khóa an toàn trở lại.`,
          secrets.map(detailBlock).join("\n\n"),
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  if (tasks.has("security-review")) {
    out.push(
      cmd(report, "security-review", {
        title: "Rà bảo mật tổng thể (chỉ đọc và báo cáo)",
        tier: "medium",
        mode: "security",
        body: [
          `Rà bảo mật tổng thể, KHÔNG sửa mã. Làm lần lượt: (1) nếu có tệp khóa phụ thuộc (package-lock.json, pnpm-lock.yaml, yarn.lock): chạy npm audit --omit=dev (hoặc lệnh tương đương) chỉ để đọc, ghi các lỗ hổng mức cao và nghiêm trọng kèm gói và bản sửa; không chạy lệnh tự sửa (không npm audit fix). (2) nếu package.json có script privacy:scan thì chạy nó và ghi kết quả. (3) nếu repo có máy chủ: kiểm tra địa chỉ lắng nghe (chỉ 127.0.0.1?), xác thực, CORS, giới hạn kích thước nội dung nhận vào. (4) ghi tất cả vào docs/audits/${report.id}-security.md, mỗi vấn đề có mức độ, vị trí và đề xuất.`,
          SECRET_NOTE,
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  const structure = by("restructure");
  if (tasks.has("restructure-plan")) {
    out.push(
      cmd(report, "restructure-plan", {
        title: "Lập kế hoạch cấu trúc lại thư mục (chỉ kế hoạch)",
        tier: "high",
        mode: "restructure",
        files: structure.flatMap((f) => f.files),
        findingIds: structure.map((f) => f.id),
        body: [
          `CHỈ lập kế hoạch, KHÔNG di chuyển hay đổi tên bất kỳ tệp nào. Ghi kế hoạch vào docs/audits/${report.id}-restructure-plan.md gồm: cây thư mục hiện tại (rút gọn), cây đề xuất, bảng di chuyển (từ → tới), các import/đường dẫn/script/bộ cài/CI phải sửa theo, thứ tự thực hiện thành các bước nhỏ mỗi bước giữ build xanh, rủi ro và cách hoàn tác.`,
          structure.length ? structure.map(detailBlock).join("\n\n") : "Chưa có gợi ý cơ học; hãy tự xem cấu trúc và đề xuất nếu thật sự cần, không thì ghi \"không cần đổi\".",
          RULES,
        ].join("\n\n"),
      }),
    );
  }

  if (tasks.has("report")) {
    const md = (sel.reportMarkdown ?? "").slice(0, MAX_REPORT_IN_BODY);
    out.push(
      cmd(report, "report", {
        title: "Lưu báo cáo Rà Repo vào docs/audits",
        tier: "low",
        mode: "docs",
        files: [`docs/audits/${report.id}.md`],
        body: [
          `Tạo tệp docs/audits/${report.id}.md với đúng nội dung Markdown sau (không sửa, không thêm), rồi commit. Không đụng tệp nào khác. Ngày: ${day}.`,
          "----- BẮT ĐẦU NỘI DUNG -----",
          md || "(báo cáo trống)",
          "----- KẾT THÚC NỘI DUNG -----",
        ].join("\n"),
        verify: `node -e "process.exit(require('fs').existsSync('docs/audits/${report.id}.md')?0:1)"`,
      }),
    );
  }
  return { commands: out };
}

export function tierOf(t: RiskTier): "low" | "review" {
  return t === "low" ? "low" : "review";
}
