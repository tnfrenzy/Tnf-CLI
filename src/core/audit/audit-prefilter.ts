/**
 * Rule-based pre-filter of the repo audit (no AI). Before the critic agent reads the findings, the cases the earlier
 * reports showed to be harmless are dismissed by rule, with the reason, so the agent sees (and costs) fewer findings:
 *   - duplicates inside a `vendor/` folder (third-party library copies),
 *   - duplicate test data under a `fixtures/` folder (kept apart on purpose, one folder per scenario),
 *   - duplicates that a build script copies itself (the script names every file of the pair and has a copy verb),
 *   - doc paths that are files created at run time (report.md, outputs/, data/).
 * Pure apart from `loadScriptTexts`, which reads the repo's script files once.
 */
import fs from "node:fs";
import path from "node:path";
import type { AuditFinding } from "./audit-types.js";
import type { AuditVerdict } from "./audit-critic.js";

const SCRIPT_DIRS = ["scripts", "installer", ".github"];
const SCRIPT_EXT = /\.(ps1|mjs|cjs|js|ts|iss|yml|yaml|bat|cmd|sh)$/i;
const MAX_SCRIPT_FILES = 120;
const MAX_SCRIPT_BYTES = 200_000;
const COPY_VERB = /(Copy-Item|copyFileSync|cpSync|copyFile\b|\bcopy\b|\bcp\b|robocopy|xcopy|Source:)/i;

/** Text of the repo's build/install/CI scripts (bounded); empty when none exist. */
export function loadScriptTexts(repoPath: string): string[] {
  const out: string[] = [];
  const walk = (dir: string, depth: number) => {
    if (out.length >= MAX_SCRIPT_FILES || depth > 3) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (out.length >= MAX_SCRIPT_FILES) return;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== "node_modules" && e.name !== ".git") walk(p, depth + 1);
      } else if (SCRIPT_EXT.test(e.name)) {
        try {
          if (fs.statSync(p).size <= MAX_SCRIPT_BYTES) out.push(fs.readFileSync(p, "utf8"));
        } catch {
          /* unreadable: skip */
        }
      }
    }
  };
  for (const d of SCRIPT_DIRS) walk(path.join(repoPath, d), 0);
  return out;
}

const seg = (f: string, name: string) => f.replace(/\\/g, "/").split("/").includes(name);
const base = (f: string) => f.replace(/\\/g, "/").split("/").pop() ?? f;

/** Reason when the rules say this finding is harmless, else null. */
export function ruleReason(f: AuditFinding, scriptTexts: readonly string[]): string | null {
  if (f.files.length === 0) return null;
  if (f.category === "duplicate") {
    if (f.files.every((x) => seg(x, "vendor"))) return "Quy tắc tự động: bản sao thư viện bên thứ ba trong thư mục vendor/, không sửa.";
    if (f.files.every((x) => seg(x, "fixtures"))) return "Quy tắc tự động: dữ liệu test trong fixtures/ được tách riêng theo kịch bản có chủ ý.";
    const names = [...new Set(f.files.map(base))];
    // the pair counts as generated when ONE script has a copy verb and names every distinct file name (same-named copies: names it twice)
    const count = (t: string, n: string) => t.split(n).length - 1;
    const generated = scriptTexts.some((t) => COPY_VERB.test(t) && names.every((n) => count(t, n) >= (names.length > 1 ? 1 : 2)));
    if (generated) return "Quy tắc tự động: một script của repo tự sao chép các tệp này (bản sao sinh ra khi build/đóng gói).";
  }
  if (f.category === "doc-path") {
    const paths = f.evidence.map((e) => e.trim());
    const runtime = (p: string) => p === "report.md" || /(^|\/)outputs\//.test(p) || /^data\//.test(p) || /(^|\/)(notes|inbox)\//.test(p);
    if (paths.length > 0 && paths.every(runtime)) return "Quy tắc tự động: đường dẫn là tệp tạo lúc chạy (report.md, outputs/, data/), không có trong repo.";
  }
  return null;
}

/** Verdicts (dismiss + reason) for the findings the rules dismiss; feed them to `applyAuditVerdicts`. */
export function prefilterVerdicts(findings: readonly AuditFinding[], scriptTexts: readonly string[]): AuditVerdict[] {
  const out: AuditVerdict[] = [];
  for (const f of findings) {
    const reason = ruleReason(f, scriptTexts);
    if (reason) out.push({ id: f.id, verdict: "dismiss", reason });
  }
  return out;
}
