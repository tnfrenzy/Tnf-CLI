import type { NormalizedEvent } from "./events.js";
import type { RunHost } from "./run-host.js";
import type { RunStallInfo } from "./run-store.js";
import {
  evaluateStall,
  initialStallTrack,
  observeStallEvent,
  parseStallConfig,
  type StallConfig,
  type StallTrackState,
} from "./stall-detector.js";
import { redactSecrets } from "../release/redact.js";

export type StallWatchHost = Pick<RunHost, "config" | "store" | "emit" | "emitUpdated"> & {
  appendNotice(runId: string, text: string): void;
  notifyStall(runId: string, info: RunStallInfo): void;
  cancelRun(runId: string): boolean;
};

/** Tracks each run and reports a stall once per transition from "not stalled" to "stalled". */
export class StallWatch {
  private readonly tracks = new Map<string, StallTrackState>();
  private readonly stalls = new Map<string, RunStallInfo>();

  constructor(private readonly host: StallWatchHost) {}

  private cfg(): StallConfig {
    return this.host.config.stallWatch ?? parseStallConfig(undefined);
  }

  observe(runId: string, ev: NormalizedEvent, ts: number): void {
    if (ev.type === "notice" && ev.key === "stall") return;
    const state = observeStallEvent(this.tracks.get(runId) ?? initialStallTrack(ts), ev, ts);
    this.tracks.set(runId, state);
    const cfg = this.cfg();
    const verdict = evaluateStall(state, ts, cfg);
    if (verdict.stalled) {
      if (!this.stalls.has(runId)) this.report(runId, verdict, ts, cfg);
    } else if (this.stalls.has(runId)) {
      this.stalls.delete(runId);
      this.host.store.updateRun(runId, { stall: null });
      this.host.emitUpdated(runId);
    }
  }

  tick(now: number): string[] {
    const reported: string[] = [];
    const cfg = this.cfg();
    for (const [runId, state] of [...this.tracks]) {
      if (this.stalls.has(runId)) continue;
      const verdict = evaluateStall(state, now, cfg);
      if (verdict.stalled) {
        this.report(runId, verdict, now, cfg);
        reported.push(runId);
      }
    }
    return reported;
  }

  dismiss(runId: string, now: number): boolean {
    const cur = this.stalls.get(runId);
    if (!cur || cur.dismissed_at !== null) return false;
    const stall: RunStallInfo = { ...cur, dismissed_at: now };
    this.stalls.set(runId, stall);
    this.tracks.set(runId, initialStallTrack(now));
    this.host.store.updateRun(runId, { stall });
    this.host.emitUpdated(runId);
    return true;
  }

  forget(runId: string): void {
    this.tracks.delete(runId);
    this.stalls.delete(runId);
  }

  private report(
    runId: string,
    verdict: { reason: RunStallInfo["reason"]; detail: string },
    now: number,
    cfg: StallConfig,
  ): void {
    const detail = redactSecrets(verdict.detail).slice(0, 200);
    const stall: RunStallInfo = { reason: verdict.reason, detail, detected_at: now, dismissed_at: null };
    // Set the flag before calling the host so a re-entrant observe cannot report twice.
    this.stalls.set(runId, stall);
    const label = verdict.reason === "idle" ? "không hoạt động" : "lặp lại";
    const text = redactSecrets(`Run có dấu hiệu bị kẹt (${label}): ${detail}`);
    this.host.store.updateRun(runId, { stall });
    this.host.appendNotice(runId, text);
    this.host.emit("run.stall", { run_id: runId, stall });
    this.host.emitUpdated(runId);
    this.host.notifyStall(runId, stall);
    if (cfg.autoStop) this.host.cancelRun(runId);
  }
}
