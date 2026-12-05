// Run event feed: WebSocket stream with a REST poll fallback until the socket reports "synced".
import type { WsMessage } from "../api";
import type { StoredEvent } from "../types";

export interface RunFeedOptions {
  runId: string;
  open(path: string, onMessage: (m: WsMessage) => void, onClose: () => void): { close(): void };
  fetchEvents(runId: string, after: number): Promise<{ events: StoredEvent[] }>;
  onEvent(stored: StoredEvent): void;
  pollMs?: number;
  reconnectMs?: number;
}

export interface RunFeed {
  stop(): void;
  status(): "connecting" | "synced" | "closed" | "stopped";
  isPolling(): boolean;
  lastSeq(): number;
}

export function createRunFeed(opts: RunFeedOptions): RunFeed {
  const pollMs = opts.pollMs ?? 2500;
  const reconnectMs = opts.reconnectMs ?? 1500;
  let status: ReturnType<RunFeed["status"]> = "connecting";
  let lastSeq = 0;
  let interval: ReturnType<typeof setInterval> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let socket: { close(): void } | null = null;

  const accept = (stored: StoredEvent): void => {
    if (stored.seq <= lastSeq) return;
    lastSeq = stored.seq;
    opts.onEvent(stored);
  };

  const stopPolling = (): void => {
    if (interval !== null) clearInterval(interval);
    interval = null;
  };

  const startPolling = (): void => {
    if (interval !== null) return;
    interval = setInterval(() => {
      opts.fetchEvents(opts.runId, lastSeq).then(
        (res) => {
          if (status === "stopped") return;
          for (const s of res.events) accept(s);
        },
        () => {},
      );
    }, pollMs);
  };

  const onMessage = (m: WsMessage): void => {
    if (status === "stopped") return;
    if (m.type === "event") accept(m.stored);
    else if (m.type === "synced") {
      status = "synced";
      stopPolling();
    }
  };

  const onClose = (): void => {
    if (status === "stopped") return;
    status = "closed";
    startPolling();
    if (reconnectTimer !== null) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, reconnectMs);
  };

  function connect(): void {
    if (status === "stopped") return;
    status = "connecting";
    socket = opts.open(`/ws/runs/${encodeURIComponent(opts.runId)}?after=${lastSeq}`, onMessage, onClose);
    startPolling();
  }

  connect();

  return {
    stop() {
      status = "stopped";
      stopPolling();
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      reconnectTimer = null;
      socket?.close();
      socket = null;
    },
    status: () => status,
    isPolling: () => interval !== null,
    lastSeq: () => lastSeq,
  };
}
