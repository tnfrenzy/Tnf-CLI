import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRunFeed } from "../../ui/src/office/runFeed.js";
import type { StoredEvent } from "../../ui/src/types.js";

type Msg = Parameters<Parameters<typeof createRunFeed>[0]["open"]>[1];

interface FakeSocket {
  path: string;
  onMessage: Msg;
  onClose: () => void;
  close: ReturnType<typeof vi.fn>;
}

const ev = (seq: number): StoredEvent => ({ seq, run_id: "r 1", ts: 0, event: { type: "text", text: "x" } }) as unknown as StoredEvent;
const msg = (seq: number) => ({ type: "event" as const, run_id: "r 1", stored: ev(seq) });

function setup(fetchImpl?: (id: string, after: number) => Promise<{ events: StoredEvent[] }>) {
  const sockets: FakeSocket[] = [];
  const open = vi.fn((path: string, onMessage: Msg, onClose: () => void) => {
    const s: FakeSocket = { path, onMessage, onClose, close: vi.fn() };
    sockets.push(s);
    return s;
  });
  const fetchEvents = vi.fn(fetchImpl ?? (async () => ({ events: [] as StoredEvent[] })));
  const onEvent = vi.fn();
  const feed = createRunFeed({ runId: "r 1", open, fetchEvents, onEvent });
  return { sockets, open, fetchEvents, onEvent, feed };
}

describe("createRunFeed", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("starts connecting, opens the encoded path and polls", () => {
    const { feed, open, sockets } = setup();
    expect(feed.status()).toBe("connecting");
    expect(open).toHaveBeenCalledTimes(1);
    expect(sockets[0].path).toBe("/ws/runs/r%201?after=0");
    expect(feed.isPolling()).toBe(true);
  });

  it("polls REST once after 2500ms before synced", async () => {
    const { fetchEvents } = setup();
    await vi.advanceTimersByTimeAsync(2500);
    expect(fetchEvents).toHaveBeenCalledTimes(1);
    expect(fetchEvents).toHaveBeenCalledWith("r 1", 0);
  });

  it("synced stops polling", async () => {
    const { feed, sockets, fetchEvents } = setup();
    sockets[0].onMessage({ type: "synced" });
    expect(feed.status()).toBe("synced");
    expect(feed.isPolling()).toBe(false);
    await vi.advanceTimersByTimeAsync(10000);
    expect(fetchEvents).not.toHaveBeenCalled();
  });

  it("filters events by seq", () => {
    const { feed, sockets, onEvent } = setup();
    sockets[0].onMessage(msg(1));
    sockets[0].onMessage(msg(3));
    sockets[0].onMessage(msg(3));
    sockets[0].onMessage(msg(2));
    expect(onEvent).toHaveBeenCalledTimes(2);
    expect(onEvent.mock.calls.map((c) => c[0].seq)).toEqual([1, 3]);
    expect(feed.lastSeq()).toBe(3);
  });

  it("reconnects after close with after=lastSeq and a single interval", async () => {
    const { feed, sockets, open, fetchEvents, onEvent } = setup(async () => ({ events: [ev(5)] }));
    sockets[0].onMessage({ type: "synced" });
    sockets[0].onMessage(msg(2));
    sockets[0].onClose();
    expect(feed.status()).toBe("closed");
    expect(feed.isPolling()).toBe(true);
    await vi.advanceTimersByTimeAsync(1500);
    expect(open).toHaveBeenCalledTimes(2);
    expect(sockets[1].path).toBe("/ws/runs/r%201?after=2");
    expect(feed.status()).toBe("connecting");
    expect(fetchEvents).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchEvents).toHaveBeenCalledTimes(1);
    expect(fetchEvents).toHaveBeenCalledWith("r 1", 2);
    expect(onEvent.mock.calls.map((c) => c[0].seq)).toEqual([2, 5]);
    expect(feed.lastSeq()).toBe(5);
    sockets[1].onClose();
    await vi.advanceTimersByTimeAsync(1500);
    expect(open).toHaveBeenCalledTimes(3);
    expect(sockets[2].path).toBe("/ws/runs/r%201?after=5");
    const before = fetchEvents.mock.calls.length;
    await vi.advanceTimersByTimeAsync(2500);
    expect(fetchEvents.mock.calls.length - before).toBe(1);
  });

  it("swallows fetchEvents rejections", async () => {
    const { feed, fetchEvents } = setup(async () => {
      throw new Error("boom");
    });
    await vi.advanceTimersByTimeAsync(2500);
    expect(fetchEvents).toHaveBeenCalledTimes(1);
    expect(feed.status()).toBe("connecting");
  });

  it("stop ignores everything afterwards", async () => {
    let resolve!: (v: { events: StoredEvent[] }) => void;
    const { feed, sockets, open, fetchEvents, onEvent } = setup(
      () => new Promise((r) => { resolve = r; }),
    );
    await vi.advanceTimersByTimeAsync(2500);
    expect(fetchEvents).toHaveBeenCalledTimes(1);
    feed.stop();
    expect(feed.status()).toBe("stopped");
    expect(feed.isPolling()).toBe(false);
    expect(sockets[0].close).toHaveBeenCalledTimes(1);
    resolve({ events: [ev(9)] });
    sockets[0].onClose();
    sockets[0].onMessage(msg(10));
    sockets[0].onMessage({ type: "synced" });
    await vi.advanceTimersByTimeAsync(20000);
    expect(feed.status()).toBe("stopped");
    expect(open).toHaveBeenCalledTimes(1);
    expect(fetchEvents).toHaveBeenCalledTimes(1);
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("stop cancels a pending reconnect", async () => {
    const { feed, sockets, open } = setup();
    sockets[0].onClose();
    feed.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(open).toHaveBeenCalledTimes(1);
  });
});
