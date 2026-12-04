import type { NormalizedEvent } from "./events.js";

/** Window in which neighbouring deltas of one agent are merged into one stored event (ms). */
export const DEFAULT_DELTA_WINDOW_MS = 150;
/** A buffer with this many text characters is released at once, whatever the timer says. */
export const DEFAULT_DELTA_MAX_CHARS = 16384;
const WINDOW_MIN_MS = 100;
const WINDOW_MAX_MS = 200;

type DeltaEvent = Extract<NormalizedEvent, { type: "text.delta" | "thinking.delta" }>;

export interface DeltaCoalescerOptions {
  /** <= 0 turns merging off (every event is returned at once); > 0 is clamped to [100, 200]. Default DEFAULT_DELTA_WINDOW_MS. */
  windowMs?: number;
  /** Text characters that release the buffer at once. Default DEFAULT_DELTA_MAX_CHARS. */
  maxChars?: number;
  /** Injectable timer for tests. */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

/** Only the streaming text events merge; everything else (and usage.update, which keeps its place) is never buffered. */
export function isCoalescable(ev: NormalizedEvent): ev is DeltaEvent {
  return ev.type === "text.delta" || ev.type === "thinking.delta";
}

interface Buffer {
  events: NormalizedEvent[];
  chars: number;
  timer: unknown;
}

/**
 * Merges neighbouring text.delta / thinking.delta events of the SAME run, type and agent_id for up to `windowMs`, so one
 * SQLite row and one WebSocket message carry what used to be dozens. Order is kept: only events that are next to each other
 * merge, usage.update stays where it arrived, and any other event releases the whole buffer of its run first. Pure apart from
 * the timer, which is injectable. The text lives in RAM only and is never logged.
 */
export class DeltaCoalescer {
  private readonly buffers = new Map<string, Buffer>();
  private readonly windowMs: number;
  private readonly maxChars: number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;

  constructor(private readonly onFlush: (runId: string, events: NormalizedEvent[]) => void, opts: DeltaCoalescerOptions = {}) {
    const w = opts.windowMs ?? DEFAULT_DELTA_WINDOW_MS;
    this.windowMs = !(w > 0) ? 0 : Math.min(WINDOW_MAX_MS, Math.max(WINDOW_MIN_MS, w));
    this.maxChars = opts.maxChars && opts.maxChars > 0 ? opts.maxChars : DEFAULT_DELTA_MAX_CHARS;
    this.setTimer = opts.setTimer ?? ((fn, ms) => { const h = setTimeout(fn, ms); h.unref?.(); return h; });
    this.clearTimer = opts.clearTimer ?? ((h) => clearTimeout(h as NodeJS.Timeout));
  }

  /** Events buffered right now (all runs). */
  get pending(): number {
    let n = 0;
    for (const b of this.buffers.values()) n += b.events.length;
    return n;
  }

  /** Offer one event; returns what must be written NOW, in order (empty when the event was buffered). */
  offer(runId: string, ev: NormalizedEvent): NormalizedEvent[] {
    if (this.windowMs === 0) return [ev];
    const buf = this.buffers.get(runId);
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
    if (b.chars >= this.maxChars) return this.take(runId, b);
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

  private start(runId: string): Buffer {
    const b: Buffer = { events: [], chars: 0, timer: null };
    // The timer starts at the FIRST event of the buffer and is never extended, so latency never exceeds the window.
    b.timer = this.setTimer(() => {
      const cur = this.buffers.get(runId);
      if (cur !== b) return;
      const events = this.take(runId, b); // empty the buffer BEFORE calling out
      if (events.length === 0) return;
      try {
        this.onFlush(runId, events);
      } catch {
        /* never log: the events can hold model text */
      }
    }, this.windowMs);
    this.buffers.set(runId, b);
    return b;
  }

  private take(runId: string, b: Buffer): NormalizedEvent[] {
    this.clearTimer(b.timer);
    this.buffers.delete(runId);
    return b.events;
  }
}
