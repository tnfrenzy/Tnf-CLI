import type { CliRunner } from "./providers/types.js";
import type { NormalizedEvent, StoredEvent } from "./events.js";
import { applyRateLimit, pickBaseline, resetsMs, type BaseResets } from "../usage/quota-baseline.js";
import type { RunRecord } from "./run-store.js";
import { saveRoleNote } from "./run-artifacts.js";
import type { RunHost } from "./run-host.js";
import { DeltaCoalescer } from "./delta-coalescer.js";

export type EventSinkHost = Pick<RunHost, "store" | "lastRateLimit" | "emit" | "emitUpdated" | "notifyWebhook" | "noteQuotaReset">;

type Coding = { runDir: string; notesWritten: Map<string, number> } | null;

export interface EventSinkOptions {
  /** Merge window for text/thinking deltas (ms). <= 0 or absent: every event is written at once, as before. */
  deltaWindowMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

const TERMINAL = new Set(["run.result", "run.error", "run.cancelled"]);
const UPDATED = new Set(["run.started", "run.result", "run.error", "run.cancelled", "agent.started", "agent.finished", "agent.verdict", "vcs.commit"]);

/**
 * Applies normalized stream events to the store and broadcasts them ("event", "run.updated", "rate.limit"). Neighbouring
 * text/thinking deltas of one agent are merged for a short window (DeltaCoalescer) and written as one batch in one
 * transaction; every other event releases its run's buffer first, so order and content are never lost.
 */
export class RunEventSink {
  /** Reset times of the quota baseline picked when a run started (V14), kept until the run ends. */
  private baseResets = new Map<string, BaseResets>();
  /** Runner of every run that may have buffered events (the timer flush needs it); dropped when the run ends or is flushed. */
  private readonly runners = new Map<string, CliRunner>();
  private readonly coalescer: DeltaCoalescer;

  constructor(private readonly host: EventSinkHost, opts: EventSinkOptions = {}) {
    this.coalescer = new DeltaCoalescer((runId, events) => this.flushBatch(runId, events), {
      windowMs: opts.deltaWindowMs ?? 0,
      ...(opts.setTimer ? { setTimer: opts.setTimer } : {}),
      ...(opts.clearTimer ? { clearTimer: opts.clearTimer } : {}),
    });
  }

  /** Events waiting in the buffers (tests and shutdown checks). */
  get pending(): number {
    return this.coalescer.pending;
  }

  onEvent(runId: string, runner: CliRunner, ev: NormalizedEvent, coding: Coding): void {
    this.runners.set(runId, runner);
    const batch = this.coalescer.offer(runId, ev);
    if (batch.length === 0) return;
    if (TERMINAL.has(ev.type)) this.runners.delete(runId);
    this.writeBatch(runId, runner, batch, coding);
  }

  /** Write what is buffered for one run now (run exit, a notice that must not overtake the text, tests). */
  flush(runId: string): void {
    const events = this.coalescer.flush(runId);
    const runner = this.runners.get(runId);
    this.runners.delete(runId);
    if (events.length > 0 && runner) this.writeBatch(runId, runner, events, null);
    else if (events.length > 0) this.host.store.appendEvents(runId, events);
  }

  /** Write every run's buffer (server shutdown). A DB that is already closed is not an error. */
  flushAll(): void {
    for (const [runId, events] of this.coalescer.flushAll()) this.flushBatch(runId, events);
  }

  /** The coalescer's timer fired (or a shutdown flush): persist the batch through the same path, never logging text. */
  private flushBatch(runId: string, events: NormalizedEvent[]): void {
    const runner = this.runners.get(runId);
    this.runners.delete(runId);
    try {
      if (runner) this.writeBatch(runId, runner, events, null);
      else this.host.store.appendEvents(runId, events);
    } catch (e) {
      if ((e as { code?: string })?.code === "ERR_INVALID_STATE") return; // DB closed (server shutting down)
      throw e;
    }
  }

  private writeBatch(runId: string, runner: CliRunner, batch: NormalizedEvent[], coding: Coding): void {
    const stored: StoredEvent[] = this.host.store.appendEvents(runId, batch);
    // Many usage.update in one batch cause ONE updateRun, at the position of the last one (a later run.result still overwrites it, as before).
    let lastUsage = -1;
    batch.forEach((e, i) => { if (e.type === "usage.update") lastUsage = i; });
    batch.forEach((ev, i) => this.applyEffects(runId, runner, ev, coding, ev.type === "usage.update" && i !== lastUsage));
    for (const s of stored) this.host.emit("event", { run_id: runId, stored: s });
    for (const ev of batch) if (UPDATED.has(ev.type)) this.host.emitUpdated(runId);
  }

  private applyEffects(runId: string, runner: CliRunner, ev: NormalizedEvent, coding: Coding, skipUsage: boolean): void {
    if (TERMINAL.has(ev.type)) this.baseResets.delete(runId);
    switch (ev.type) {
      case "run.started": {
        const patch: Partial<RunRecord> = {};
        if (ev.session_id) patch.session_id = ev.session_id;
        if (ev.model) patch.model = ev.model;
        if (ev.claude_version) patch.claude_version = ev.claude_version;
        const curRun = this.host.store.getRun(runId);
        if (curRun && curRun.quota_start == null && curRun.quota7_start == null) {
          const base = pickBaseline(this.host.lastRateLimit, Date.now());
          Object.assign(patch, base.patch);
          if (Object.keys(base.resets).length > 0) this.baseResets.set(runId, base.resets);
        }
        this.host.store.updateRun(runId, patch);
        break;
      }
      case "usage.update":
        if (!skipUsage) this.host.store.updateRun(runId, { usage: runner.parser.totalUsage, agents: [...runner.parser.agents.values()] });
        break;
      case "agent.started":
        this.host.store.updateRun(runId, { agents: [...runner.parser.agents.values()] });
        break;
      case "agent.finished": {
        // SPEC §3.1: save each role's full reply to notes/<role>.md as soon as it finishes (planner/critic need it mid-run).
        if (coding) {
          const a = runner.parser.agents.get(ev.agent_id);
          if (a?.reply) saveRoleNote(coding.runDir, a, coding.notesWritten);
        }
        this.host.store.updateRun(runId, { agents: [...runner.parser.agents.values()] });
        break;
      }
      case "agent.verdict": {
        const cur = this.host.store.getRun(runId);
        const verdicts = [...(cur?.verdicts ?? []), { agent_id: ev.agent_id, role: ev.role, verdict: ev.verdict, ...(ev.note ? { note: ev.note } : {}), at: Date.now() }];
        this.host.store.updateRun(runId, { verdicts });
        break;
      }
      case "run.result": {
        const patch: Partial<RunRecord> = {
          status: ev.ok ? "done" : "error",
          result_text: ev.text,
          cost_usd_est: ev.cost_usd_est,
          usage: ev.usage,
          num_turns: ev.num_turns,
          duration_ms: ev.duration_ms,
        };
        if (ev.session_id) patch.session_id = ev.session_id;
        this.host.store.updateRun(runId, patch);
        this.host.notifyWebhook(runId);
        break;
      }
      case "run.error":
        this.host.store.updateRun(runId, { status: "error", error: `${ev.kind}: ${ev.message}` });
        this.host.notifyWebhook(runId);
        break;
      case "run.cancelled":
        this.host.store.updateRun(runId, { status: "cancelled" });
        break;
      case "rate.limit":
        {
          const cur = this.host.store.getRun(runId);
          const qp = applyRateLimit(cur ?? {}, ev, this.baseResets.get(runId));
          if (Object.keys(qp).length > 0) this.host.store.updateRun(runId, qp);
          if (ev.status === "rejected" && ev.five_hour_resets_at != null) this.host.noteQuotaReset(runId, resetsMs(ev.five_hour_resets_at));
        }
        this.host.lastRateLimit = { ...ev, observed_at: Date.now() };
        this.host.emit("rate.limit", this.host.lastRateLimit);
        break;
      default:
        break;
    }
  }
}
