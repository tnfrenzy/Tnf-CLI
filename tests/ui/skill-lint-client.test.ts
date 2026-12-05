import { afterEach, describe, expect, it, vi } from "vitest";
import { api, setToken } from "../../ui/src/api";

afterEach(() => vi.unstubAllGlobals());

describe("api.lintLibraryEntry", () => {
  it("POSTs the JSON body to /api/library/lint and returns the report", async () => {
    setToken("tok123");
    const report = {
      findings: [{ id: "desc_too_short", level: "warn", source: "code", field: "description", message: "m", hint: "h", excerpt: "e" }],
      warnCount: 1,
      agent: "skipped",
    };
    const fn = vi.fn(async () => new Response(JSON.stringify({ report }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fn);
    const body = { text: "x", deep: false };
    const res = await api.lintLibraryEntry(body);
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.endsWith("/api/library/lint")).toBe(true);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(body);
    expect((init.headers as Record<string, string>)["content-type"]).toBe("application/json");
    expect(res).toEqual({ report });
  });
});
