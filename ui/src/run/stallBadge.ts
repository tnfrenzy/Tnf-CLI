// Pure view logic for the "run is stalled" badge. No React, no outside imports.

/** Local type compatible with the server-side RunStallInfo; reason is "idle" | "repeat". */
export type RunStallInfo = {
  reason: "idle" | "repeat";
  detail: string;
  detected_at: number;
  dismissed_at: number | null;
};

export type StallBadgeView = {
  show: boolean;
  reasonKey: "stall.reason.idle" | "stall.reason.repeat" | null;
  minutesAgo: number;
};

const HIDDEN: StallBadgeView = { show: false, reasonKey: null, minutesAgo: 0 };

export function stallBadgeView(
  run: { status: string; stall?: RunStallInfo | null },
  now: number,
): StallBadgeView {
  const stall = run.stall;
  if (run.status !== "running" || !stall || stall.dismissed_at != null) {
    return { ...HIDDEN };
  }
  if (stall.reason !== "idle" && stall.reason !== "repeat") {
    return { ...HIDDEN };
  }
  const raw = Math.max(0, Math.floor((now - stall.detected_at) / 60000));
  const minutesAgo = Number.isFinite(raw) ? raw : 0;
  return { show: true, reasonKey: `stall.reason.${stall.reason}`, minutesAgo };
}
