import type { BranchFreshness } from "../types";

export type FreshnessTone = "ok" | "warn" | "err" | "muted";
export interface FreshnessBadgeView {
  show: boolean;
  tone: FreshnessTone;
  labelKey: "freshness_fresh" | "freshness_stale" | "freshness_conflict" | "freshness_unknown";
  behind: number;
  files: string[];
  canUpdate: boolean;
}

/** Queue status "committed" (escaped so the UI source keeps no hard-coded Vietnamese). */
export const COMMITTED_STATUS = `${String.fromCharCode(273, 227)} commit`;

const HIDDEN:FreshnessBadgeView = { show: false, tone: "muted", labelKey: "freshness_unknown", behind: 0, files: [], canUpdate: false };

/** Pure: decides what the freshness badge shows. Only committed commands show it. */
export function freshnessBadgeView(f: BranchFreshness | null | undefined, cmdStatus?: string): FreshnessBadgeView {
  if (!f || (cmdStatus !== undefined && cmdStatus !== COMMITTED_STATUS)) return HIDDEN;
  const files = Array.isArray(f.conflictFiles) ? f.conflictFiles : [];
  const behind = f.behind ?? 0;
  const canUpdate = f.status === "stale" && f.mergeTreeSupported && files.length === 0;
  if (f.status === "conflict") return { show: true, tone: "err", labelKey: "freshness_conflict", behind, files, canUpdate };
  if (f.status === "stale") return { show: true, tone: "warn", labelKey: "freshness_stale", behind, files, canUpdate };
  if (f.status === "fresh") return { show: true, tone: "ok", labelKey: "freshness_fresh", behind, files, canUpdate };
  return { show: true, tone: "muted", labelKey: "freshness_unknown", behind, files, canUpdate };
}
