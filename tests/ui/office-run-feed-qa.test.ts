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

const ev = (seq: number): StoredEvent => ({ seq, run_id: "r1", ts: 0, event: { type: "text", text: "x" } }) as unknown as StoredEvent;

function setup(fetchImpl?: (id: string, after: number) => Promise<{ events: StoredEvent[] }>) {
  const sockets: FakeSocket[] = [];
  const open = vi.fn((path: string, onMessage: Msg, onClose: () => void) => {
    const s: FakeSocket = { path, onMessage, onClose, close: vi.fn() };
    sockets.push(s);
    return s;
  });
  const fetchEvents = vi.fn(fetchImpl ?? (async () => ({ events: [] as StoredEvent[] })));
  const onEvent = vi.fn();
  const feed = createRunFeed({ runId: "r1", open, fetchEvents, onEvent });
  return { sockets, open, fetchEvents, onEvent, feed };
}

describe("runFeed QA: văn phòng đứng hình", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("(1) socket mở nhưng không bao giờ synced: REST vẫn chạy mãi", async () => {
    const { feed, fetchEvents } = setup();
    await vi.advanceTimersByTimeAsync(60000);
    expect(fetchEvents).toHaveBeenCalledTimes(24);
    expect(feed.isPolling()).toBe(true);
    expect(feed.status()).toBe("connecting");
  });

  it("(2) synced -> đóng -> kết nối lại chưa synced thì REST chạy lại; synced lần hai thì dừng", async () => {
    const { feed, sockets, fetchEvents } = setup();
    sockets[0].onMessage({ type: "synced" });
    expect(feed.isPolling()).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetchEvents).toHaveBeenCalledTimes(0);

    sockets[0].onClose();
    expect(feed.status()).toBe("closed");
    expect(feed.isPolling()).toBe(true);
    await vi.advanceTimersByTimeAsync(1500);
    expect(sockets).toHaveLength(2);
    expect(feed.status()).toBe("connecting");
    expect(feed.isPolling()).toBe(true);

    await vi.advanceTimersByTimeAsync(2500);
    expect(fetchEvents.mock.calls.length).toBeGreaterThanOrEqual(1);

    sockets[1].onMessage({ type: "synced" });
    expect(feed.status()).toBe("synced");
    expect(feed.isPolling()).toBe(false);
    const n = fetchEvents.mock.calls.length;
    await vi.advanceTimersByTimeAsync(10000);
    expect(fetchEvents).toHaveBeenCalledTimes(n);
  });

  it("(3) socket đóng liên tiếp: chỉ một interval, đúng 4 lần REST trong 10 giây", async () => {
    const { feed, sockets, fetchEvents } = setup();
    for (let t = 0; t < 10000; t += 500) {
      sockets[sockets.length - 1].onClose();
      await vi.advanceTimersByTimeAsync(500);
    }
    expect(feed.isPolling()).toBe(true);
    expect(fetchEvents).toHaveBeenCalledTimes(4);
    expect(vi.getTimerCount()).toBeLessThanOrEqual(2); // 1 interval + tối đa 1 hẹn kết nối lại
  });

  it("(3b) đóng ngay nhiều lần cùng lúc: chỉ một lần kết nối lại và một interval", async () => {
    const { sockets, open, fetchEvents } = setup();
    sockets[0].onClose();
    sockets[0].onClose();
    sockets[0].onClose();
    await vi.advanceTimersByTimeAsync(1500);
    expect(open).toHaveBeenCalledTimes(2);
    expect(open.mock.calls[1][0]).toContain("after=0");
    await vi.advanceTimersByTimeAsync(8500);
    expect(fetchEvents).toHaveBeenCalledTimes(4);
  });

  it("(4) stop() khi đang chờ kết nối lại thì không mở socket mới", async () => {
    const { feed, sockets, open, fetchEvents } = setup();
    sockets[0].onClose();
    await vi.advanceTimersByTimeAsync(500);
    feed.stop();
    expect(feed.status()).toBe("stopped");
    expect(feed.isPolling()).toBe(false);
    await vi.advanceTimersByTimeAsync(20000);
    expect(open).toHaveBeenCalledTimes(1);
    expect(fetchEvents).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("(5) kết quả REST về sau khi synced vẫn được lọc seq, không nhân đôi sự kiện", async () => {
    let release: (v: { events: StoredEvent[] }) => void = () => {};
    const { feed, sockets, onEvent, fetchEvents } = setup(
      () => new Promise((r) => { release = r; }),
    );
    await vi.advanceTimersByTimeAsync(2500);
    expect(fetchEvents).toHaveBeenCalledTimes(1);
    // socket giao seq 1..3 và synced trước khi REST trả về
    sockets[0].onMessage({ type: "event", run_id: "r1", stored: ev(1) } as never);
    sockets[0].onMessage({ type: "event", run_id: "r1", stored: ev(2) } as never);
    sockets[0].onMessage({ type: "event", run_id: "r1", stored: ev(3) } as never);
    sockets[0].onMessage({ type: "synced" });
    release({ events: [ev(1), ev(2), ev(3), ev(4)] });
    await vi.advanceTimersByTimeAsync(0);
    expect(onEvent.mock.calls.map((c) => c[0].seq)).toEqual([1, 2, 3, 4]);
    expect(feed.lastSeq()).toBe(4);
  });

  it("(6) so sánh: run đã synced trong 60 giây gọi REST 0 lần thay vì 24 lần", async () => {
    const a = setup();
    a.sockets[0].onMessage({ type: "synced" });
    await vi.advanceTimersByTimeAsync(60000);
    expect(a.fetchEvents).toHaveBeenCalledTimes(0);

    const b = setup();
    await vi.advanceTimersByTimeAsync(60000);
    expect(b.fetchEvents).toHaveBeenCalledTimes(24);
  });
});
