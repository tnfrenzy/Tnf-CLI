/** Saves audit reports under `<dataDir>/audits/<project>/<id>.json|.md`. Small, synchronous, no cache. */
import fs from "node:fs";
import path from "node:path";
import type { AuditReport } from "./audit-types.js";

export interface AuditSummary {
  id: string;
  createdAt: number;
  modes: AuditReport["modes"];
  findings: number;
  low: number;
  review: number;
}

const ID_RE = /^\d{8}-\d{6}$/;
const PROJECT_RE = /^[\w.-]{1,60}$/;

export class AuditStore {
  constructor(private readonly dataDir: string) {}

  private dir(project: string): string {
    if (!PROJECT_RE.test(project)) throw new Error("Tên môi trường không hợp lệ.");
    return path.join(this.dataDir, "audits", project);
  }

  save(report: AuditReport, markdown: string): void {
    const d = this.dir(report.project);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, `${report.id}.json`), JSON.stringify(report), "utf8");
    fs.writeFileSync(path.join(d, `${report.id}.md`), markdown, "utf8");
  }

  /** Ignore rules the user added from the audit window (the repo's own `.audit-ignore` is read by the scan itself). */
  getIgnore(project: string): string[] {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(this.dir(project), "ignore.json"), "utf8")) as unknown;
      return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  }

  /** Adds rules (deduplicated, at most 500 kept); returns the whole list. */
  addIgnore(project: string, rules: readonly string[]): string[] {
    const d = this.dir(project);
    const clean = rules.map((r) => r.trim()).filter((r) => r && r.length <= 200 && !r.includes("\n"));
    const all = [...new Set([...this.getIgnore(project), ...clean])].slice(-500);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, "ignore.json"), JSON.stringify(all), "utf8");
    return all;
  }

  /** Findings an earlier critic dismissed, by stable key (category + first files), so a new scan skips them. */
  getDismissed(project: string): Record<string, { title: string; reason: string; at: number }> {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(this.dir(project), "dismissed.json"), "utf8")) as unknown;
      return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, { title: string; reason: string; at: number }>) : {};
    } catch {
      return {};
    }
  }

  /** Remembers dismissals (the newest 1000 kept); returns the whole map. */
  addDismissed(project: string, entries: ReadonlyArray<{ key: string; title: string; reason: string; at: number }>): Record<string, { title: string; reason: string; at: number }> {
    const all = { ...this.getDismissed(project) };
    for (const e of entries) all[e.key.slice(0, 400)] = { title: e.title.slice(0, 200), reason: e.reason.slice(0, 240), at: e.at };
    const keys = Object.keys(all).sort((a, b) => all[a]!.at - all[b]!.at);
    for (const k of keys.slice(0, Math.max(0, keys.length - 1000))) delete all[k];
    const d = this.dir(project);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, "dismissed.json"), JSON.stringify(all), "utf8");
    return all;
  }

  get(project: string, id: string): AuditReport | null {
    if (!ID_RE.test(id)) return null;
    try {
      return JSON.parse(fs.readFileSync(path.join(this.dir(project), `${id}.json`), "utf8")) as AuditReport;
    } catch {
      return null;
    }
  }

  markdown(project: string, id: string): string | null {
    if (!ID_RE.test(id)) return null;
    try {
      return fs.readFileSync(path.join(this.dir(project), `${id}.md`), "utf8");
    } catch {
      return null;
    }
  }

  /** Newest first. */
  list(project: string, limit = 20): AuditSummary[] {
    const dir = this.dir(project); // throws on an invalid name: must not be swallowed below
    let names: string[];
    try {
      names = fs.readdirSync(dir);
    } catch {
      return [];
    }
    const out: AuditSummary[] = [];
    // Only report files (`<id>.json`): the folder also holds ignore.json, which must not take a slot of the limit.
    for (const n of names.filter((x) => /^\d{8}-\d{6}\.json$/.test(x)).sort().reverse().slice(0, limit)) {
      const r = this.get(project, n.slice(0, -5));
      if (r) out.push({ id: r.id, createdAt: r.createdAt, modes: r.modes, findings: r.findings.length, low: r.findings.filter((f) => f.tier === "low").length, review: r.findings.filter((f) => f.tier !== "low").length });
    }
    return out;
  }
}
