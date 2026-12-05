import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createCodeVideoCore, type CvCore, type CvStepManager } from "../../src/core/codevideo/index.js";
import type { RenderOptions, RenderResult } from "../../src/core/codevideo/render/index.js";
import { handleCodeVideoRoute } from "../../src/server/codevideo-routes.js";

let dataDir: string;
let core: CvCore;
let server: http.Server;
let base: string;
let viaTunnel = false;

const manager: CvStepManager = {
  startRun: async () => ({ id: "r1" }),
  waitFor: async () => ({ status: "done" }),
  cancel: () => true,
  store: { getProject: () => ({}), upsertProject: () => undefined },
};
const okRender = async (o: RenderOptions): Promise<RenderResult> => {
  fs.mkdirSync(path.dirname(o.outFile), { recursive: true });
  fs.writeFileSync(o.outFile, Buffer.from("0123456789"));
  return { ok: true, file: o.outFile, frames: 1, seconds: 1, encoder: "libx264", width: 1, height: 1, fps: 1, elapsedSec: 0, framesPerSec: 1 };
};

beforeEach(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cv-routes-gp-"));
  viaTunnel = false;
  core = createCodeVideoCore({
    manager,
    dataDir,
    runner: async () => ({ ok: true, text: "", costUsd: 0, runId: "r" }),
    render: okRender,
    sheet: (async (o: { outFile: string }) => (fs.writeFileSync(o.outFile, "p"), { ok: true, file: o.outFile, count: 1 })) as never,
  });
  server = http.createServer((req, res) => {
    const p = new URL(req.url ?? "/", "http://x").pathname;
    void handleCodeVideoRoute(req, res, p, req.method ?? "GET", { core, viaTunnel }).then((h) => {
      if (!h) {
        res.writeHead(404);
        res.end();
      }
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(async () => {
  await new Promise((r) => server.close(r));
  fs.rmSync(dataDir, { recursive: true, force: true });
});

const j = (method: string, url: string, body?: unknown) =>
  fetch(base + url, { method, ...(body !== undefined ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) });

describe("codevideo routes: genre/style and preview", () => {
  it("creates with valid genre/style (201) and stores them", async () => {
    const r = await j("POST", "/api/codevideo", { title: "G", brief: "b", genre: "animation-2d", style: "pixel-art" });
    expect(r.status).toBe(201);
    const p = (await r.json()) as { slug: string; genre: string; style: string };
    expect(p.genre).toBe("animation-2d");
    const got = (await (await j("GET", `/api/codevideo/${p.slug}`)).json()) as { genre: string; style: string };
    expect(got).toMatchObject({ genre: "animation-2d", style: "pixel-art" });
  });

  it("rejects unknown genre/style with 400", async () => {
    expect((await j("POST", "/api/codevideo", { title: "G", brief: "b", genre: "nope" })).status).toBe(400);
    expect((await j("POST", "/api/codevideo", { title: "G", brief: "b", style: "nope" })).status).toBe(400);
  });

  it("preview: POST 202, GET 405, tunnel 403, bad thenGenerate 400", async () => {
    const p = (await (await j("POST", "/api/codevideo", { title: "P", brief: "b" })).json()) as { slug: string };
    const r = await j("POST", `/api/codevideo/${p.slug}/preview`, { thenGenerate: false });
    expect(r.status).toBe(202);
    expect(await r.json()).toHaveProperty("job");
    await core.whenIdle(p.slug).catch(() => undefined);
    expect((await j("GET", `/api/codevideo/${p.slug}/preview`)).status).toBe(405);
    expect((await j("POST", `/api/codevideo/${p.slug}/preview`, { thenGenerate: "yes" })).status).toBe(400);
    viaTunnel = true;
    expect((await j("POST", `/api/codevideo/${p.slug}/preview`, {})).status).toBe(403);
  });
});
