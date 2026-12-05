import { afterEach, describe, expect, it, vi } from "vitest";
import { codeVideoApi } from "../../ui/src/codevideo/client";

function mockFetch() {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ state: "previewing", job: { slug: "a", kind: "preview" } }), { status: 202, headers: { "content-type": "application/json" } });
    }),
  );
  return calls;
}

describe("codeVideoApi preview / genre / style", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("POSTs /preview with thenGenerate defaulting to false", async () => {
    const calls = mockFetch();
    await codeVideoApi.preview("my slug");
    expect(calls[0]!.url).toBe("/api/codevideo/my%20slug/preview");
    expect(calls[0]!.init.method).toBe("POST");
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ thenGenerate: false });
  });

  it("passes thenGenerate through", async () => {
    const calls = mockFetch();
    await codeVideoApi.preview("a", { thenGenerate: true });
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ thenGenerate: true });
  });

  it("create sends genre and style", async () => {
    const calls = mockFetch();
    await codeVideoApi.create({ title: "t", brief: "b", genre: "tvc", style: "hud" });
    expect(JSON.parse(String(calls[0]!.init.body))).toMatchObject({ genre: "tvc", style: "hud" });
  });
});
