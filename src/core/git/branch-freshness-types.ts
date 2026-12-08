/** Types and constants for the stale-branch check (no git calls here; see branch-freshness.ts). */

/** fresh = not behind; stale = behind and merges cleanly (or conflicts could not be checked); conflict = merge-tree reports conflicts; unknown = could not check. */
export type FreshnessStatus = "fresh" | "stale" | "conflict" | "unknown";

export const FRESHNESS_STATUSES: readonly FreshnessStatus[] = ["fresh", "stale", "conflict", "unknown"];

export interface BranchFreshness {
  status: FreshnessStatus;
  behind: number | null;
  ahead: number | null;
  conflictFiles: string[];
  baseSha: string | null;
  branchSha: string | null;
  mergeTreeSupported: boolean;
  checkedAt: number;
}

export interface UpdateBranchResult {
  ok: boolean;
  newSha?: string;
  reason?: string;
}

/** Injected into FreshnessWatcher so it can be tested with fakes. */
export interface FreshnessWatcherDeps {
  now(): number;
  projects(): string[];
  resolveBase(project: string): { repoPath: string; base: string; baseSha: string } | null;
  candidates(project: string): { id: string; branch: string; branchSha: string | null; freshness: BranchFreshness | null }[];
  check(o: { repoPath: string; base: string; branch: string }): BranchFreshness;
  save(project: string, id: string, f: BranchFreshness): void;
}

export const FRESHNESS_DEFAULTS: { intervalMs: number; minGapMs: number; maxPerTick: number; maxAgeMs: number } = {
  intervalMs: 60_000,
  minGapMs: 30_000,
  maxPerTick: 5,
  maxAgeMs: 30 * 60_000,
};

const isCount = (v: unknown): boolean => v === null || (typeof v === "number" && Number.isInteger(v) && v >= 0);
const isSha = (v: unknown): boolean => v === null || typeof v === "string";

/** Validates data read back from queue.json (older files may lack the field or hold garbage). */
export function isBranchFreshness(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.status === "string" &&
    (FRESHNESS_STATUSES as readonly string[]).includes(o.status) &&
    isCount(o.behind) &&
    isCount(o.ahead) &&
    Array.isArray(o.conflictFiles) &&
    o.conflictFiles.every((f) => typeof f === "string") &&
    isSha(o.baseSha) &&
    isSha(o.branchSha) &&
    typeof o.mergeTreeSupported === "boolean" &&
    typeof o.checkedAt === "number" &&
    Number.isFinite(o.checkedAt)
  );
}
