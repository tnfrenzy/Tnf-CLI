import type { NormalizedEvent } from "./events.js";

export interface StallConfig {
  enabled: boolean;
  idleMinutes: number;
  repeatLimit: number;
  longToolMinutes: number;
  autoStop: boolean;
}

export const STALL_LIMITS = {
  idleMinutes: { min: 5, max: 240, def: 20 },
  repeatLimit: { min: 3, max: 50, def: 8 },
  longToolMinutes: { min: 10, max: 360, def: 90 },
} as const;

function clampField(raw: unknown, lim: { min: number; max: number; def: number }): number {
  let n: number;
  if (typeof raw === "number") n = raw;
  else if (typeof raw === "string" && raw.trim() !== "") n = Number(raw);
  else return lim.def;
  if (!Number.isFinite(n)) return lim.def;
  return Math.min(lim.max, Math.max(lim.min, Math.round(n)));
}

export function parseStallConfig(raw: unknown): StallConfig {
  const o: Record<string, unknown> =
    raw !== null && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    enabled: o.enabled !== false,
    idleMinutes: clampField(o.idleMinutes, STALL_LIMITS.idleMinutes),
    repeatLimit: clampField(o.repeatLimit, STALL_LIMITS.repeatLimit),
    longToolMinutes: clampField(o.longToolMinutes, STALL_LIMITS.longToolMinutes),
    autoStop: o.autoStop === true,
  };
}

export type StallReason = "idle" | "repeat";

export interface StallTrackState {
  lastEventAt: number;
  repeats: Record<string, { key: string; tool: string; count: number }>;
  pendingBash: Record<string, number>;
}

export function initialStallTrack(now: number): StallTrackState {
  return { lastEventAt: now, repeats: {}, pendingBash: {} };
}

function stableStringify(v: unknown): string {
  if (v === null || typeof v !== "object") {
    const s = JSON.stringify(v);
    return s === undefined ? "null" : s;
  }
  if (Array.isArray(v)) return "[" + v.map(stableStringify).join(",") + "]";
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(o[k])).join(",") + "}";
}

export function observeStallEvent(state: StallTrackState, ev: NormalizedEvent, ts: number): StallTrackState {
  const repeats = { ...state.repeats };
  const pendingBash = { ...state.pendingBash };
  const next: StallTrackState = { lastEventAt: ts, repeats, pendingBash };
  const agentOf = (id: string | undefined): string => (id ? id : "coordinator");

  if (ev.type === "tool.use") {
    const agentId = agentOf(ev.agent_id);
    const key = ev.tool + "\n" + (ev.input === undefined ? ev.input_summary : stableStringify(ev.input));
    const prev = repeats[agentId];
    repeats[agentId] =
      prev && prev.key === key ? { key, tool: ev.tool, count: prev.count + 1 } : { key, tool: ev.tool, count: 1 };
    if (ev.tool.toLowerCase() === "bash") pendingBash[ev.tool_use_id] = ts;
  } else if (ev.type === "tool.result") {
    delete pendingBash[ev.tool_use_id];
  } else if (ev.type === "agent.finished") {
    delete repeats[agentOf(ev.agent_id)];
  }
  return next;
}

export type StallVerdict =
  | { stalled: false }
  | { stalled: true; reason: StallReason; detail: string; since: number };

export function evaluateStall(state: StallTrackState, now: number, cfg: StallConfig): StallVerdict {
  if (!cfg.enabled) return { stalled: false };

  for (const r of Object.values(state.repeats)) {
    if (r.count > cfg.repeatLimit) {
      return {
        stalled: true,
        reason: "repeat",
        detail: `Công cụ ${r.tool} bị gọi lặp ${r.count} lần với cùng tham số`,
        since: state.lastEventAt,
      };
    }
  }

  const pending = Object.values(state.pendingBash);
  let since = state.lastEventAt;
  let limitMin = cfg.idleMinutes;
  if (pending.length > 0) {
    since = Math.min(...pending);
    limitMin = Math.max(cfg.idleMinutes, cfg.longToolMinutes);
  }
  if (now - since > limitMin * 60000) {
    const mins = Math.floor((now - since) / 60000);
    return { stalled: true, reason: "idle", detail: `Không có hoạt động trong ${mins} phút`, since };
  }
  return { stalled: false };
}
