/**
 * Mechanical scanners of the repo audit. They cost no tokens: tracked files, import graph, hashes and text patterns.
 * Every finding carries evidence the user can check; the heavy judgement is left to the worktree runs that follow.
 */
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { applyIgnore, isIgnored, parseIgnore } from "./audit-ignore.js";
import { securityFindings } from "./audit-security.js";
import { clusterDupGroups, clusterEvidence, clusterTitle, kb, strategyFor } from "./audit-duplicates.js";
import type { AuditCategory, AuditFinding, AuditMode, AuditReport, Confidence, RepoFacts, RiskTier } from "./audit-types.js";

export const MAX_FILES = 20000;
export const MAX_TEXT_BYTES = 400_000;
const MAX_HASH_BYTES = 5_000_000;
const BIG_FILE_BYTES = 5_000_000;
const LIST_CAP = 40;

const CODE_EXT = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];
const TEXT_EXT = new Set([...CODE_EXT, ".json", ".md", ".mdx", ".css", ".scss", ".html", ".yml", ".yaml", ".toml", ".ps1", ".iss", ".sh", ".py", ".txt", ".cfg", ".ini", ".xml", ".svg"]);

export interface ScanOptions {
  project: string;
  modes: readonly AuditMode[];
  now?: number;
  /** Test hook: use this list instead of `git ls-files`. */
  files?: string[];
  /** Extra ignore rules (one per line format, see audit-ignore.ts), added to the repo's `.audit-ignore`. */
  ignore?: readonly string[];
}

export interface RepoFile {
  rel: string;
  size: number;
}

/** Tracked files (git ls-files, no shell) or, when the folder is not a git repo, a bounded walk that skips the usual junk folders. */
export function listRepoFiles(root: string, skipped: string[]): RepoFile[] {
  const r = spawnSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, shell: false });
  let names: string[];
  if (r.status === 0 && typeof r.stdout === "string") {
    names = r.stdout.split("\0").filter(Boolean);
  } else {
    skipped.push("Không đọc được danh sách tệp từ git; đã duyệt thư mục (bỏ qua node_modules, .git, dist, build).");
    names = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
        if (names.length > MAX_FILES) return;
        if (e.isDirectory()) {
          if (["node_modules", ".git", "dist", "build", "__pycache__", ".venv", "coverage"].includes(e.name)) continue;
          walk(path.posix.join(dir, e.name));
        } else if (e.isFile()) names.push(path.posix.join(dir, e.name));
      }
    };
    walk("");
  }
  if (names.length > MAX_FILES) {
    skipped.push(`Repo có hơn ${MAX_FILES} tệp; chỉ quét ${MAX_FILES} tệp đầu.`);
    names = names.slice(0, MAX_FILES);
  }
  const out: RepoFile[] = [];
  for (const rel of names) {
    try {
      const st = fs.statSync(path.join(root, rel));
      if (st.isFile()) out.push({ rel: rel.replace(/\\/g, "/"), size: st.size });
    } catch {
      /* removed since listing */
    }
  }
  return out;
}

const ext = (rel: string): string => path.posix.extname(rel).toLowerCase();
const isCode = (rel: string): boolean => CODE_EXT.includes(ext(rel));
const isTest = (rel: string): boolean => /(^|\/)(tests?|__tests__|spec)\//i.test(rel) || /\.(test|spec)\.[cm]?[jt]sx?$/i.test(rel);
const isConfig = (rel: string): boolean => /(^|\/)[\w.-]*\.config\.[cm]?[jt]s$/i.test(rel) || /(^|\/)(vite|vitest|tsconfig|eslint|prettier|jest)[\w.-]*$/i.test(rel);

function readText(root: string, f: RepoFile): string | null {
  const dotfile = /(^|\/)\.(gitignore|npmrc|gitattributes|editorconfig|env\.example|audit-ignore)$/.test(f.rel);
  if ((!TEXT_EXT.has(ext(f.rel)) && !dotfile) || f.size > MAX_TEXT_BYTES) return null;
  try {
    return fs.readFileSync(path.join(root, f.rel), "utf8");
  } catch {
    return null;
  }
}

function finding(f: Omit<AuditFinding, "id">, n: { value: number }): AuditFinding {
  n.value += 1;
  return { id: `${f.category}-${n.value}`, ...f };
}

// ---------- junk ----------

interface JunkRule {
  key: string;
  title: string;
  re: RegExp;
}
const JUNK_RULES: JunkRule[] = [
  { key: "backup", title: "Tệp sao lưu/tạm bị git theo dõi (.bak, .orig, .tmp, .swp, .rej, ~)", re: /(\.(bak|orig|tmp|swp|rej)|~)$/i },
  { key: "logs", title: "Tệp log bị git theo dõi", re: /\.log$/i },
  { key: "os", title: "Tệp rác của hệ điều hành (.DS_Store, Thumbs.db, desktop.ini)", re: /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i },
  { key: "build", title: "Thư mục sinh ra khi build/chạy bị git theo dõi (node_modules, dist, build, __pycache__, coverage...)", re: /(^|\/)(node_modules|__pycache__|\.pytest_cache|\.venv|coverage|\.next|\.turbo)\// },
];

export function junkFindings(files: readonly RepoFile[], n: { value: number }): AuditFinding[] {
  const out: AuditFinding[] = [];
  for (const rule of JUNK_RULES) {
    const hit = files.filter((f) => rule.re.test(f.rel)).map((f) => f.rel);
    if (hit.length === 0) continue;
    out.push(
      finding(
        {
          category: "junk",
          tier: "medium",
          confidence: "high",
          mode: "cleanup",
          title: rule.title,
          detail: `${hit.length} tệp. Xóa khỏi git (git rm) và thêm quy tắc vào .gitignore nếu chưa có; kiểm tra không có mã nào đọc các tệp này.`,
          files: hit.slice(0, LIST_CAP),
          evidence: [`${hit.length} tệp khớp mẫu`],
        },
        n,
      ),
    );
  }
  const big = files.filter((f) => f.size > BIG_FILE_BYTES && !/\.(png|jpe?g|webp|gif|mp4|webm|glb|usdz|zip|exe|pdf|mp3|wav|woff2?)$/i.test(f.rel));
  if (big.length) {
    out.push(
      finding(
        {
          category: "junk",
          tier: "medium",
          confidence: "medium",
          mode: "cleanup",
          title: "Tệp lớn (hơn 5 MB) không phải ảnh/video/bộ cài",
          detail: "Tệp dữ liệu lớn làm repo nặng. Cân nhắc đưa ra ngoài repo hoặc dùng Git LFS.",
          files: big.slice(0, LIST_CAP).map((f) => f.rel),
          evidence: big.slice(0, 10).map((f) => `${f.rel}: ${(f.size / 1e6).toFixed(1)} MB`),
        },
        n,
      ),
    );
  }
  return out;
}

// ---------- duplicates ----------

const DUP_SKIP = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|LICENSE[\w.-]*|\.gitkeep|__snapshots__\/.*)$/i;

export function duplicateFindings(root: string, files: readonly RepoFile[], n: { value: number }): AuditFinding[] {
  const bySize = new Map<number, RepoFile[]>();
  for (const f of files) {
    if (f.size < 300 || f.size > MAX_HASH_BYTES || DUP_SKIP.test(f.rel)) continue;
    const list = bySize.get(f.size);
    if (list) list.push(f);
    else bySize.set(f.size, [f]);
  }
  const groups: RepoFile[][] = [];
  for (const same of bySize.values()) {
    if (same.length < 2) continue;
    const byHash = new Map<string, RepoFile[]>();
    for (const f of same) {
      let h: string;
      try {
        h = createHash("sha256").update(fs.readFileSync(path.join(root, f.rel))).digest("hex");
      } catch {
        continue;
      }
      const g = byHash.get(h);
      if (g) g.push(f);
      else byHash.set(h, [f]);
    }
    for (const g of byHash.values()) if (g.length > 1) groups.push(g);
  }
  if (groups.length === 0) return [];
  const clusters = clusterDupGroups(groups.map((g) => ({ size: g[0]!.size, rels: g.map((f) => f.rel) })));
  return clusters.slice(0, 12).map((c) =>
    finding(
      {
        category: "duplicate",
        tier: "medium",
        confidence: "high",
        mode: "cleanup",
        title: clusterTitle(c),
        detail: `${strategyFor(c.kind)} Dung lượng thừa nếu gộp: ${kb(c.wasted)}.`,
        files: c.groups.flatMap((g) => g.rels).slice(0, LIST_CAP),
        evidence: clusterEvidence(c),
      },
      n,
    ),
  );
}

// ---------- imports: graph, unreferenced files, unused imports ----------

const IMPORT_SPEC_RE = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)["']([^"']+)["']/g;

export function importSpecifiers(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(IMPORT_SPEC_RE)) out.push(m[1]!);
  return out;
}

/** Resolve a relative specifier from `fromRel` to a tracked file (handles .js → .ts, extensionless and index files). */
export function resolveImport(fromRel: string, spec: string, tracked: ReadonlySet<string>): string | null {
  if (!spec.startsWith(".")) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), spec));
  const stem = base.replace(/\.(m|c)?jsx?$/i, "");
  const cands = [base, ...CODE_EXT.map((e) => stem + e), ...CODE_EXT.map((e) => `${base}${e}`), ...CODE_EXT.map((e) => `${base}/index${e}`), `${base}.json`, `${base}.css`];
  return cands.find((c) => tracked.has(c)) ?? null;
}

/** Names imported by one statement that never appear again in the file. `React` is never reported (classic JSX needs it). */
export function unusedImportNames(text: string): string[] {
  const unused: string[] = [];
  const re = /^import\s+(?:type\s+)?([^"';]*?)\s*from\s*["'][^"']+["'];?/gm;
  for (const m of text.matchAll(re)) {
    const clause = m[1] ?? "";
    const rest = text.slice(0, m.index) + text.slice((m.index ?? 0) + m[0].length);
    const names: string[] = [];
    const named = /\{([^}]*)\}/.exec(clause);
    if (named) {
      for (const part of named[1]!.split(",")) {
        const p = part.trim().replace(/^type\s+/, "");
        if (!p) continue;
        const asM = /\bas\s+([\w$]+)$/.exec(p);
        names.push(asM ? asM[1]! : p);
      }
    }
    const def = /^([\w$]+)\s*(?:,|$)/.exec(clause.replace(/\{[^}]*\}/, "").trim());
    if (def && def[1]) names.push(def[1]);
    const star = /\*\s+as\s+([\w$]+)/.exec(clause);
    if (star) names.push(star[1]!);
    for (const name of names) {
      if (!/^[\w$]+$/.test(name) || name === "React") continue;
      if (!new RegExp(`(?<![\\w$])${name.replace(/\$/g, "\\$")}(?![\\w$])`).test(rest)) unused.push(name);
    }
  }
  return [...new Set(unused)];
}

export function importFindings(root: string, files: readonly RepoFile[], texts: ReadonlyMap<string, string>, n: { value: number }): AuditFinding[] {
  const out: AuditFinding[] = [];
  const tracked = new Set(files.map((f) => f.rel));
  const referenced = new Set<string>();
  const nonCodeText = [...texts.entries()].filter(([rel]) => !isCode(rel) || rel.endsWith("package.json")).map(([, t]) => t).join("\n");
  for (const [rel, text] of texts) {
    if (!isCode(rel)) continue;
    for (const spec of importSpecifiers(text)) {
      const hit = resolveImport(rel, spec, tracked);
      if (hit) referenced.add(hit);
    }
  }
  const mentioned = (rel: string): boolean => {
    const base = path.posix.basename(rel);
    const noExt = base.replace(/\.[^.]+$/, "");
    return nonCodeText.includes(rel) || nonCodeText.includes(base) || (noExt.length > 5 && new RegExp(`(?<![\\w-])${noExt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(nonCodeText));
  };
  const orphans = files
    .map((f) => f.rel)
    .filter((rel) => isCode(rel) && !isTest(rel) && !isConfig(rel) && !referenced.has(rel) && !/(^|\/)(index|main|cli|server)\.[cm]?[jt]sx?$/i.test(rel) && !/\.d\.ts$/.test(rel) && !/(^|\/)(scripts|bin)\//.test(rel) && !mentioned(rel));
  if (orphans.length) {
    out.push(
      finding(
        {
          category: "unreferenced",
          tier: "medium",
          confidence: "low",
          mode: "cleanup",
          title: `${orphans.length} tệp mã không được import ở đâu`,
          detail: "Phân tích tĩnh không thấy ai import, không phải test/cấu hình/điểm vào và không được nhắc trong tệp khác. Có thể là mã chết, nhưng mã nạp động có thể bị sót: tìm tham chiếu thủ công trước khi xóa.",
          files: orphans.slice(0, LIST_CAP),
          evidence: ["không có import tương đối nào trỏ tới", "tên tệp không xuất hiện trong tài liệu, cấu hình, script"],
        },
        n,
      ),
    );
  }
  const unusedByFile: { rel: string; names: string[] }[] = [];
  for (const [rel, text] of texts) {
    if (!isCode(rel) || /@ts-nocheck/.test(text.slice(0, 300))) continue;
    const names = unusedImportNames(text);
    if (names.length) unusedByFile.push({ rel, names });
  }
  if (unusedByFile.length) {
    out.push(
      finding(
        {
          category: "unused-import",
          tier: "low",
          confidence: "high",
          mode: "cleanup",
          title: `Import thừa ở ${unusedByFile.length} tệp`,
          detail: "Tên được import nhưng không xuất hiện ở chỗ nào khác trong tệp. Xóa tên thừa (giữ import có tác dụng phụ), chạy typecheck và test.",
          files: unusedByFile.slice(0, LIST_CAP).map((u) => u.rel),
          evidence: unusedByFile.slice(0, 12).map((u) => `${u.rel}: ${u.names.join(", ")}`),
        },
        n,
      ),
    );
  }
  return out;
}

// ---------- unused dependencies ----------

const KEEP_DEPS = /^(@types\/|typescript$|tsx$|vitest$|vite$|@vitejs\/|eslint|prettier|ts-node$|@biomejs\/)/;

export function unusedDepFindings(texts: ReadonlyMap<string, string>, n: { value: number }): AuditFinding[] {
  const pkgText = texts.get("package.json");
  if (!pkgText) return [];
  let pkg: { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; scripts?: Record<string, string> };
  try {
    pkg = JSON.parse(pkgText) as typeof pkg;
  } catch {
    return [];
  }
  const haystack = [...texts.entries()].filter(([rel]) => !/(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(rel) && rel !== "package.json").map(([, t]) => t).join("\n") + "\n" + JSON.stringify(pkg.scripts ?? {});
  const unused: string[] = [];
  for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
    if (KEEP_DEPS.test(name)) continue;
    const esc = name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
    if (!new RegExp(`(?<![\\w@-])${esc}(?![\\w-])`).test(haystack)) unused.push(name);
  }
  if (unused.length === 0) return [];
  return [
    finding(
      {
        category: "unused-dep",
        tier: "medium",
        confidence: "medium",
        mode: "cleanup",
        title: `${unused.length} gói trong package.json không thấy được dùng`,
        detail: "Tên gói không xuất hiện trong mã, cấu hình hay script. Một số gói được nạp ngầm (plugin, preset): kiểm tra rồi mới gỡ, và chạy build/test sau đó.",
        files: ["package.json"],
        evidence: unused.slice(0, LIST_CAP),
      },
      n,
    ),
  ];
}

// ---------- docs drift ----------

const DOC_FILE = /(^|\/)(CLAUDE|AGENTS|GEMINI|README)(\.[\w-]+)?\.md$/i;

export function isScannedDoc(rel: string): boolean {
  if (ext(rel) !== ".md") return false;
  if (/^docs\/(archive|audits)\//.test(rel) || /(^|\/)(CHANGELOG|LICENSE)[\w.-]*$/i.test(rel)) return false;
  return DOC_FILE.test(rel) || rel.startsWith("docs/");
}

/**
 * Records of the past: progress logs, changelogs, plans, specs, results, ideas and everything under docs/superpowers,
 * docs/archive, docs/audits, docs/reviews. Paths in them were right when written, so they are never "fixed".
 */
export function isHistoricalDoc(rel: string): boolean {
  if (/^docs\/(superpowers|archive|audits|reviews)\//.test(rel)) return true;
  return /(PROGRESS|CHANGELOG|HISTORY|RESULTS|RELEASE-NOTES|SPEC|PLAN|IDEAS)/i.test(path.posix.basename(rel));
}

/** Living guidance for people and agents: the strictest checks (bare file names, npm scripts) apply here only. */
export function isGuidanceDoc(rel: string): boolean {
  return DOC_FILE.test(rel) || /^docs\/(HANDOVER|GUIDE|CONTRIBUTING|ARCHITECTURE)\.md$/i.test(rel);
}

/** Repo paths named in backticks (with a slash and no URL/glob/placeholder). */
export function backtickPaths(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/`([^`\n]{3,120})`/g)) {
    let s = m[1]!.trim().replace(/[:#]\d[\d,-]*$/, "").replace(/\(\)$/, "").replace(/[),.;]+$/, "");
    if (/[\s*<>{}$|"'=?!]|:\/\/|^[a-zA-Z]:[\\/]|^[~%@.](?!\.?\/)|\\/.test(s)) continue;
    if (!s.includes("/") && !/^[\w.-]+\.(ts|tsx|js|json|md|ps1|iss|css|html|mjs|py)$/.test(s)) continue;
    if (/^\.?\/?$/.test(s)) continue;
    s = s.replace(/^\.\//, "");
    if (s.startsWith("/") || s.startsWith("..") || s.startsWith("~")) continue;
    out.add(s);
  }
  return [...out];
}

export function docFindings(root: string, files: readonly RepoFile[], texts: ReadonlyMap<string, string>, n: { value: number }): AuditFinding[] {
  const out: AuditFinding[] = [];
  const tracked = new Set(files.map((f) => f.rel));
  const dirs = new Set<string>();
  for (const f of files) for (let d = path.posix.dirname(f.rel); d && d !== "."; d = path.posix.dirname(d)) dirs.add(d);
  let scripts: Record<string, string> = {};
  try {
    scripts = (JSON.parse(texts.get("package.json") ?? "{}") as { scripts?: Record<string, string> }).scripts ?? {};
  } catch {
    /* no scripts */
  }
  // Top-level names and every file name in the repo: a bare `Name.tsx` is fine when any file has that name.
  const top = new Set(files.map((f) => f.rel.split("/")[0]!));
  const baseNames = new Set(files.map((f) => path.posix.basename(f.rel)));
  const dirNames = new Set([...dirs].map((d) => path.posix.basename(d)));
  const gitIgnored = parseIgnore(texts.get(".gitignore") ?? "");
  for (const [rel, text] of texts) {
    if (!isScannedDoc(rel) || isHistoricalDoc(rel)) continue;
    const guidance = isGuidanceDoc(rel);
    const here = path.posix.dirname(rel);
    const missing = backtickPaths(text).filter((p) => {
      const clean = p.replace(/\/$/, "");
      const cands = [clean, path.posix.join(here, clean)];
      if (cands.some((c) => tracked.has(c) || dirs.has(c))) return false;
      if (!clean.includes("/")) {
        // Bare file name: judged only in guidance docs, and only when no file anywhere carries that name.
        // Runtime files the repo ignores on purpose (connections.json, *.log) and folder names are not stale paths either.
        if (!guidance || baseNames.has(clean) || dirNames.has(clean) || isIgnored("doc-path", clean, gitIgnored)) return false;
      } else if (!top.has(clean.split("/")[0]!)) {
        // `tools/list`, `feat/branch`, `system/hook_started`: not a path into this repo.
        return false;
      }
      // Runtime folders and build output are not tracked on purpose.
      if (/^(data|build|node_modules|dist|coverage|\.git|\.claude)(\/|$)/.test(clean)) return false;
      return !cands.some((c) => fs.existsSync(path.join(root, c)));
    });
    if (missing.length) {
      out.push(
        finding(
          {
            category: "doc-path",
            tier: "low",
            confidence: "medium",
            mode: "docs",
            title: `${rel}: ${missing.length} đường dẫn không còn tồn tại`,
            detail: "Đường dẫn trong dấu huyền không có trong repo. Sửa sang đường dẫn đúng hiện nay hoặc xóa dòng đã lỗi thời.",
            files: [rel],
            evidence: missing.slice(0, 12),
          },
          n,
        ),
      );
    }
    const badScripts = new Set<string>();
    for (const m of text.matchAll(/\bnpm run ([\w:.-]+)/g)) {
      const name = m[1]!.replace(/[.:-]+$/, ""); // "npm run verify." at the end of a sentence
      if (name && !(name in scripts)) badScripts.add(name);
    }
    if (guidance && Object.keys(scripts).length && badScripts.size) {
      out.push(
        finding(
          {
            category: "doc-script",
            tier: "low",
            confidence: "high",
            mode: "docs",
            title: `${rel}: ${badScripts.size} lệnh npm run không có trong package.json`,
            detail: "Tài liệu nhắc lệnh không còn tồn tại. Sửa theo scripts hiện có.",
            files: [rel],
            evidence: [...badScripts].slice(0, 12).map((s) => `npm run ${s}`),
          },
          n,
        ),
      );
    }
  }
  return out;
}

// ---------- restructure heuristics (report only) ----------

function nameStyle(base: string): "kebab" | "snake" | "camel" | "pascal" | "other" {
  const stem = base.replace(/\.[^.]+$/, "").replace(/\.(test|spec|d)$/, "");
  if (/^[a-z0-9]+(-[a-z0-9]+)+$/.test(stem)) return "kebab";
  if (/^[a-z0-9]+(_[a-z0-9]+)+$/.test(stem)) return "snake";
  if (/^[a-z][a-z0-9]*([A-Z][a-z0-9]*)+$/.test(stem)) return "camel";
  if (/^[A-Z][a-z0-9]+([A-Z][a-z0-9]*)*$/.test(stem)) return "pascal";
  return "other";
}

export function structureFindings(files: readonly RepoFile[], n: { value: number }): AuditFinding[] {
  const out: AuditFinding[] = [];
  const byDir = new Map<string, string[]>();
  for (const f of files) {
    const d = path.posix.dirname(f.rel);
    const list = byDir.get(d);
    if (list) list.push(f.rel);
    else byDir.set(d, [f.rel]);
  }
  const root = (byDir.get(".") ?? []).filter((r) => !r.startsWith("."));
  if (root.length > 20) {
    out.push(finding({ category: "restructure", tier: "high", confidence: "medium", mode: "restructure", title: `Thư mục gốc có ${root.length} tệp rời`, detail: "Gom cấu hình, tài liệu, script vào thư mục riêng để gốc repo gọn.", files: root.slice(0, LIST_CAP), evidence: [`${root.length} tệp ở gốc (không tính tệp ẩn)`] }, n));
  }
  for (const [dir, list] of byDir) {
    if (dir !== "." && list.length > 40 && !/(^|\/)(tests?|__tests__|fixtures|snapshots|assets|public|docs|locales|i18n)(\/|$)/i.test(dir)) {
      out.push(finding({ category: "restructure", tier: "high", confidence: "low", mode: "restructure", title: `${dir}/ có ${list.length} tệp cùng cấp`, detail: "Thư mục phẳng quá lớn; cân nhắc chia theo chức năng.", files: list.slice(0, LIST_CAP), evidence: [`${list.length} tệp trực tiếp trong ${dir}`] }, n));
    }
    const codeFiles = list.filter(isCode);
    if (codeFiles.length >= 6) {
      const styles = new Map<string, number>();
      for (const r of codeFiles) {
        const s = nameStyle(path.posix.basename(r));
        // PascalCase .tsx/.jsx files are React components: the usual convention next to kebab-case modules, not a clash.
        if (s === "pascal" && /\.[jt]sx$/i.test(r)) continue;
        if (s !== "other") styles.set(s, (styles.get(s) ?? 0) + 1);
      }
      const big = [...styles.entries()].filter(([, c]) => c >= 3);
      if (big.length >= 2) {
        out.push(finding({ category: "restructure", tier: "high", confidence: "low", mode: "restructure", title: `${dir}/ trộn nhiều kiểu đặt tên tệp`, detail: "Thống nhất một kiểu đặt tên (ví dụ kebab-case) trong thư mục này.", files: codeFiles.slice(0, LIST_CAP), evidence: big.map(([s, c]) => `${s}: ${c} tệp`) }, n));
      }
    }
  }
  return out.slice(0, 12);
}

// ---------- facts + entry point ----------

export function detectVerify(scripts: Record<string, string>): string | null {
  const parts: string[] = [];
  if (scripts["typecheck"]) parts.push("npm run typecheck");
  if (scripts["test:fast"]) parts.push("npm run test:fast");
  else if (scripts["test"]) parts.push("npm test");
  return parts.length ? parts.join(" && ") : null;
}

export function scanRepo(root: string, opts: ScanOptions): AuditReport {
  const now = opts.now ?? Date.now();
  const skipped: string[] = [];
  const files = opts.files ? opts.files.map((rel) => ({ rel, size: safeSize(root, rel) })) : listRepoFiles(root, skipped);
  const texts = new Map<string, string>();
  for (const f of files) {
    const t = readText(root, f);
    if (t !== null) texts.set(f.rel, t);
  }
  let scripts: Record<string, string> = {};
  try {
    scripts = (JSON.parse(texts.get("package.json") ?? "{}") as { scripts?: Record<string, string> }).scripts ?? {};
  } catch {
    skipped.push("package.json không đọc được.");
  }
  const n = { value: 0 };
  const want = new Set(opts.modes);
  const findings: AuditFinding[] = [];
  if (want.has("cleanup")) findings.push(...junkFindings(files, n), ...duplicateFindings(root, files, n), ...importFindings(root, files, texts, n), ...unusedDepFindings(texts, n));
  if (want.has("docs")) findings.push(...docFindings(root, files, texts, n));
  if (want.has("restructure")) findings.push(...structureFindings(files, n));
  if (want.has("security")) findings.push(...securityFindings(files, texts, n));
  const rules = parseIgnore([texts.get(".audit-ignore") ?? "", ...(opts.ignore ?? [])].join("\n"));
  const filtered = applyIgnore(findings, rules);
  const notes: string[] = [];
  if (Object.keys(scripts).length) notes.push(`Lệnh kiểm tra của repo: ${detectVerify(scripts) ?? "chưa có typecheck/test trong package.json"}`);
  for (const d of ["data", "build", "node_modules"]) if (files.every((f) => !f.rel.startsWith(`${d}/`))) notes.push(`Thư mục ${d}/ không nằm trong git (dữ liệu chạy/đầu ra), không đụng tới.`);
  const facts: RepoFacts = {
    scripts: Object.keys(scripts),
    verify: detectVerify(scripts),
    docFiles: [...texts.keys()].filter(isScannedDoc),
    trackedFiles: files.length,
    textFilesRead: texts.size,
    notes,
  };
  return { id: reportId(now), project: opts.project, createdAt: now, repoPath: root, modes: [...opts.modes], facts, findings: filtered.kept, skipped, ...(filtered.hidden ? { ignored: filtered.hidden } : {}) };
}

function safeSize(root: string, rel: string): number {
  try {
    return fs.statSync(path.join(root, rel)).size;
  } catch {
    return 0;
  }
}

/** `YYYYMMDD-HHMMSS` in local time: sorts by date and is safe as a file and branch name. */
export function reportId(ts: number): string {
  const d = new Date(ts);
  const p = (v: number, w = 2) => String(v).padStart(w, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export type { AuditCategory, Confidence, RiskTier };
