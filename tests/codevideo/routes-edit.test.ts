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
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cv-routes-"));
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

describe("codevideo edit routes", () => {
  const make = async () => ((await (await j("POST", "/api/codevideo", { title: "Sua video", brief: "b", style: "hud" })).json()) as { slug: string }).slug;
  it("scenes: list, change a length, move, preview clip", async () => {
    const slug = await make();
    const l = (await (await j("GET", `/api/codevideo/${slug}/scenes`)).json()) as { scenes: { id: string; end: number }[] };
    expect(l.scenes.map((x) => x.id)).toEqual(["intro", "icons", "diagram", "outro"]);
    const r = await j("PUT", `/api/codevideo/${slug}/scenes`, { op: "duration", id: "intro", seconds: 5 });
    expect(r.status).toBe(200);
    expect(((await r.json()) as { project: { duration: number } }).project.duration).toBe(14);
    expect((await j("PUT", `/api/codevideo/${slug}/scenes`, { op: "move", id: "intro", dir: "up" })).status).toBe(400);
    expect((await j("PUT", `/api/codevideo/${slug}/scenes`, { op: "nope", id: "intro" })).status).toBe(400);
    expect((await j("POST", `/api/codevideo/${slug}/scene-clip`, { id: "zzz" })).status).toBe(404);
    const c = await j("POST", `/api/codevideo/${slug}/scene-clip`, { id: "icons" });
    expect(c.status).toBe(202);
    await core.whenIdle(slug);
    expect(fs.existsSync(path.join(core.store.dir(slug), "out", "scene-icons.mp4"))).toBe(true);
  });
  it("versions, restyle, meta and duplicate", async () => {
    const slug = await make();
    await j("PUT", `/api/codevideo/${slug}/scenes`, { op: "duration", id: "intro", seconds: 5 });
    const v = (await (await j("GET", `/api/codevideo/${slug}/versions`)).json()) as { versions: { id: string }[] };
    expect(v.versions).toHaveLength(1);
    const back = await j("POST", `/api/codevideo/${slug}/versions`, { id: v.versions[0]!.id });
    expect(((await back.json()) as { duration: number }).duration).toBe(30);
    expect((await j("POST", `/api/codevideo/${slug}/versions`, { id: "../x" })).status).toBe(404);
    expect((await j("POST", `/api/codevideo/${slug}/restyle`, { style: "hud" })).status).toBe(400);
    expect((await j("POST", `/api/codevideo/${slug}/restyle`, { style: "bauhaus" })).status).toBe(202);
    await core.whenIdle(slug);
    expect(core.store.get(slug).style).toBe("bauhaus");
    const m = await j("PUT", `/api/codevideo/${slug}/meta`, { title: "Ten moi" });
    expect(((await m.json()) as { title: string }).title).toBe("Ten moi");
    const d = await j("POST", `/api/codevideo/${slug}/duplicate`, { title: "Ban sao" });
    expect(d.status).toBe(201);
    expect((await j("GET", "/api/codevideo")).status).toBe(200);
  });
  it("changes are refused through the tunnel, reads are not", async () => {
    const slug = await make();
    viaTunnel = true;
    expect((await j("GET", `/api/codevideo/${slug}/scenes`)).status).toBe(200);
    expect((await j("GET", `/api/codevideo/${slug}/versions`)).status).toBe(200);
    for (const [m, sub, b] of [["PUT", "scenes", { op: "duration", id: "intro", seconds: 4 }], ["POST", "restyle", { style: "bauhaus" }], ["PUT", "meta", { title: "x" }], ["POST", "duplicate", { title: "x" }], ["POST", "versions", { id: "v20260101000000-00" }], ["POST", "scene-clip", { id: "intro" }]] as const) {
      expect((await j(m, `/api/codevideo/${slug}/${sub}`, b)).status, sub).toBe(403);
    }
  });
});
