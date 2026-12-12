import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, setToken } from "../../ui/src/api";

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

function lastCall(fn: ReturnType<typeof mockFetch>): [string, RequestInit] {
  return fn.mock.calls[0] as unknown as [string, RequestInit];
}

afterEach(() => vi.unstubAllGlobals());

describe("backup api client", () => {
  it("listBackups GETs /api/backup", async () => {
    setToken("tok");
    const body = { dir: "d", backups: [{ name: "tnf-backup-1.zip", size: 1, createdAt: 2, kind: "backup" }], warning: "w" };
    const fn = mockFetch(body);
    const res = await api.listBackups();
    const [url, init] = lastCall(fn);
    expect(url.endsWith("/api/backup")).toBe(true);
    expect([undefined, "GET"]).toContain(init?.method);
    expect(res).toEqual(body);
  });

  it("createBackup POSTs /api/backup", async () => {
    const fn = mockFetch({ backup: { name: "n", size: 1, createdAt: 2, kind: "backup" }, rotated: ["old"] });
    const res = await api.createBackup();
    const [url, init] = lastCall(fn);
    expect(url.endsWith("/api/backup")).toBe(true);
    expect(init.method).toBe("POST");
    expect(res.rotated).toEqual(["old"]);
  });

  it("restoreBackup sends confirm true and name, includeConfig only when set", async () => {
    let fn = mockFetch({ staged: true, restartRequired: true, manifest: {} });
    await api.restoreBackup("tnf-backup-1.zip");
    let [url, init] = lastCall(fn);
    expect(url.endsWith("/api/backup/restore")).toBe(true);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ name: "tnf-backup-1.zip", confirm: true });

    fn = mockFetch({ staged: true, restartRequired: true, manifest: {} });
    await api.restoreBackup("x.zip", true);
    [url, init] = lastCall(fn);
    expect(JSON.parse(init.body as string)).toEqual({ name: "x.zip", confirm: true, includeConfig: true });
  });

  it("409 throws ApiError with status 409", async () => {
    mockFetch({ error: "still_running", message: "busy" }, 409);
    const err = await api.restoreBackup("x.zip").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(409);
    expect((err as ApiError).code).toBe("still_running");
  });
});
