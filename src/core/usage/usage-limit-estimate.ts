import { resetsMs } from "./quota-baseline.js";
import type { UsageBlock } from "./usage-blocks.js";

export interface LimitEstimateInput {
  blocks: UsageBlock[];
  activeBlock: UsageBlock | null;
  fiveHourPct: number | null;
  fiveHourResetsAt: number | null;
  observedAt: number | null;
  nowMs: number;
}

export interface LimitEstimate {
  tokens: number | null;
  source: "rate_limit" | "max_block" | null;
  resetAtMs: number | null;
}

const MAX_SAMPLE_AGE_MS = 15 * 60 * 1000;

/**
 * Estimate the total tokens that correspond to 100% of the 5-hour limit.
 * NOTE: blocks are computed from local jsonl and may be offset from the server's
 * real window, so the result is only a relative estimate, never an exact quota.
 */
export function estimateLimitTokens(input: LimitEstimateInput): LimitEstimate {
  const { blocks, activeBlock, fiveHourPct, fiveHourResetsAt, observedAt, nowMs } = input;
  const activeTotal = activeBlock?.total ?? 0;

  // Method 1: scale the active block by the server-reported percentage.
  if (
    typeof fiveHourPct === "number" &&
    Number.isFinite(fiveHourPct) &&
    fiveHourPct >= 5 &&
    fiveHourPct <= 100 &&
    observedAt != null &&
    Math.abs(nowMs - observedAt) <= MAX_SAMPLE_AGE_MS &&
    activeTotal > 0
  ) {
    const resetAtMs = fiveHourResetsAt != null ? resetsMs(fiveHourResetsAt) : null;
    if (resetAtMs == null || resetAtMs > nowMs) {
      return { tokens: (activeTotal * 100) / fiveHourPct, source: "rate_limit", resetAtMs };
    }
  }

  // Method 2: the largest previously closed block.
  let max = 0;
  for (const b of blocks) {
    if (b === activeBlock || (activeBlock && b.start === activeBlock.start)) continue;
    if (b.total > max) max = b.total;
  }
  if (max > 0 && max > activeTotal) return { tokens: max, source: "max_block", resetAtMs: null };

  return { tokens: null, source: null, resetAtMs: null };
}
