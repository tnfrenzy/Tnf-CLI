import type { BranchFreshness } from "../types";

/** Show the freshness badge only for unmerged coding runs that have a branch and a stored freshness result. */
export function shouldShowRunFreshness(
  meta: { kind?: string; branch?: string | null; merged?: boolean | undefined; freshness?: BranchFreshness | null | undefined } | null | undefined,
): boolean {
  if (!meta) return false;
  return meta.kind === "coding" && !!meta.branch && meta.merged === false && meta.freshness != null;
}
