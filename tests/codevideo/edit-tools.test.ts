import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createCodeVideoCore, type CvAgentRunner, type CvStepManager } from "../../src/core/codevideo/index.js";
import type { RenderOptions, RenderResult } from "../../src/core/codevideo/render/index.js";
import { applySceneEdit, pageDurationText, parseScenesText, planSceneEdit, readScenes, rewriteDurationText, rewriteScenesText, totalOf } from "../../src/core/codevideo/scenes.js";
import { listVersions, MAX_VERSIONS, restoreVersionFiles, snapshotVersion } from "../../src/core/codevideo/versions.js";
import { hashProjectInputs } from "../../src/core/codevideo/render/index.js";

let dataDir: string;
const manager: CvStepManager = {
  startRun: async () => ({ id: "r1" }),
  waitFor: async () => ({ status: "done" }),
  cancel: () => true,
  store: { getProject: () => ({}), upsertProject: () => undefined },
};
const renders: RenderOptions[] = [];
const okRender = async (o: RenderOptions): Promise<RenderResult> => {
  renders.push(o);
  fs.mkdirSync(path.dirname(o.outFile), { recursive: true });
  fs.writeFileSync(o.outFile, "fake");
  o.onProgress?.(1, 1);
  return { ok: true, file: o.outFile, frames: 1, seconds: o.durationSec, encoder: "libx264", width: o.width, height: o.height, fps: o.fps, elapsedSec: 0, framesPerSec: 1 };
};
const sheetOk = async (o: { outFile: string }) => {
  fs.writeFileSync(o.outFile, "png");
  return { ok: true as const, file: o.outFile, count: 8 };
};
const prompts: string[] = [];
const runner: CvAgentRunner = async (prompt) => {
  prompts.push(prompt);
  return { ok: true, text: "ok", costUsd: 0.1, runId: "r" };
};
const make = () => createCodeVideoCore({ manager, dataDir, runner, render: okRender, sheet: sheetOk as never });

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cv-edit-"));
  renders.length = 0;
  prompts.length = 0;
});
afterEach(() => fs.rmSync(dataDir, { recursive: true, force: true }));

describe("scenes (pure)", () => {
  const A = "TNF.scenes.push(TNF.scene({\n  id: 'intro', start: 0, end: 3, enter: 'glitch',\n}));";
  it("parses the standard literal, with quotes and line breaks free", () => {
    expect(parseScenesText("scenes/a.js", A)).toEqual([{ id: "intro", file: "scenes/a.js", start: 0, end: 3 }]);
    expect(parseScenesText("f", 'TNF.scene({ id: "x-1",\n start: 1.5,\n end: 4.25 })')).toHaveLength(1);
    expect(parseScenesText("f", "TNF.scene({ end: 3, id: 'x', start: 0 })")).toEqual([]);
  });
  it("rewrites only the two numbers", () => {
    const out = rewriteScenesText(A, new Map([["intro", { start: 2, end: 7.5 }]]));
    expect(out).toBe(A.replace("start: 0, end: 3", "start: 2, end: 7.5"));
    expect(rewriteScenesText(A, new Map([["other", { start: 1, end: 2 }]]))).toBe(A);
  });
  it("rewrites the page duration literal and reports a page without one", () => {
    const html = "<script>TNF.start({\n duration: 12, fps: 30 });</script>";
    expect(pageDurationText(html)).toBe(12);
    expect(rewriteDurationText(html, 15)).toContain("duration: 15, fps");
    expect(rewriteDurationText("<p>none</p>", 15)).toBeNull();
  });
  const line = [
    { id: "a", file: "f", start: 0, end: 3 },
    { id: "b", file: "f", start: 3, end: 6 },
    { id: "c", file: "f", start: 6, end: 12 },
  ];
  it("duration: shifts later scenes, keeps earlier ones", () => {
    const r = planSceneEdit(line, { op: "duration", id: "b", seconds: 5 });
    expect(r.map((s) => [s.start, s.end])).toEqual([[0, 3], [3, 8], [8, 14]]);
    expect(totalOf(r)).toBe(14);
    expect(planSceneEdit(line, { op: "duration", id: "c", seconds: 2 }).map((s) => s.end)).toEqual([3, 6, 8]);
  });
  it("move: swaps with the neighbour and lays scenes end to end", () => {
    const r = planSceneEdit(line, { op: "move", id: "c", dir: "up" });
    expect(r.map((s) => `${s.id}:${s.start}-${s.end}`)).toEqual(["a:0-3", "c:3-9", "b:9-12"]);
    expect(totalOf(r)).toBe(12);
  });
  it("rejects bad input", () => {
    expect(() => planSceneEdit(line, { op: "duration", id: "zz", seconds: 3 })).toThrow(/Không tìm thấy/);
    expect(() => planSceneEdit(line, { op: "duration", id: "a", seconds: 0.1 })).toThrow(/Thời lượng cảnh/);
    expect(() => planSceneEdit(line, { op: "duration", id: "a", seconds: Number.NaN })).toThrow(/Thời lượng cảnh/);
    expect(() => planSceneEdit(line, { op: "move", id: "a", dir: "up" })).toThrow(/đầu hoặc cuối/);
    expect(() => planSceneEdit(line, { op: "move", id: "c", dir: "down" })).toThrow(/đầu hoặc cuối/);
  });
});

describe("scenes on a real project folder", () => {
  it("reads the template, edits it and keeps page and scene files in step", () => {
    const core = make();
    const p = core.create({ title: "Cảnh", brief: "b" });
    const dir = core.store.dir(p.slug);
    expect(readScenes(dir).map((s) => s.id)).toEqual(["intro", "icons", "diagram", "outro"]);
    const r = core.editScenes(p.slug, { op: "duration", id: "icons", seconds: 5 });
    expect(r.project.duration).toBe(14);
    expect(r.project.state).toBe("draft");
    expect(readScenes(dir).map((s) => [s.id, s.start, s.end])).toEqual([["intro", 0, 3], ["icons", 3, 8], ["diagram", 8, 11], ["outro", 11, 14]]);
    expect(pageDurationText(fs.readFileSync(path.join(dir, "index.html"), "utf8"))).toBe(14);
    core.editScenes(p.slug, { op: "move", id: "outro", dir: "up" });
    expect(readScenes(dir).map((s) => s.id)).toEqual(["intro", "icons", "outro", "diagram"]);
    expect(core.store.get(p.slug).duration).toBe(14);
    // each edit saved a version first
    expect(core.versions(p.slug).map((v) => v.reason)).toEqual(["scene-edit", "scene-edit"]);
  });
  it("refuses a total outside the limits and leaves files and versions untouched", () => {
    const core = make();
    const p = core.create({ title: "Giới hạn", brief: "b" });
    const dir = core.store.dir(p.slug);
    const before = fs.readFileSync(path.join(dir, "scenes", "01-intro.js"), "utf8");
    expect(() => core.editScenes(p.slug, { op: "duration", id: "outro", seconds: 179 })).toThrow(/Tổng thời lượng/);
    expect(fs.readFileSync(path.join(dir, "scenes", "01-intro.js"), "utf8")).toBe(before);
    expect(core.versions(p.slug)).toEqual([]);
  });
  it("applySceneEdit refuses a project with no standard scenes or a page without its duration", () => {
    const core = make();
    const p = core.create({ title: "Hỏng", brief: "b" });
    const dir = core.store.dir(p.slug);
    fs.writeFileSync(path.join(dir, "index.html"), "<html></html>");
    expect(() => applySceneEdit(dir, { op: "duration", id: "intro", seconds: 4 })).toThrow(/dòng thời lượng/);
    fs.rmSync(path.join(dir, "scenes"), { recursive: true });
    expect(() => applySceneEdit(dir, { op: "duration", id: "intro", seconds: 4 })).toThrow(/chưa có cảnh/);
  });
});

describe("versions", () => {
  it("snapshot then restore returns the old page, and keeps only the newest ones", () => {
    const core = make();
    const p = core.create({ title: "Phiên bản", brief: "b" });
    const dir = core.store.dir(p.slug);
    const idx = path.join(dir, "index.html");
    const original = fs.readFileSync(idx, "utf8");
    const v = snapshotVersion(dir, { reason: "revise", note: "  đổi   màu\n", duration: 12 })!;
    expect(v.note).toBe("đổi màu");
    fs.writeFileSync(idx, original + "<!-- edited -->");
    restoreVersionFiles(dir, v.id);
    expect(fs.readFileSync(idx, "utf8")).toBe(original);
    for (let i = 0; i < MAX_VERSIONS + 3; i++) snapshotVersion(dir, { reason: "revise", duration: 12 }, new Date(Date.UTC(2030, 0, 1, 0, 0, i)));
    expect(listVersions(dir)).toHaveLength(MAX_VERSIONS);
    expect(fs.existsSync(path.join(dir, "versions", v.id))).toBe(false);
  });
  it("rejects bad ids and a missing snapshot", () => {
    const core = make();
    const p = core.create({ title: "Mã", brief: "b" });
    const dir = core.store.dir(p.slug);
    expect(() => restoreVersionFiles(dir, "../../x")).toThrow(/không hợp lệ/);
    expect(() => restoreVersionFiles(dir, "v20260101000000-00")).toThrow(/Không tìm thấy/);
    expect(() => core.restoreVersion(p.slug, "v20260101000000-00")).toThrow(/Không tìm thấy/);
  });
  it("a revise saves the old page; restoring it brings back page, duration, genre and style, and needs a new render", async () => {
    const core = make();
    const p = core.create({ title: "Khôi phục", brief: "b", genre: "tvc", style: "hud" });
    core.startGenerate(p.slug);
    await core.whenIdle(p.slug);
    const dir = core.store.dir(p.slug);
    const idx = path.join(dir, "index.html");
    const first = fs.readFileSync(idx, "utf8");
    expect(core.versions(p.slug)).toEqual([]); // the first build keeps nothing: it only replaced the template
    const sceneRunner: CvAgentRunner = async () => {
      fs.writeFileSync(idx, first + "<!-- revised -->");
      return { ok: true, text: "", costUsd: 0, runId: "r" };
    };
    const core2 = createCodeVideoCore({ manager, dataDir, runner: sceneRunner, render: okRender, sheet: sheetOk as never });
    core2.startRevise(p.slug, "đổi chữ");
    await core2.whenIdle(p.slug);
    const vs = core2.versions(p.slug);
    expect(vs).toHaveLength(1);
    expect(vs[0]!.reason).toBe("revise");
    expect(fs.readFileSync(idx, "utf8")).toContain("revised");
    const back = core2.restoreVersion(p.slug, vs[0]!.id);
    expect(back.state).toBe("draft");
    expect(back.genre).toBe("tvc");
    expect(fs.readFileSync(idx, "utf8")).toBe(first);
    // restoring saved the page it replaced, so "undo the undo" exists
    expect(core2.versions(p.slug).map((v) => v.reason)).toContain("restore");
  });
  it("versions do not change the frame-cache key", () => {
    const core = make();
    const p = core.create({ title: "Khóa", brief: "b" });
    const dir = core.store.dir(p.slug);
    const k1 = hashProjectInputs(dir, { w: 1 });
    snapshotVersion(dir, { reason: "revise", duration: 12 });
    expect(hashProjectInputs(dir, { w: 1 })).toBe(k1);
  });
});

describe("restyle, meta, duplicate, scene clip", () => {
  it("restyle changes genre/style first, saves the old page, and asks for the new guides with the assets kept", async () => {
    const core = make();
    const p = core.create({ title: "Đổi dáng", brief: "b", genre: "tvc", style: "hud" });
    core.store.addAsset(p.slug, "logo2.png", Buffer.from("x"));
    core.startRestyle(p.slug, { style: "bauhaus" });
    await core.whenIdle(p.slug);
    const now = core.store.get(p.slug);
    expect(now.style).toBe("bauhaus");
    expect(now.genre).toBe("tvc");
    expect(core.versions(p.slug).map((v) => v.reason)).toEqual(["restyle"]);
    expect(core.versions(p.slug)[0]!.style).toBe("hud");
    expect(prompts.at(-1)).toContain("Bauhaus");
    expect(prompts.at(-1)).toContain("logo2.png");
    expect(fs.existsSync(path.join(core.store.dir(p.slug), "assets", "logo2.png"))).toBe(true);
  });
  it("restyle rejects unknown ids, no change and nothing chosen", () => {
    const core = make();
    const p = core.create({ title: "Sai", brief: "b", style: "hud" });
    expect(() => core.startRestyle(p.slug, { style: "nope" })).toThrow(/không hợp lệ/);
    expect(() => core.startRestyle(p.slug, { genre: "hud" })).toThrow(/không hợp lệ/);
    expect(() => core.startRestyle(p.slug, {})).toThrow(/Hãy chọn/);
    expect(() => core.startRestyle(p.slug, { style: "hud" })).toThrow(/đang được dùng/);
    expect(core.store.get(p.slug).style).toBe("hud");
  });
  it("updateMeta trims and validates the title and brief", () => {
    const core = make();
    const p = core.create({ title: "Cũ", brief: "b" });
    const n = core.updateMeta(p.slug, { title: "  Tên   mới ", brief: " nội dung mới " });
    expect([n.title, n.brief]).toEqual(["Tên mới", "nội dung mới"]);
    expect(() => core.updateMeta(p.slug, { title: " " })).toThrow(/tiêu đề/);
    expect(() => core.updateMeta(p.slug, { brief: "" })).toThrow(/mô tả/);
    expect(() => core.updateMeta(p.slug, { brief: "x".repeat(9000) })).toThrow(/quá dài/);
    expect(core.updateMeta(p.slug, {}).title).toBe("Tên mới");
  });
  it("duplicate copies page, assets and settings but not renders, versions or cost", async () => {
    const core = make();
    const p = core.create({ title: "Gốc", brief: "b", genre: "tvc", settings: { workers: 2 } });
    core.store.addAsset(p.slug, "a.png", Buffer.from("x"));
    core.startGenerate(p.slug);
    await core.whenIdle(p.slug);
    core.editScenes(p.slug, { op: "duration", id: "intro", seconds: 4 });
    const c = core.duplicate(p.slug, "Bản sao");
    expect(c.slug).not.toBe(p.slug);
    expect([c.title, c.state, c.costUsd, c.rounds, c.genre, c.settings.workers]).toEqual(["Bản sao", "draft", 0, 0, "tvc", 2]);
    expect(c.video).toBeUndefined();
    const dir = core.store.dir(c.slug);
    expect(fs.existsSync(path.join(dir, "assets", "a.png"))).toBe(true);
    expect(fs.existsSync(path.join(dir, "out", "video.mp4"))).toBe(false);
    expect(fs.existsSync(path.join(dir, "versions"))).toBe(false);
    expect(readScenes(dir)[0]!.end).toBe(4);
    // the copy is independent
    core.editScenes(c.slug, { op: "duration", id: "intro", seconds: 6 });
    expect(readScenes(core.store.dir(p.slug))[0]!.end).toBe(4);
    expect(() => core.duplicate(p.slug, " ")).toThrow(/tiêu đề/);
  });
  it("scene clip renders only that scene, keeps the state and the video, and refuses an unknown scene", async () => {
    const core = make();
    const p = core.create({ title: "Clip", brief: "b" });
    core.startGenerate(p.slug);
    await core.whenIdle(p.slug);
    const before = core.store.get(p.slug);
    expect(before.state).toBe("done");
    renders.length = 0;
    core.startSceneClip(p.slug, "icons");
    await core.whenIdle(p.slug);
    expect(renders).toHaveLength(1);
    expect([renders[0]!.startSec, renders[0]!.durationSec, renders[0]!.quality]).toEqual([3, 3, "draft"]);
    expect(renders[0]!.outFile.replace(/\\/g, "/")).toMatch(/out\/scene-icons\.mp4$/);
    expect(renders[0]!.audioFile).toBeUndefined();
    const after = core.store.get(p.slug);
    expect([after.state, after.video]).toEqual(["done", before.video]);
    expect(() => core.startSceneClip(p.slug, "nope")).toThrow(/Không tìm thấy/);
  });
  it("scene edits and restore are refused while a job runs", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => (release = r));
    const slow: CvAgentRunner = async () => {
      await gate;
      return { ok: true, text: "", costUsd: 0, runId: "r" };
    };
    const core = createCodeVideoCore({ manager, dataDir, runner: slow, render: okRender, sheet: sheetOk as never });
    const p = core.create({ title: "Bận", brief: "b" });
    core.startGenerate(p.slug);
    expect(() => core.editScenes(p.slug, { op: "duration", id: "intro", seconds: 4 })).toThrow(/đang được xử lý/);
    expect(() => core.updateMeta(p.slug, { title: "x" })).toThrow(/đang được xử lý/);
    expect(() => core.restoreVersion(p.slug, "v20260101000000-00")).toThrow(/đang được xử lý/);
    expect(() => core.startRestyle(p.slug, { style: "bauhaus" })).toThrow(/đang được xử lý/);
    release();
    await core.whenIdle(p.slug);
  });
});
