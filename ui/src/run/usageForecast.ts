import type { UsageForecast } from "../types";

export const DEFAULT_EXPECTED_RUN_MS = 30 * 60 * 1000;

const pad2 = (n: number): string => String(n).padStart(2, "0");

/** 'HH:MM' in local time, 24h, zero-padded. */
export function formatHitTime(iso: string): string {
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** Notice line for the left panel; null hides it. */
export function forecastNotice(
  f: UsageForecast | null | undefined,
  t: { usage_forecast_line: string; usage_forecast_no_hit: string },
): string | null {
  if (!f || f.status !== "ok") return null;
  if (f.willHitBeforeReset && f.hitAt) {
    const time = formatHitTime(f.hitAt);
    return t.usage_forecast_line.replace("{time}", () => time);
  }
  return t.usage_forecast_no_hit;
}

/** True when the limit is forecast to be hit before the run is expected to finish. */
export function shouldWarnBeforeRun(
  f: UsageForecast | null | undefined,
  nowMs: number,
  expectedRunMs?: number | null,
): boolean {
  if (!f || f.status !== "ok" || !f.willHitBeforeReset || !f.hitAt) return false;
  const hit = Date.parse(f.hitAt);
  if (!Number.isFinite(hit)) return false;
  const run = expectedRunMs != null && expectedRunMs > 0 ? expectedRunMs : DEFAULT_EXPECTED_RUN_MS;
  return hit < nowMs + run;
}
