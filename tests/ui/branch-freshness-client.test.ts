import { afterEach, describe, expect, it, vi } from "vitest";
import { api, setToken } from "../../ui/src/api";

function mockFetch(body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("branch freshness api client", () => {
  it("queueFreshnessCheck POSTs to freshness-check", async () => {
    setToken("tok");
    const fn = mockFetch({ command: { id: "c1" } });
    const res = await api.queueFreshnessCheck("my proj", "c1");
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.endsWith("/api/projects/my%20proj/queue/c1/freshness-check")).toBe(true);
    expect(init.method).toBe("POST");
    expect(res).toEqual({ command: { id: "c1" } });
  });

  it("queueUpdateBranch POSTs to encoded update-branch", async () => {
    setToken("tok");
    const fn = mockFetch({ command: { id: "a/b" }, result: { ok: true, newSha: "abc" } });
    const res = await api.queueUpdateBranch("p", "a/b");
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.endsWith("/api/projects/p/queue/a%2Fb/update-branch")).toBe(true);
    expect(init.method).toBe("POST");
    expect(res.result.ok).toBe(true);
  });
});
