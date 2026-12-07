import { describe, expect, it, vi } from "vitest";
import { WebhookNotifier } from "../../src/core/queue/webhook.js";

const U = "https://hooks.example.com/x";
const T = Date.UTC(2026, 10, 28, 1, 2, 3);
const stalled = { id: "r1", project: "p", prompt: "hello world", reason: "idle", detail: "no output", detected_at: T };

function mkFetch() {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => ({}) as Response);
}

function bodyOf(f: ReturnType<typeof mkFetch>, i = 0): Record<string, unknown> {
  const init = f.mock.calls[i]![1] as RequestInit;
  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

describe("WebhookNotifier.runStalled", () => {
  it("posts the run.stalled payload", async () => {
    const f = mkFetch();
    await new WebhookNotifier({ urls: [U], fetchImpl: f as unknown as typeof fetch }).runStalled(stalled);
    expect(f).toHaveBeenCalledTimes(1);
    const b = bodyOf(f);
    expect(b).toMatchObject({
      event: "run.stalled",
      run_id: "r1",
      project: "p",
      title: "hello world",
      reason: "idle",
      detail: "no output",
      detected_at: new Date(T).toISOString(),
    });
    expect(typeof b["at"]).toBe("string");
  });

  it("omits an unknown reason", async () => {
    const f = mkFetch();
    await new WebhookNotifier({ urls: [U], fetchImpl: f as unknown as typeof fetch }).runStalled({ ...stalled, reason: "weird" });
    expect(bodyOf(f)).not.toHaveProperty("reason");
  });

  it("redacts secret-like strings in detail then truncates to 200", async () => {
    const f = mkFetch();
    const detail = "x".repeat(190) + " token=abc123456 sk-AAAAAAAAAAAAAAAA";
    await new WebhookNotifier({ urls: [U], fetchImpl: f as unknown as typeof fetch }).runStalled({ ...stalled, reason: "repeat", detail });
    const raw = String((f.mock.calls[0]![1] as RequestInit).body);
    expect(raw).not.toContain("abc123456");
    expect(raw).not.toContain("sk-AAAA");
    expect((bodyOf(f)["detail"] as string).length).toBeLessThanOrEqual(200);
  });

  it("dedupes same id + detected_at and still sends runFinished afterwards", async () => {
    const f = mkFetch();
    const n = new WebhookNotifier({ urls: [U], fetchImpl: f as unknown as typeof fetch });
    await n.runStalled(stalled);
    await n.runStalled(stalled);
    expect(f).toHaveBeenCalledTimes(1);
    await n.runFinished({ id: "r1", status: "done", prompt: "hello world", project: "p", duration_ms: 5 });
    expect(f).toHaveBeenCalledTimes(2);
    expect(bodyOf(f, 1)["event"]).toBe("run.done");
  });

  it("never throws and counts failures", async () => {
    const f = vi.fn(async () => {
      throw new Error("boom");
    });
    const n = new WebhookNotifier({ urls: [U], fetchImpl: f as unknown as typeof fetch });
    await expect(n.runStalled(stalled)).resolves.toBeUndefined();
    expect(n.failures).toBe(1);
    await expect(n.runStalled({ ...stalled, id: "r2", detected_at: Number.NaN })).resolves.toBeUndefined();
    expect(n.failures).toBe(2);
  });
});
