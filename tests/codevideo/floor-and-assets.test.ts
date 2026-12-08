import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createCodeVideoCore, type CvCore, type CvStepManager } from "../../src/core/codevideo/index.js";
import { CV_FLOOR_DEFAULTS, parseFloorSettings } from "../../src/core/codevideo/floor-settings.js";
import { handleCodeVideoRoute } from "../../src/server/codevideo-routes.js";

let dataDir: string;
let core: CvCore;
let server: http.Server;
let base: string;
let viaTunnel = false;
let gate: (() => void) | null = null;

const manager: CvStepManager = {
  startRun: async () => ({ id: "r1" }),
  waitFor: async () => ({ status: "done" }),
  cancel: () => true,
  store: { getProject: () => ({}), upsertProject: () => undefined },
};

beforeEach(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cv-floor-"));
  viaTunnel = false;
  gate = null;
  core = createCodeVideoCore({
    manager,
    dataDir,
    // while `gate` is set the coder "works" until the test releases it, so the project stays busy
    runner: async () => {
      if (gate !== null) await new Promise<void>((r) => (gate = r));
      return { ok: false, text: "", costUsd: 0, runId: "r", error: "stop" };
    },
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
const create = async (title: string): Promise<string> => ((await (await j("POST", "/api/codevideo", { title, brief: "mô tả" })).json()) as { slug: string }).slug;
const upload = (slug: string, name: string, data: string) =>
  fetch(`${base}/api/codevideo/${slug}/assets`, { method: "POST", headers: { "x-file-name": encodeURIComponent(name) }, body: data });

describe("parseFloorSettings", () => {
  it("lenient reads keep the base for bad values, strict writes throw", () => {
    expect(parseFloorSettings({ workers: 99, preset: "nope", frameCache: "yes" })).toEqual(CV_FLOOR_DEFAULTS);
    expect(() => parseFloorSettings({ workers: 99 }, CV_FLOOR_DEFAULTS, true)).toThrow(/1 đến 4/);
    expect(() => parseFloorSettings({ preset: "x" }, CV_FLOOR_DEFAULTS, true)).toThrow(/chất lượng/);
    expect(() => parseFloorSettings({ bitrateKbps: 10 }, CV_FLOOR_DEFAULTS, true)).toThrow(/Bitrate/);
    expect(() => parseFloorSettings({ previewScale: 2 }, CV_FLOOR_DEFAULTS, true)).toThrow();
    expect(parseFloorSettings({ workers: 2, preset: "small", bitrateKbps: null, frameCache: true, previewScale: 0.333 }, CV_FLOOR_DEFAULTS, true)).toMatchObject({ workers: 2, preset: "small", frameCache: true, previewScale: 0.33 });
  });
});

describe("asset list", () => {
  it("hides the untouched template logo but lists a replaced one", async () => {
    const slug = await create("Logo mau");
    const detail = async () => ((await (await j("GET", `/api/codevideo/${slug}`)).json()) as { assets: { path: string }[] }).assets.map((x) => x.path);
    expect(await detail()).not.toContain("assets/logo.svg");
    fs.writeFileSync(path.join(core.store.dir(slug), "assets", "logo.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\"/>");
    expect(await detail()).toContain("assets/logo.svg");
  });

  it("accepts a PDF as a document", async () => {
    const slug = await create("Tai lieu pdf");
    const r = await upload(slug, "Bao gia.pdf", "%PDF-1.4");
    expect(r.status).toBe(201);
    expect(await r.json()).toMatchObject({ path: "assets/Bao-gia.pdf", kind: "document" });
  });
});

describe("delete an uploaded file", () => {
  it("removes the file from disk and the list; refuses other paths", async () => {
    const slug = await create("Xoa tu lieu");
    const up = (await (await upload(slug, "anh.png", "PNGDATA")).json()) as { path: string };
    const abs = path.join(core.store.dir(slug), up.path);
    expect(fs.existsSync(abs)).toBe(true);

    expect((await j("DELETE", `/api/codevideo/${slug}/assets?path=${encodeURIComponent("brand.json")}`)).status).toBe(400);
    expect((await j("DELETE", `/api/codevideo/${slug}/assets?path=${encodeURIComponent("assets/../brand.json")}`)).status).toBe(400);
    expect((await j("DELETE", `/api/codevideo/${slug}/assets?path=${encodeURIComponent("assets/khong-co.png")}`)).status).toBe(404);
    expect((await j("DELETE", `/api/codevideo/${slug}/assets`)).status).toBe(400);
    expect(fs.existsSync(path.join(core.store.dir(slug), "brand.json"))).toBe(true);

    const r = await j("DELETE", `/api/codevideo/${slug}/assets?path=${encodeURIComponent(up.path)}`);
    expect(r.status).toBe(200);
    expect(((await r.json()) as { removed: { bytes: number } }).removed.bytes).toBe(7);
    expect(fs.existsSync(abs)).toBe(false);
    const detail = (await (await j("GET", `/api/codevideo/${slug}`)).json()) as { assets: { path: string }[] };
    expect(detail.assets.map((x) => x.path)).not.toContain(up.path);
  });

  it("clears the project's audio reference when that file is deleted", async () => {
    const slug = await create("Am thanh");
    const up = (await (await upload(slug, "nhac.mp3", "MP3")).json()) as { path: string };
    core.store.update(slug, { audio: up.path });
    await j("DELETE", `/api/codevideo/${slug}/assets?path=${encodeURIComponent(up.path)}`);
    expect(core.store.get(slug).audio).toBeUndefined();
  });

  it("is blocked through the tunnel and while the project is busy", async () => {
    const slug = await create("Ban");
    const up = (await (await upload(slug, "a.png", "x")).json()) as { path: string };
    const url = `/api/codevideo/${slug}/assets?path=${encodeURIComponent(up.path)}`;
    viaTunnel = true;
    expect((await j("DELETE", url)).status).toBe(403);
    viaTunnel = false;
    gate = () => undefined;
    core.startGenerate(slug);
    expect((await j("DELETE", url)).status).toBe(409);
    gate?.();
    await core.whenIdle(slug);
    expect((await j("DELETE", url)).status).toBe(200);
  });
});

describe("settings belong to one floor", () => {
  it("saving one floor leaves the others and the studio defaults alone", async () => {
    const a = await create("Tang A");
    const b = await create("Tang B");
    const r = await j("PUT", `/api/codevideo/${a}/settings`, {
      width: 1280,
      height: 720,
      fps: 25,
      duration: 12,
      settings: { preset: "fast", workers: 2, frameCache: true, bitrateKbps: 3000, previewScale: 0.25, reviewRounds: 0 },
      brand: { name: "Tang A Brand" },
    });
    expect(r.status).toBe(200);
    const view = (await r.json()) as { width: number; settings: { preset: string; workers: number }; brand: { name: string } };
    expect(view.width).toBe(1280);
    expect(view.settings).toMatchObject({ preset: "fast", workers: 2 });
    expect(view.brand.name).toBe("Tang A Brand");

    const pa = core.store.get(a);
    expect([pa.width, pa.height, pa.fps, pa.duration]).toEqual([1280, 720, 25, 12]);
    expect(JSON.parse(fs.readFileSync(path.join(core.store.dir(a), "brand.json"), "utf8")).name).toBe("Tang A Brand");
    expect(fs.readFileSync(path.join(core.store.dir(a), "brand.js"), "utf8")).toContain("Tang A Brand");

    const pb = core.store.get(b);
    expect(pb.settings).toEqual({ ...CV_FLOOR_DEFAULTS, reviewRounds: core.settings.get().reviewRounds });
    expect(pb.width).toBe(1080);
    expect(JSON.parse(fs.readFileSync(path.join(core.store.dir(b), "brand.json"), "utf8")).name).not.toBe("Tang A Brand");
    expect(core.settings.get().brand.name).not.toBe("Tang A Brand");
    const got = (await (await j("GET", `/api/codevideo/${a}/settings`)).json()) as { settings: { frameCache: boolean } };
    expect(got.settings.frameCache).toBe(true);
  });

  it("rejects bad values with 400 and keeps the old ones", async () => {
    const a = await create("Tang loi");
    for (const body of [{ width: 10 }, { fps: 17 }, { duration: 1 }, { settings: { workers: 9 } }, { settings: { preset: "?" } }]) {
      expect((await j("PUT", `/api/codevideo/${a}/settings`, body)).status, JSON.stringify(body)).toBe(400);
    }
    expect(core.store.get(a).width).toBe(1080);
  });

  it("is refused while the floor is busy and through the tunnel", async () => {
    const a = await create("Tang ban");
    viaTunnel = true;
    expect((await j("PUT", `/api/codevideo/${a}/settings`, { fps: 25 })).status).toBe(403);
    viaTunnel = false;
    gate = () => undefined;
    core.startGenerate(a);
    expect((await j("PUT", `/api/codevideo/${a}/settings`, { fps: 25 })).status).toBe(409);
    gate?.();
    await core.whenIdle(a);
    expect((await j("PUT", `/api/codevideo/${a}/settings`, { fps: 25 })).status).toBe(200);
  });

  it("turning the frame cache off deletes the cached frames", async () => {
    const a = await create("Cache");
    const cacheDir = path.join(core.store.dir(a), "out", ".framecache");
    await j("PUT", `/api/codevideo/${a}/settings`, { settings: { frameCache: true } });
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(cacheDir, "frame_000000.jpg"), "x");
    await j("PUT", `/api/codevideo/${a}/settings`, { settings: { frameCache: false } });
    expect(fs.existsSync(cacheDir)).toBe(false);
  });

  it("an old project.json without settings reads as the defaults", () => {
    const a = core.create({ title: "Cu", brief: "x" }).slug;
    const f = path.join(core.store.dir(a), "project.json");
    const raw = JSON.parse(fs.readFileSync(f, "utf8"));
    delete raw.settings;
    fs.writeFileSync(f, JSON.stringify(raw));
    expect(core.store.get(a).settings).toEqual(CV_FLOOR_DEFAULTS);
  });
});
