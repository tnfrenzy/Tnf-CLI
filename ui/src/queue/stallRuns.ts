import type { RunRecord } from "../types";

// Server status value for a running queue command ("dang chay" with Vietnamese diacritics), kept as escapes.
const RUNNING = [String.fromCharCode(0x111), "ang ch", String.fromCharCode(0x1ea1), "y"].join("");

/** Run ids of queue commands that are running and have a run, de-duplicated, in order. */
export function selectRunningRunIds(commands: Array<{ status: string; runId: string | null }>): string[] {
  const out: string[] = [];
  for (const c of commands) {
    if (c.status === RUNNING && c.runId && !out.includes(c.runId)) out.push(c.runId);
  }
  return out;
}

/** Map runId to run, keeping only runs whose id is in `ids`. */
export function matchRunsById(runs: RunRecord[], ids: string[]): Map<string, RunRecord> {
  const wanted = new Set(ids);
  const m = new Map<string, RunRecord>();
  for (const r of runs) if (wanted.has(r.id)) m.set(r.id, r);
  return m;
}
