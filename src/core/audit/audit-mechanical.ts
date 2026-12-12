/**
 * Repo audit, the low-risk fixes that need NO agent: write the report file, append the missing .gitignore lines and remove
 * unused import names. They used to go through a queue command (an agent run in a worktree, with analyst, QA and so on) even
 * though each is a plain, checkable text edit. `applyMechanical` makes the edits in a fresh git worktree, commits them on a
 * new branch and removes the worktree; the user merges the branch like any other.
 */
import fs from "node:fs";
import path from "node:path";
import { AGENT_GIT_ENV, createWorktreeAsync, runBranchName, runGit, runWorktreePath } from "../git/git.js";
import { unusedImportNames } from "./audit-scan.js";
import { GITIGNORE_WANTED } from "./audit-security.js";
import type { AuditReport } from "./audit-types.js";

export interface TextEdit {
  /** Repo-relative path with `/`. */
  rel: string;
  /** New text from the old one (null = the file does not exist yet); return the same text for "nothing to do". */
  edit: (old: string | null) => string;
  why: string;
}

/**
 * Remove the given names from the import statements of `text`. A name is removed only when it is also reported unused
 * by the same analysis the scan uses, so a stale finding can never delete a live import. Side-effect imports are untouched.
 */
export function removeUnusedImportNames(text: string, names: readonly string[]): { text: string; removed: string[] } {
  const unusedNow = new Set(unusedImportNames(text));
  const want = new Set(names.filter((n) => unusedNow.has(n)));
  const removed: string[] = [];
  if (want.size === 0) return { text, removed };
  const re = /^import\s+(type\s+)?([^"';]*?)\s*from\s*(["'][^"']+["']);?[ \t]*(\r?\n|$)/gm;
  const out = text.replace(re, (whole: string, typeKw: string | undefined, clause: string, source: string, eol: string) => {
    let def: string | null = null;
    let star: string | null = null;
    let named: string[] = [];
    const braces = /\{([^}]*)\}/.exec(clause);
    if (braces) named = braces[1]!.split(",").map((p) => p.trim()).filter(Boolean);
    const rest = clause.replace(/\{[^}]*\}/, "").trim();
    const s = /\*\s+as\s+([\w$]+)/.exec(rest);
    if (s) star = s[1]!;
    const d = /^([\w$]+)\s*(?:,|$)/.exec(rest.replace(/\*\s+as\s+[\w$]+/, "").trim());
    if (d && d[1]) def = d[1];
    const hadDef = def !== null;
    const hadStar = star !== null;
    const localOf = (p: string) => {
      const q = p.replace(/^type\s+/, "");
      const a = /\bas\s+([\w$]+)$/.exec(q);
      return a ? a[1]! : q;
    };
    const keptNamed = named.filter((p) => {
      const local = localOf(p);
      if (want.has(local)) { removed.push(local); return false; }
      return true;
    });
    if (def !== null && want.has(def)) { removed.push(def); def = null; }
    if (star !== null && want.has(star)) { removed.push(star); star = null; }
    const changed = keptNamed.length !== named.length || (hadDef && def === null) || (hadStar && star === null);
    if (!changed) return whole;
    if (def === null && star === null && keptNamed.length === 0) return ""; // the whole statement (and its line) goes
    const parts: string[] = [];
    if (def !== null) parts.push(def);
    if (star !== null) parts.push(`* as ${star}`);
    if (keptNamed.length) parts.push(`{ ${keptNamed.join(", ")} }`);
    return `import ${typeKw ?? ""}${parts.join(", ")} from ${source};${eol}`;
  });
  return { text: out, removed: [...new Set(removed)] };
}

/** Lines of .gitignore still missing, appended after a blank line; the existing lines are never touched. */
export function addGitignoreLines(text: string | null, lines: readonly string[]): string {
  const old = text ?? "";
  const have = new Set(old.split(/\r?\n/).map((l) => l.trim()));
  const add = lines.filter((l) => !have.has(l.trim()));
  if (add.length === 0) return old;
  const nl = old.includes("\r\n") ? "\r\n" : "\n";
  const body = old.endsWith("\n") || old === "" ? old : old + nl;
  return `${body}${old === "" ? "" : nl}${add.join(nl)}${nl}`;
}

/** The edits the report's low-risk findings ask for (pure). */
export function planMechanical(report: AuditReport, markdown: string, findingIds?: readonly string[]): TextEdit[] {
  const chosen = findingIds ? new Set(findingIds) : null;
  const fs_ = report.findings.filter((f) => !chosen || chosen.has(f.id));
  const edits: TextEdit[] = [];
  for (const f of fs_.filter((x) => x.category === "unused-import")) {
    for (const ev of f.evidence) {
      const m = /^(.+?):\s+(.+)$/.exec(ev);
      if (!m) continue;
      const rel = m[1]!.replace(/\\/g, "/");
      const names = m[2]!.split(",").map((s) => s.trim()).filter(Boolean);
      edits.push({ rel, why: `gỡ import thừa: ${names.join(", ")}`, edit: (old) => (old === null ? "" : removeUnusedImportNames(old, names).text) });
    }
  }
  const missing = new Set<string>();
  for (const f of fs_.filter((x) => x.category === "gitignore-gap")) for (const ev of f.evidence) { const m = /^thiếu:\s*(.+)$/.exec(ev); if (m) missing.add(m[1]!.trim()); }
  const lines = GITIGNORE_WANTED.filter((w) => missing.has(w.label)).flatMap((w) => w.line.split("\n"));
  if (lines.length) edits.push({ rel: ".gitignore", why: "bổ sung .gitignore", edit: (old) => addGitignoreLines(old, lines) });
  edits.push({ rel: `docs/audits/${report.id}.md`, why: "lưu báo cáo", edit: () => markdown });
  return edits;
}

export interface MechanicalResult {
  branch: string;
  commit: string;
  files: string[];
  notes: string[];
}

/**
 * Apply the edits in a new worktree, commit as "TNF Agent" and drop the worktree (the branch stays). Returns null when the
 * edits change nothing. Never touches the main working copy.
 */
export async function applyMechanical(o: {
  repoPath: string; baseBranch: string; worktreesDir: string; project: string; id: string; edits: readonly TextEdit[];
}): Promise<MechanicalResult | null> {
  const runId = `audit-${o.id}-mech`;
  const worktreePath = runWorktreePath(o.worktreesDir, o.project, runId);
  const branch = runBranchName(o.project, runId);
  await createWorktreeAsync({ repoPath: o.repoPath, baseBranch: o.baseBranch, worktreePath, branch });
  const notes: string[] = [];
  try {
    for (const e of o.edits) {
      if (e.rel.includes("..") || path.isAbsolute(e.rel)) { notes.push(`bỏ qua đường dẫn không hợp lệ: ${e.rel}`); continue; }
      const file = path.join(worktreePath, e.rel);
      const old = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
      const next = e.edit(old);
      if (old === null && next === "") continue;
      if (next === old) continue;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, next, "utf8");
      notes.push(`${e.rel}: ${e.why}`);
    }
    const env = { ...process.env, ...AGENT_GIT_ENV };
    runGit(worktreePath, ["add", "-A"], env);
    const changed = runGit(worktreePath, ["diff", "--cached", "--name-only"], env).stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (changed.length === 0) return null;
    const c = runGit(worktreePath, ["commit", "-m", `chore(audit): apply ${o.id} low-risk fixes (no agent)`], env);
    if (c.code !== 0) throw new Error(`git commit lỗi: ${c.stderr.trim().slice(0, 200)}`);
    const commit = runGit(worktreePath, ["rev-parse", "HEAD"], env).stdout.trim();
    return { branch, commit, files: changed, notes };
  } finally {
    runGit(o.repoPath, ["worktree", "remove", "--force", worktreePath]);
    // an empty result leaves no branch behind
    const ahead = runGit(o.repoPath, ["rev-list", "--count", `${o.baseBranch}..${branch}`]).stdout.trim();
    if (ahead === "0") runGit(o.repoPath, ["branch", "-D", branch]);
  }
}
