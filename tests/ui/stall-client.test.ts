import { afterEach, describe, expect, it, vi } from "vitest";
import { api, setToken } from "../../ui/src/api";
import type { RunRecord, RunStallInfo } from "../../ui/src/types";

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

function lastCall(fn: ReturnType<typeof mockFetch>): [string, RequestInit] {
  return fn.mock.calls[0] as unknown as [string, RequestInit];
}

afterEach(() => vi.unstubAllGlobals());

describe("stall api client", () => {
  it("dismissStall POSTs the dismiss route with an empty body", async () => {
    setToken("tok");
    const fn = mockFetch({ ok: true });
    const res = await api.dismissStall("r1");
    const [url, init] = lastCall(fn);
    expect(url.endsWith("/api/runs/r1/stall/dismiss")).toBe(true);
    expect(init.method).toBe("POST");
    expect(init.body).toBe("{}");
    expect(res).toEqual({ ok: true });
  });

  it("encodes the run id", async () => {
    const fn = mockFetch({ ok: true });
    await api.dismissStall("a/b c");
    expect(lastCall(fn)[0].endsWith("/api/runs/a%2Fb%20c/stall/dismiss")).toBe(true);
  });

  it("rejects on HTTP error", async () => {
    mockFetch({ error: "not_found" }, 404);
    await expect(api.dismissStall("r1")).rejects.toBeDefined();
  });

  it("listRuns keeps its signature and still GETs /api/runs", async () => {
    // Default parameter => Function.length is 0.
    expect(api.listRuns.length).toBe(0);
    const fn = mockFetch({ runs: [], total: 0 });
    await api.listRuns();
    const [url, init] = lastCall(fn);
    expect(url).toContain("/api/runs");
    expect([undefined, "GET"]).toContain(init?.method);
  });

  it("RunRecord accepts a stall field", () => {
    const stall: RunStallInfo = { reason: "idle", detail: "x", detected_at: 1, dismissed_at: null };
    const run = { id: "r1", stall } as unknown as RunRecord;
    const typed: Pick<RunRecord, "stall"> = { stall: run.stall };
    expect(typed.stall?.reason).toBe("idle");
    const none: Pick<RunRecord, "stall"> = { stall: null };
    expect(none.stall).toBeNull();
  });
});
