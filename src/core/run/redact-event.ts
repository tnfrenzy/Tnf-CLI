import type { NormalizedEvent } from "./events.js";
import { redactText } from "./redact.js";
import type { RedactHit } from "./redact.js";

const MAX_POSITIONS = 500;

export interface RedactionTally {
  total: number;
  byKind: Record<string, number>;
  /** Số lần redactText báo vượt ngân sách thời gian. */
  budgetExceeded: number;
  /** Tối đa 500 mục; không chứa giá trị gốc. */
  positions: Array<{ kind: string; where: string; start: number }>;
}

interface FieldSpec {
  /** Trường chuỗi che trực tiếp. */
  strs: readonly string[];
  /** Trường che đệ quy mọi chuỗi. */
  deeps: readonly string[];
}

const FIELDS: Record<string, FieldSpec> = {
  "text.delta": { strs: ["text"], deeps: [] },
  "thinking.delta": { strs: ["text"], deeps: [] },
  "text.message": { strs: ["text"], deeps: [] },
  "run.segment": { strs: ["text"], deeps: [] },
  notice: { strs: ["text"], deeps: [] },
  "run.result": { strs: ["text"], deeps: ["permission_denials"] },
  "tool.use": { strs: ["input_summary"], deeps: ["input"] },
  "tool.result": { strs: ["summary"], deeps: [] },
  "agent.finished": { strs: ["summary"], deeps: [] },
  "agent.started": { strs: ["description"], deeps: [] },
  "agent.progress": { strs: ["description"], deeps: [] },
  "permission.denied": { strs: ["reason"], deeps: [] },
  "agent.verdict": { strs: ["note"], deeps: [] },
  "run.error": { strs: ["message"], deeps: [] },
  "api.retry": { strs: ["error"], deeps: [] },
  unknown: { strs: [], deeps: ["raw"] },
};

export class RunRedactor {
  readonly tally: RedactionTally = { total: 0, byKind: {}, budgetExceeded: 0, positions: [] };
  private readonly extraValues: string[] | undefined;
  private readonly budgetMs: number | undefined;

  constructor(opts: { extraValues?: string[] | undefined; budgetMs?: number | undefined } = {}) {
    this.extraValues = opts.extraValues;
    this.budgetMs = opts.budgetMs;
  }

  /** Che một chuỗi và cộng dồn tally. */
  text(s: string, where: string): string {
    const r = redactText(s, {
      ...(this.extraValues ? { extraValues: this.extraValues } : {}),
      ...(this.budgetMs !== undefined ? { budgetMs: this.budgetMs } : {}),
    });
    if (r.budgetExceeded) this.tally.budgetExceeded += 1;
    this.record(r.hits, where);
    return r.text;
  }

  /** Trả bản sao đã che; đúng tham chiếu cũ nếu không có gì đổi. */
  event(ev: NormalizedEvent): NormalizedEvent {
    const spec = FIELDS[ev.type];
    if (!spec) return ev;
    const rec = ev as unknown as Record<string, unknown>;
    let out: Record<string, unknown> | undefined;
    for (const key of spec.strs) {
      const v = rec[key];
      if (typeof v !== "string") continue;
      const r = this.text(v, `${ev.type}.${key}`);
      if (r !== v) {
        out ??= { ...rec };
        out[key] = r;
      }
    }
    for (const key of spec.deeps) {
      const v = rec[key];
      if (v === undefined) continue;
      const r = this.deep(v, `${ev.type}.${key}`);
      if (r !== v) {
        out ??= { ...rec };
        out[key] = r;
      }
    }
    return out ? (out as unknown as NormalizedEvent) : ev;
  }

  /** JSON: che đệ quy mọi chuỗi rồi stringify lại; không phải JSON thì che như văn bản. */
  jsonLine(line: string): string {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      return this.text(line, "jsonLine");
    }
    const r = this.deep(parsed, "jsonLine");
    return r === parsed ? line : JSON.stringify(r);
  }

  private deep(v: unknown, where: string): unknown {
    if (typeof v === "string") return this.text(v, where);
    if (Array.isArray(v)) {
      let out: unknown[] | undefined;
      v.forEach((item, i) => {
        const r = this.deep(item, where);
        if (r !== item) {
          out ??= v.slice();
          out[i] = r;
        }
      });
      return out ?? v;
    }
    if (v !== null && typeof v === "object") {
      const rec = v as Record<string, unknown>;
      let out: Record<string, unknown> | undefined;
      for (const [k, item] of Object.entries(rec)) {
        const r = this.deep(item, where);
        if (r !== item) {
          out ??= { ...rec };
          out[k] = r;
        }
      }
      return out ?? v;
    }
    return v;
  }

  private record(hits: readonly RedactHit[], where: string): void {
    for (const h of hits) {
      this.tally.total += 1;
      this.tally.byKind[h.kind] = (this.tally.byKind[h.kind] ?? 0) + 1;
      if (this.tally.positions.length < MAX_POSITIONS) this.tally.positions.push({ kind: h.kind, where, start: h.start });
    }
  }
}

export function createRunRedactor(opts?: { extraValues?: string[] | undefined; budgetMs?: number | undefined }): RunRedactor {
  return new RunRedactor(opts);
}
