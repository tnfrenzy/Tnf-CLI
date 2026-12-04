/**
 * Ignore rules of the repo audit. One rule per line (a `.audit-ignore` file in the repo, or the list the app keeps):
 *   `docs/**`                 ignore every finding about files under docs/
 *   `duplicate:fixtures/**`   ignore only that category for those files
 * `#` starts a comment. A finding is dropped when ALL of its files are ignored; otherwise the ignored files are removed
 * from it and it stays. Pure.
 */
import type { AuditFinding } from "./audit-types.js";

export interface IgnoreRule {
  category: string | null;
  re: RegExp;
  source: string;
}

const CATEGORY_RE = /^([a-z][a-z-]*):(?![\\/])(.+)$/;

/** `**` crosses folders, `*` and `?` stay inside one path segment. A pattern without a slash matches the file name anywhere. */
export function globToRegExp(glob: string): RegExp {
  const g = glob.trim().replace(/\\/g, "/").replace(/^\.\//, "");
  let re = "";
  for (let i = 0; i < g.length; i++) {
    const c = g[i]!;
    if (c === "*") {
      if (g[i + 1] === "*") {
        i++;
        if (g[i + 1] === "/") {
          i++;
          re += "(?:.*/)?";
        } else re += ".*";
      } else re += "[^/]*";
    } else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  const anchored = g.includes("/") ? `^${re}$` : `(?:^|/)${re}$`;
  const dirOk = g.endsWith("/") ? `^${re}.*$` : null;
  return new RegExp(dirOk ?? anchored);
}

export function parseIgnore(text: string): IgnoreRule[] {
  const rules: IgnoreRule[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = CATEGORY_RE.exec(line);
    rules.push(m ? { category: m[1]!, re: globToRegExp(m[2]!), source: line } : { category: null, re: globToRegExp(line), source: line });
  }
  return rules;
}

export function isIgnored(category: string, file: string, rules: readonly IgnoreRule[]): boolean {
  return rules.some((r) => (r.category === null || r.category === category) && r.re.test(file));
}

export function applyIgnore(findings: readonly AuditFinding[], rules: readonly IgnoreRule[]): { kept: AuditFinding[]; hidden: number } {
  if (rules.length === 0) return { kept: [...findings], hidden: 0 };
  const kept: AuditFinding[] = [];
  let hidden = 0;
  for (const f of findings) {
    if (f.files.length === 0) {
      kept.push(f);
      continue;
    }
    const left = f.files.filter((file) => !isIgnored(f.category, file, rules));
    if (left.length === 0) hidden++;
    else kept.push(left.length === f.files.length ? f : { ...f, files: left });
  }
  return { kept, hidden };
}

/** Stable key of a finding across scans (ids restart at 1 each time): category plus its first files. */
export function findingKey(f: Pick<AuditFinding, "category" | "files" | "title">): string {
  return `${f.category}|${[...f.files].sort().slice(0, 5).join(",") || f.title}`;
}

export interface ScanDiff {
  previousId: string;
  added: number;
  resolved: number;
  unchanged: number;
}

export function diffFindings(previousId: string, previous: readonly AuditFinding[], current: readonly AuditFinding[]): ScanDiff {
  const before = new Set(previous.map(findingKey));
  const now = new Set(current.map(findingKey));
  let added = 0;
  let unchanged = 0;
  for (const k of now) (before.has(k) ? unchanged++ : added++);
  let resolved = 0;
  for (const k of before) if (!now.has(k)) resolved++;
  return { previousId, added, resolved, unchanged };
}
