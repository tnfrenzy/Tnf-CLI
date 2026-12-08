/**
 * Security scanners of the repo audit ("Bảo mật"). Mechanical and read-only. A secret's VALUE is never stored or shown:
 * evidence is only `file:line · kind`. Tiers: leaked secrets are high (rotating the key is a human job), tracked
 * sensitive files and risky code are medium (need approval), missing .gitignore lines are low.
 *
 * Marker: a file whose first 1500 characters contain `audit-ignore-file`, or a line containing `audit-ignore`, is skipped
 * (this file lists the patterns it looks for, so it carries the marker itself). @audit-ignore-file
 */
import path from "node:path";
import type { AuditFinding, Confidence } from "./audit-types.js";

interface RepoFileLike {
  rel: string;
  size: number;
}

const LIST_CAP = 40;
const EVIDENCE_CAP = 12;

const skipFile = (text: string): boolean => text.slice(0, 1500).includes("audit-ignore-file");
const skipLine = (line: string): boolean => line.includes("audit-ignore");

function make(f: Omit<AuditFinding, "id">, n: { value: number }): AuditFinding {
  n.value += 1;
  return { id: `${f.category}-${n.value}`, ...f };
}

const ext = (rel: string): string => path.posix.extname(rel).toLowerCase();
const isTestPath = (rel: string): boolean => /(^|\/)(tests?|__tests__|spec|fixtures?|__mocks__|examples?)\//i.test(rel) || /\.(test|spec)\.[cm]?[jt]sx?$/i.test(rel);

// ---------- leaked secrets ----------

interface SecretRule {
  kind: string;
  re: RegExp;
}
const SECRET_RULES: SecretRule[] = [
  { kind: "khóa Anthropic", re: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { kind: "token GitHub", re: /(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/ },
  { kind: "khóa AWS", re: /AKIA[0-9A-Z]{16}/ },
  { kind: "token Slack", re: /xox[baprs]-[A-Za-z0-9-]{10,}/ },
  { kind: "khóa riêng", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { kind: "token Bearer", re: /Bearer\s+[A-Za-z0-9._~+/-]{32,}/ },
  { kind: "khóa Google", re: /AIza[0-9A-Za-z_-]{35}/ },
  { kind: "gán giá trị bí mật", re: /(?:api[_-]?key|secret|token|passwd|password|private[_-]?key)["']?\s*[:=]\s*["'`]([A-Za-z0-9_\-/+=.]{16,})["'`]/i },
];
const PLACEHOLDER = /(x{4,}|\*{3,}|your[_-]|example|changeme|placeholder|dummy|sample|fake|demo|test|<[^>]+>|\$\{|process\.env|os\.environ|getenv|\.\.\.|0{6,})/i;

/** True when a matched assignment is clearly a placeholder, not a real secret. */
export function looksLikePlaceholder(value: string): boolean {
  return PLACEHOLDER.test(value);
}

export interface SecretHit {
  line: number;
  kind: string;
}

/** Secret-like strings in one file's text; values are never returned. */
export function findSecrets(text: string): SecretHit[] {
  const hits: SecretHit[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length && hits.length < 50; i++) {
    const line = lines[i]!;
    if (line.length > 2000 || skipLine(line)) continue;
    for (const rule of SECRET_RULES) {
      const m = rule.re.exec(line);
      if (!m) continue;
      const value = m[1] ?? m[0];
      // A real private key has a base64 body on the next line; a bare marker is a regex, a doc or a fixture.
      if (rule.kind === "khóa riêng" && !/^[A-Za-z0-9+/=]{40,}\s*$/.test(lines[i + 1] ?? "")) continue;
      if (rule.kind === "gán giá trị bí mật" && looksLikePlaceholder(value)) continue;
      if (rule.kind !== "gán giá trị bí mật" && /(example|dummy|fake|xxxx|0000)/i.test(m[0])) continue;
      hits.push({ line: i + 1, kind: rule.kind });
      break;
    }
  }
  return hits;
}

export function secretFindings(texts: ReadonlyMap<string, string>, n: { value: number }): AuditFinding[] {
  const real: string[] = [];
  const maybe: string[] = [];
  for (const [rel, text] of texts) {
    if (/(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(rel) || ext(rel) === ".svg" || skipFile(text)) continue;
    for (const h of findSecrets(text)) {
      // In tests and fixtures a plain `password = "..."` is almost always a fake: only known key formats count there.
      if (isTestPath(rel) && h.kind === "gán giá trị bí mật") continue;
      (isTestPath(rel) ? maybe : real).push(`${rel}:${h.line} · ${h.kind}`);
    }
  }
  const out: AuditFinding[] = [];
  const files = (list: string[]) => [...new Set(list.map((e) => e.split(":")[0]!))].slice(0, LIST_CAP);
  if (real.length) {
    out.push(
      make(
        {
          category: "secret",
          tier: "high",
          confidence: "medium",
          mode: "security",
          title: `${real.length} chỗ có thể là khóa/token/mật khẩu viết thẳng trong mã`,
          detail:
            "Giá trị KHÔNG được in ra. Nếu là khóa thật: thu hồi và tạo khóa mới ở nơi cấp (xóa khỏi mã chưa đủ vì còn trong lịch sử git), rồi đọc từ biến môi trường hoặc tệp cấu hình ngoài git.",
          files: files(real),
          evidence: real.slice(0, EVIDENCE_CAP),
        },
        n,
      ),
    );
  }
  if (maybe.length) {
    out.push(
      make(
        {
          category: "secret",
          tier: "high",
          confidence: "low",
          mode: "security",
          title: `${maybe.length} chỗ giống khóa/token trong test hoặc dữ liệu mẫu`,
          detail: "Thường là giá trị giả. Kiểm tra: nếu là khóa thật thì xử lý như trên; nếu là giá trị giả thì đổi sang dạng rõ là giả (ví dụ token-gia-xxxx) để lần quét sau không báo.",
          files: files(maybe),
          evidence: maybe.slice(0, EVIDENCE_CAP),
        },
        n,
      ),
    );
  }
  return out;
}

// ---------- tracked sensitive files ----------

const SENSITIVE: { re: RegExp; kind: string }[] = [
  { re: /(^|\/)\.env(\.(?!example|sample|template|dist)[\w.-]+)?$/i, kind: "tệp .env" },
  { re: /\.(pem|key|p12|pfx|jks|keystore|kdbx)$/i, kind: "khóa/chứng chỉ" },
  { re: /(^|\/)(id_rsa|id_ed25519|id_ecdsa)(\.pub)?$/i, kind: "khóa SSH" },
  { re: /(^|\/)[\w.-]*\.token$/i, kind: "tệp token" },
  { re: /(^|\/)(credentials|service[-_]?account|client[_-]?secret)[\w.-]*\.json$/i, kind: "tệp thông tin đăng nhập" },
  { re: /(^|\/)\.npmrc$/i, kind: ".npmrc (có thể chứa token)" },
];

export function sensitiveFileFindings(files: readonly RepoFileLike[], texts: ReadonlyMap<string, string>, n: { value: number }): AuditFinding[] {
  const hit: { rel: string; kind: string }[] = [];
  for (const f of files) {
    const rule = SENSITIVE.find((s) => s.re.test(f.rel));
    if (!rule) continue;
    if (rule.kind.startsWith(".npmrc") && !/_authToken|_auth=|:_password/i.test(texts.get(f.rel) ?? "")) continue;
    hit.push({ rel: f.rel, kind: rule.kind });
  }
  if (!hit.length) return [];
  return [
    make(
      {
        category: "sensitive-file",
        tier: "medium",
        confidence: "high",
        mode: "security",
        title: `${hit.length} tệp nhạy cảm đang bị git theo dõi`,
        detail:
          "Gỡ khỏi git (git rm --cached, GIỮ tệp trên đĩa) và thêm vào .gitignore. Nội dung không được in ra. Vì tệp đã nằm trong lịch sử git, hãy coi mọi bí mật trong đó là đã lộ: thu hồi và đổi mới.",
        files: hit.map((h) => h.rel).slice(0, LIST_CAP),
        evidence: hit.slice(0, EVIDENCE_CAP).map((h) => `${h.rel} · ${h.kind}`),
      },
      n,
    ),
  ];
}

// ---------- risky code patterns ----------

interface RiskRule {
  key: string;
  title: string;
  exts: readonly string[];
  re: RegExp;
  confidence: Confidence;
  advice: string;
  /** The rule only applies to files whose text matches this (exec() means child_process only in files that import it). */
  needs?: RegExp;
  /** A line matching this is a harmless use of the pattern (for example innerHTML set to a fixed string). */
  safeLine?: RegExp;
}
const JS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];
const RISK_RULES: RiskRule[] = [
  { key: "eval", title: "Chạy chuỗi như mã (eval, new Function)", exts: JS, re: /((?:^|[=(,;{!&|?:]|\breturn\b|\bawait\b)\s*eval\s*\(|(?<![\w.$])new\s+Function\s*\()/, confidence: "medium", advice: "Thay bằng phân tích dữ liệu (JSON.parse) hoặc bảng tra; không chạy chuỗi từ nguồn ngoài." },
  { key: "shell-true", title: "Chạy lệnh qua shell (shell: true)", exts: JS, re: /\bshell\s*:\s*true\b/, confidence: "medium", advice: "Dùng spawn với mảng đối số và shell: false để không bị chèn lệnh." },
  { key: "exec-concat", title: "Ghép chuỗi vào lệnh exec/execSync", exts: JS, re: /\b(exec|execSync)\s*\(\s*(`[^`]*\$\{|["'][^"']*["']\s*\+)/, needs: /child_process|execa|shelljs/, confidence: "medium", advice: "Truyền đối số riêng cho execFile/spawn thay vì ghép chuỗi lệnh." },
  { key: "inner-html", title: "Chèn HTML thô (innerHTML, dangerouslySetInnerHTML, document.write)", exts: JS, re: /(dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\s*\()/, safeLine: /\.innerHTML\s*=\s*(""|''|"[^"$\\]*"|'[^'$\\]*'|`[^`$\\]*`)\s*;?\s*(\/\/.*)?$/, confidence: "medium", advice: "Dùng textContent hoặc nút React; nếu bắt buộc chèn HTML thì làm sạch bằng thư viện chuyên dụng." },
  { key: "tls-off", title: "Tắt kiểm tra chứng chỉ TLS", exts: JS, re: /(rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0)/, confidence: "high", advice: "Bỏ tùy chọn này; nếu dùng chứng chỉ tự ký thì thêm CA đó vào danh sách tin cậy." },
  { key: "cors-any", title: "CORS cho mọi nguồn (*)", exts: [...JS, ".py"], re: /Access-Control-Allow-Origin["'`]?\s*[:,]\s*["'`]\*["'`]/i, confidence: "medium", advice: "Chỉ cho phép các origin cụ thể cần dùng." },
  { key: "py-shell", title: "Python: subprocess shell=True / os.system", exts: [".py"], re: /(shell\s*=\s*True|\bos\.system\s*\()/, confidence: "medium", advice: "Truyền danh sách đối số cho subprocess.run, không dùng shell." },
  { key: "py-unsafe-load", title: "Python: pickle.loads / yaml.load không an toàn", exts: [".py"], re: /(pickle\.loads?\s*\(|yaml\.load\s*\((?![^)]*Loader\s*=\s*(yaml\.)?SafeLoader))/, confidence: "medium", advice: "Dùng json hoặc yaml.safe_load; không nạp dữ liệu không tin cậy bằng pickle." },
  { key: "ps-iex", title: "PowerShell: Invoke-Expression / tải rồi chạy", exts: [".ps1"], re: /(Invoke-Expression|\biex\b\s*[\(\$]|DownloadString\s*\()/i, confidence: "medium", advice: "Không chạy chuỗi tải về; tải tệp, kiểm tra rồi mới chạy." },
];

export function riskyCodeFindings(texts: ReadonlyMap<string, string>, n: { value: number }): AuditFinding[] {
  const out: AuditFinding[] = [];
  for (const rule of RISK_RULES) {
    const where: string[] = [];
    let count = 0;
    for (const [rel, text] of texts) {
      if (!rule.exts.includes(ext(rel)) || isTestPath(rel) || skipFile(text) || (rule.needs !== undefined && !rule.needs.test(text)) || (/(^|\/)(scripts|tools)\//.test(rel) && rule.key === "shell-true")) continue;
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (lines[i]!.length > 1500 || skipLine(lines[i]!) || !rule.re.test(lines[i]!) || (rule.safeLine !== undefined && rule.safeLine.test(lines[i]!))) continue;
        // A line that only talks about the pattern (a comment or a string in a scanner) is not a use of it.
        if (/^\s*(\/\/|\*|#)/.test(lines[i]!)) continue;
        count++;
        if (where.length < EVIDENCE_CAP) where.push(`${rel}:${i + 1}`);
      }
    }
    if (!count) continue;
    out.push(
      make(
        {
          category: "risky-code",
          tier: "medium",
          confidence: rule.confidence,
          mode: "security",
          title: `${rule.title}: ${count} chỗ`,
          detail: `${rule.advice} Xem từng chỗ: có thể đã an toàn vì đầu vào do chính ứng dụng kiểm soát; chỉ sửa khi thật sự nhận dữ liệu từ ngoài, và giữ nguyên hành vi.`,
          files: [...new Set(where.map((w) => w.split(":")[0]!))].slice(0, LIST_CAP),
          evidence: where,
        },
        n,
      ),
    );
  }
  return out;
}

// ---------- .gitignore gaps ----------

const WANT_IGNORED: { label: string; line: string; test: RegExp; when: (files: readonly RepoFileLike[]) => boolean }[] = [
  { label: "tệp .env", line: ".env", test: /(^|\n)\s*\/?\.env(\*|\.\*)?\s*($|\n)/, when: () => true },
  { label: "node_modules", line: "node_modules/", test: /(^|\n)\s*\/?node_modules\/?\s*($|\n)/, when: (f) => f.some((x) => x.rel === "package.json") },
  { label: "khóa/chứng chỉ", line: "*.pem\n*.key", test: /(^|\n)\s*\*\.(pem|key)\s*($|\n)/, when: () => true },
  { label: "tệp log", line: "*.log", test: /(^|\n)\s*\*\.log\s*($|\n)/, when: () => true },
];
/** The .gitignore entries the scan looks for (label = the evidence text, line = what to append). */
export const GITIGNORE_WANTED = WANT_IGNORED;

export function gitignoreFindings(files: readonly RepoFileLike[], texts: ReadonlyMap<string, string>, n: { value: number }): AuditFinding[] {
  const gi = texts.get(".gitignore");
  if (gi === undefined) {
    return [
      make({ category: "gitignore-gap", tier: "low", confidence: "high", mode: "security", title: "Repo chưa có .gitignore", detail: "Tạo .gitignore với các mục: .env, node_modules/, *.pem, *.key, *.log.", files: [".gitignore"], evidence: ["không có tệp .gitignore ở thư mục gốc"] }, n),
    ];
  }
  const missing = WANT_IGNORED.filter((w) => w.when(files) && !w.test.test(gi));
  if (!missing.length) return [];
  return [
    make(
      {
        category: "gitignore-gap",
        tier: "low",
        confidence: "medium",
        mode: "security",
        title: `.gitignore thiếu ${missing.length} mục nhạy cảm`,
        detail: "Thêm các dòng sau vào .gitignore (không xóa dòng nào có sẵn): " + missing.map((m) => m.line.replace(/\n/g, " ")).join("  "),
        files: [".gitignore"],
        evidence: missing.map((m) => `thiếu: ${m.label}`),
      },
      n,
    ),
  ];
}

export function securityFindings(files: readonly RepoFileLike[], texts: ReadonlyMap<string, string>, n: { value: number }): AuditFinding[] {
  return [...secretFindings(texts, n), ...sensitiveFileFindings(files, texts, n), ...riskyCodeFindings(texts, n), ...gitignoreFindings(files, texts, n)];
}
