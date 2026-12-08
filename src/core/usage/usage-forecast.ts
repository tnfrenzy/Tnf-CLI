/**
 * Pure forecast of when the open 5-hour block may hit its limit (ESTIMATE only).
 * Burn-rate idea from ccusage (MIT); no code copied. No clock, no I/O: time comes in via nowMs.
 */
export interface ForecastInput {
  nowMs: number;
  block: { start: string; end: string; firstAt: string; total: number } | null;
  minutes: { t: number; tokens: number }[];
  limitTokens: number | null;
  resetAtMs?: number | null;
  windowMin?: number;
  minDataMin?: number;
}

export interface BlockForecast {
  status: "ok" | "no_block" | "insufficient_data" | "no_limit" | "idle";
  tokensPerMin: number | null;
  hitAt: string | null;
  willHitBeforeReset: boolean;
  resetAt: string | null;
  limitTokens: number | null;
  isEstimate: true;
}

export function projectBlockEnd(input: ForecastInput): BlockForecast {
  const { nowMs, block, minutes } = input;
  const limit =
    input.limitTokens != null && input.limitTokens > 0 ? input.limitTokens : null;
  const base: BlockForecast = {
    status: "no_block",
    tokensPerMin: null,
    hitAt: null,
    willHitBeforeReset: false,
    resetAt: null,
    limitTokens: input.limitTokens ?? null,
    isEstimate: true,
  };
  if (!block) return base;

  const iso = (ms: number): string | null =>
    Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  const endMs = Date.parse(block.end);
  const resetMs = input.resetAtMs ?? endMs;
  const withReset = { ...base, resetAt: iso(resetMs) };

  const firstMs = Date.parse(block.firstAt);
  const dataMin = (nowMs - firstMs) / 60000;
  const minData = input.minDataMin ?? 10;
  if (!(dataMin >= minData)) return { ...withReset, status: "insufficient_data" };

  const windowMin = input.windowMin ?? 30;
  const winStart = Math.max(nowMs - windowMin * 60000, firstMs);
  const winMinutes = Math.max((nowMs - winStart) / 60000, 1);
  let recent = 0;
  for (const m of minutes) if (m.t >= winStart && m.t <= nowMs) recent += m.tokens;
  const recentRate = recent / winMinutes;
  const avgRate = block.total / dataMin;
  const tokensPerMin = 0.7 * recentRate + 0.3 * avgRate;

  if (!(tokensPerMin > 0)) return { ...withReset, status: "idle", tokensPerMin };
  if (limit == null) return { ...withReset, status: "no_limit", tokensPerMin };

  const remaining = limit - block.total;
  const hitMs = remaining <= 0 ? nowMs : nowMs + (remaining / tokensPerMin) * 60000;
  return {
    status: "ok",
    tokensPerMin,
    hitAt: iso(hitMs),
    willHitBeforeReset: hitMs < resetMs,
    resetAt: iso(resetMs),
    limitTokens: limit,
    isEstimate: true,
  };
}
