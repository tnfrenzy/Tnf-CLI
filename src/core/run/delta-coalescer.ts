import type { NormalizedEvent } from "./events.js";

/** Window in which neighbouring deltas of one agent are merged into one stored event (ms). */
export const DEFAULT_DELTA_WINDOW_MS = 150;
/** A buffer with this many text characters is released at once, whatever the timer says. */
export const DEFAULT_DELTA_MAX_CHARS = 16384;
const WINDOW_MIN_MS = 100;
const WINDOW_MAX_MS = 200;
/** Longest a held tail waits when merging is off (windowMs <= 0). */
const HELD_TAIL_MS = 100;

type DeltaEvent = Extract<NormalizedEvent, { type: "text.delta" | "thinking.delta" }>;

export interface DeltaCoalescerOptions {
  /** <= 0 turns merging off (every event is returned at once); > 0 is clamped to [100, 200]. Default DEFAULT_DELTA_WINDOW_MS. */
  windowMs?: number;
  /** Text characters that release the buffer at once. Default DEFAULT_DELTA_MAX_CHARS. */
  maxChars?: number;
  /** Injectable timer for tests. */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  /**
   * On a timer / maxChars release, splits the text of the last delta: `emit` goes out, `hold` stays as a new buffer (own timer)
   * and is released whole the next time, so latency is at most two windows. flush(), flushAll() and non-delta events release everything.
   */
  holdTail?: (text: string) => { emit: string; hold: string };
}

/** Only the streaming text events merge; everything else (and usage.update, which keeps its place) is never buffered. */
export function isCoalescable(ev: NormalizedEvent): ev is DeltaEvent {
  return ev.type === "text.delta" || ev.type === "thinking.delta";
}

interface Buffer {
  events: NormalizedEvent[];
  chars: number;
  /** True when the buffer was made from a held tail: its next timed release sends everything. */
  held: boolean;
  timer: unknown;
}

/**
 * Merges neighbouring text.delta / thinking.delta events of the SAME run, type and agent_id for up to `windowMs`, so one
 * SQLite row and one WebSocket message carry what used to be dozens. Order is kept: only events that are next to each other
 * merge, usage.update stays where it arrived, and any other event releases the whole buffer of its run first. Pure apart from
 * the timer, which is injectable. With `holdTail`, a timed release keeps back the tail of its last delta once. The text lives in RAM only and is never logged.
 */
export class DeltaCoalescer {
  private readonly buffers = new Map<string, Buffer>();
  private readonly windowMs: number;
  private readonly maxChars: number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private readonly holdTail: ((text: string) => { emit: string; hold: string }) | undefined;

  constructor(private readonly onFlush: (runId: string, events: NormalizedEvent[]) => void, opts: DeltaCoalescerOptions = {}) {
    const w = opts.windowMs ?? DEFAULT_DELTA_WINDOW_MS;
    this.windowMs = !(w > 0) ? 0 : Math.min(WINDOW_MAX_MS, Math.max(WINDOW_MIN_MS, w));
    this.maxChars = opts.maxChars && opts.maxChars > 0 ? opts.maxChars : DEFAULT_DELTA_MAX_CHARS;
    this.setTimer = opts.setTimer ?? ((fn, ms) => { const h = setTimeout(fn, ms); h.unref?.(); return h; });
    this.clearTimer = opts.clearTimer ?? ((h) => clearTimeout(h as NodeJS.Timeout));
    this.holdTail = opts.holdTail;
  }

  /** Events buffered right now (all runs). */
  get pending(): number {
    let n = 0;
    for (const b of this.buffers.values()) n += b.events.length;
    return n;
  }

  /** Offer one event; returns what must be written NOW, in order (empty when the event was buffered). */
  offer(runId: string, ev: NormalizedEvent): NormalizedEvent[] {
    if (this.windowMs === 0 && !this.holdTail) return [ev];
    const buf = this.buffers.get(runId);
    if (this.windowMs === 0) return this.offerImmediate(runId, ev, buf);
    const isUsage = ev.type === "usage.update";
    if (!isCoalescable(ev) && !isUsage) {
      // Any other event goes out after the whole buffer of its run, which is released first.
      const out = buf ? this.take(runId, buf) : [];
      out.push(ev);
      return out;
    }
    const b = buf ?? this.start(runId);
    if (isCoalescable(ev)) {
      const last = b.events[b.events.length - 1];
      if (last && last.type === ev.type && (last as DeltaEvent).agent_id === ev.agent_id) {
        b.events[b.events.length - 1] = { ...(last as DeltaEvent), text: (last as DeltaEvent).text + ev.text };
      } else b.events.push({ ...ev });
      b.chars += ev.text.length;
    } else b.events.push(ev);
    if (b.chars >= this.maxChars) return this.release(runId, b);
    return [];
  }

  /** Release the buffer of one run (empty when nothing is buffered). */
  flush(runId: string): NormalizedEvent[] {
    const b = this.buffers.get(runId);
    return b ? this.take(runId, b) : [];
  }

  /** Release every run's buffer; the map only holds runs that had something. */
  flushAll(): Map<string, NormalizedEvent[]> {
    const out = new Map<string, NormalizedEvent[]>();
    for (const [runId, b] of [...this.buffers.entries()]) out.set(runId, this.take(runId, b));
    return out;
  }

  /** windowMs <= 0 with holdTail: only the held tail is buffered; the rest is returned at once. */
  private offerImmediate(runId: string, ev: NormalizedEvent, buf: Buffer | undefined): NormalizedEvent[] {
    if (!isCoalescable(ev)) {
      const out = buf ? this.take(runId, buf) : [];
      out.push(ev);
      return out;
    }
    const tail = buf?.events[0] as DeltaEvent | undefined;
    if (buf && tail && tail.type === ev.type && tail.agent_id === ev.agent_id) {
      // Same stream: append to the held tail, keep the old timer and do not hold again, so the tail waits at most HELD_TAIL_MS.
      buf.events[0] = { ...tail, text: tail.text + ev.text };
      buf.chars += ev.text.length;
      return buf.chars >= this.maxChars ? this.take(runId, buf) : [];
    }
    const out = buf ? this.take(runId, buf) : [];
    const { emit, hold } = this.holdTail!(ev.text);
    if (emit) out.push({ ...ev, text: emit });
    if (hold) this.start(runId, { events: [{ ...ev, text: hold }], chars: hold.length, held: true });
    return out;
  }

  private start(runId: string, init?: { events: NormalizedEvent[]; chars: number; held: boolean }): Buffer {
    const b: Buffer = { events: init?.events ?? [], chars: init?.chars ?? 0, held: init?.held ?? false, timer: null };
    // The timer starts at the FIRST event of the buffer and is never extended, so latency never exceeds the window.
    b.timer = this.setTimer(() => {
      const cur = this.buffers.get(runId);
      if (cur !== b) return;
      const events = this.release(runId, b); // empty the buffer BEFORE calling out
      if (events.length === 0) return;
      try {
        this.onFlush(runId, events);
      } catch {
        /* never log: the events can hold model text */
      }
    }, this.windowMs > 0 ? this.windowMs : HELD_TAIL_MS);
    this.buffers.set(runId, b);
    return b;
  }

  /** Timer / maxChars release: like take, but holds the tail of the last delta once (never twice in a row). */
  private release(runId: string, b: Buffer): NormalizedEvent[] {
    const events = this.take(runId, b); // first: no second buffer or timer of this run may exist
    const last = events[events.length - 1];
    if (!this.holdTail || b.held || !last || !isCoalescable(last)) return events;
    const { emit, hold } = this.holdTail(last.text);
    events.pop();
    if (emit) events.push({ ...last, text: emit });
    if (hold) this.start(runId, { events: [{ ...last, text: hold }], chars: hold.length, held: true });
    return events;
  }

  private take(runId: string, b: Buffer): NormalizedEvent[] {
    this.clearTimer(b.timer);
    this.buffers.delete(runId);
    return b.events;
  }
}
