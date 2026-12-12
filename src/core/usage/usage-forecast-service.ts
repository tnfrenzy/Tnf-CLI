import type { RateLimitSnapshot } from "./quota-baseline.js";
import { scanUsage, type UsageScan } from "./usage-blocks.js";
import { projectBlockEnd, type BlockForecast } from "./usage-forecast.js";
import { estimateLimitTokens } from "./usage-limit-estimate.js";

export type UsageForecastPayload = BlockForecast & { limitSource: "rate_limit" | "max_block" | null };

export interface UsageForecastCacheOptions {
  scan: () => ReturnType<typeof scanUsage>;
  ttlMs?: number;
  now?: () => number;
}

/** Non-blocking cache: get() never awaits a scan; stale/missing results trigger one shared background scan. */
export function createUsageForecastCache(opts: UsageForecastCacheOptions): {
  get(rl: RateLimitSnapshot | null): UsageForecastPayload | null;
  refresh(): Promise<void>;
} {
  const ttlMs = opts.ttlMs ?? 60_000;
  const now = opts.now ?? Date.now;
  let result: UsageScan | null = null;
  let scannedAt = 0;
  let inflight: Promise<void> | null = null;

  const run = (): Promise<void> => {
    if (inflight) return inflight;
    const p = (async () => {
      try {
        result = await opts.scan();
        scannedAt = now();
      } catch {
        result = null;
      }
    })().finally(() => {
      if (inflight === p) inflight = null;
    });
    inflight = p;
    return p;
  };

  return {
    get(rl) {
      try {
        const nowMs = now();
        if (!inflight && (!result || nowMs - scannedAt > ttlMs)) void run();
        if (!result) return null;
        const { blocks, activeBlock, activeMinutes } = result;
        const est = estimateLimitTokens({
          blocks,
          activeBlock,
          fiveHourPct: rl?.five_hour_pct ?? null,
          fiveHourResetsAt: rl?.five_hour_resets_at ?? null,
          observedAt: rl?.observed_at ?? null,
          nowMs,
        });
        let resetAtMs: number | null = null;
        if (activeBlock) {
          const endMs = Date.parse(activeBlock.end);
          const cands = [endMs, est.resetAtMs ?? NaN].filter((x) => Number.isFinite(x));
          resetAtMs = cands.length ? Math.min(...cands) : null;
        }
        const f = projectBlockEnd({ nowMs, block: activeBlock, minutes: activeMinutes, limitTokens: est.tokens, resetAtMs });
        return { ...f, limitSource: est.source };
      } catch {
        return null;
      }
    },
    refresh: run,
  };
}
