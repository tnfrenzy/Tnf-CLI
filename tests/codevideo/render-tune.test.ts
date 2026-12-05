import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough, Writable } from "node:stream";
import type { ChildProcess } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildFfmpegArgs, hashProjectInputs, planRender, renderProject, type FfSpawnFn, type PageSession } from "../../src/core/codevideo/render/index.js";
import { CV_PRESETS } from "../../src/core/codevideo/floor-settings.js";

function fakeChild(chunks: Buffer[], stdout = "libx264"): ChildProcess {
  const ee = new EventEmitter() as ChildProcess;
  const out = new PassThrough();
  const err = new PassThrough();
  const stdin = new Writable({
    write(c: Buffer, _e, cb) {
      chunks.push(Buffer.from(c));
      cb();
    },
  });
  Object.assign(ee, { stdout: out, stderr: err, stdin, exitCode: null, kill: () => true });
  const finish = (): void => {
    out.end();
    err.end();
    (ee as { exitCode: number | null }).exitCode = 0;
    ee.emit("close", 0);
  };
  stdin.on("finish", () => setImmediate(finish));
  setImmediate(() => out.write(stdout));
  return ee;
}

/** A page whose screenshot is the number of the frame last asked for; page `slow` answers late to test ordering. */
function framePage(fps: number, delayMs: number): PageSession {
  let last = 0;
  return {
    setViewport: async () => undefined,
    navigate: async () => undefined,
    evaluate: async (expr: string) => {
      if (expr.includes("typeof window.__seek")) return true;
      const m = /__seek\(([-0-9.e]+)\)/.exec(expr);
      if (m) last = Math.round(Number(m[1]) * fps);
      return 0;
    },
    screenshot: async () => {
      await new Promise((r) => setTimeout(r, delayMs));
      return Buffer.from(String(last).padStart(3, "0"));
    },
    pageErrors: () => [],
    close: async () => undefined,
  } as PageSession;
}

const realFs = {
  mkdir: fs.promises.mkdir,
  writeFile: fs.promises.writeFile,
  rm: fs.promises.rm,
  readFile: fs.promises.readFile,
  rename: async () => undefined,
};

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cv-tune-"));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("ffmpeg tuning", () => {
  const input = { fps: 30, outFile: "o.mp4", encoder: "libx264" as const, quality: "final" as const, durationSec: 5 };
  it("keeps the built-in values without tuning", () => {
    const a = buildFfmpegArgs(input);
    expect(a).toContain("-crf");
    expect(a[a.indexOf("-crf") + 1]).toBe("18");
    expect(a[a.indexOf("-preset") + 1]).toBe("medium");
  });
  it("uses the preset values and a bitrate instead of crf", () => {
    const spec = CV_PRESETS.small;
    const a = buildFfmpegArgs({ ...input, tune: { crf: spec.crf, x264Preset: spec.x264Preset } });
    expect(a[a.indexOf("-crf") + 1]).toBe("27");
    expect(a[a.indexOf("-preset") + 1]).toBe("slow");
    const b = buildFfmpegArgs({ ...input, tune: { bitrateKbps: 4000 } });
    expect(b).not.toContain("-crf");
    expect(b[b.indexOf("-b:v") + 1]).toBe("4000k");
    expect(b[b.indexOf("-bufsize") + 1]).toBe("8000k");
  });
  it("ignores the bitrate for the draft", () => {
    const a = buildFfmpegArgs({ ...input, quality: "draft", tune: { bitrateKbps: 4000 } });
    expect(a).toContain("-crf");
    expect(a).not.toContain("4000k");
  });
  it("planRender uses the draft scale", () => {
    const p = planRender({ width: 1000, height: 400, fps: 30, durationSec: 1, quality: "draft", tune: { draftScale: 0.25 } });
    expect([p.outWidth, p.outHeight, p.fps]).toEqual([250, 100, 15]);
  });
});

describe("parallel capture and frame cache", () => {
  const base = { projectDir: "D:\\p", outFile: "D:\\p\\out\\v.mp4", width: 100, height: 100, fps: 10, durationSec: 1, quality: "final" as const };
  const mkSpawn = (chunks: Buffer[]): FfSpawnFn => (_c, args) => (args.includes("image2pipe") ? fakeChild(chunks, "") : fakeChild([]));

  it("captures with several pages yet feeds ffmpeg in frame order", async () => {
    const chunks: Buffer[] = [];
    let opened = 0;
    const r = await renderProject({
      ...base,
      tune: { workers: 3 },
      deps: {
        spawn: mkSpawn(chunks),
        // page 0 is the slowest: without ordering, frame 0 would arrive last in each group
        launch: async () => framePage(10, [30, 5, 1][opened++ % 3]!),
        fs: { ...realFs, mkdir: async () => undefined, writeFile: async () => undefined, rm: async () => undefined },
      },
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.workers).toBe(3);
    expect(opened).toBe(3);
    expect(chunks.map((c) => c.toString())).toEqual(Array.from({ length: 10 }, (_, i) => String(i).padStart(3, "0")));
  });

  it("never opens more pages than frames or the limit", async () => {
    let opened = 0;
    await renderProject({
      ...base,
      durationSec: 0.1,
      tune: { workers: 99 },
      deps: { spawn: mkSpawn([]), launch: async () => (opened++, framePage(10, 0)), fs: { ...realFs, mkdir: async () => undefined, writeFile: async () => undefined, rm: async () => undefined } },
    });
    expect(opened).toBe(1);
    opened = 0;
    await renderProject({ ...base, tune: { workers: 99 }, deps: { spawn: mkSpawn([]), launch: async () => (opened++, framePage(10, 0)), fs: { ...realFs, mkdir: async () => undefined, writeFile: async () => undefined, rm: async () => undefined } } });
    expect(opened).toBe(4);
  });

  it("replays a finished cache without opening the browser", async () => {
    const dir = path.join(tmp, "cache");
    const cache = { dir, key: "k1" };
    const chunks1: Buffer[] = [];
    let opened = 0;
    const first = await renderProject({ ...base, tune: { cache }, deps: { spawn: mkSpawn(chunks1), launch: async () => (opened++, framePage(10, 0)), fs: realFs } });
    expect(first.ok && !first.fromCache).toBe(true);
    expect(opened).toBe(1);
    expect(fs.readdirSync(dir)).toContain("complete.json");

    const chunks2: Buffer[] = [];
    const second = await renderProject({ ...base, tune: { cache }, deps: { spawn: mkSpawn(chunks2), launch: async () => (opened++, framePage(10, 0)), fs: realFs } });
    expect(second.ok && second.fromCache).toBe(true);
    expect(opened).toBe(1);
    expect(chunks2.map((c) => c.toString())).toEqual(chunks1.map((c) => c.toString()));

    // a different key drops the old frames and captures again
    const third = await renderProject({ ...base, tune: { cache: { dir, key: "k2" } }, deps: { spawn: mkSpawn([]), launch: async () => (opened++, framePage(10, 0)), fs: realFs } });
    expect(third.ok && !third.fromCache).toBe(true);
    expect(opened).toBe(2);
  });
});

describe("hashProjectInputs", () => {
  it("changes with the page or the parameters, not with project.json or out/", () => {
    fs.mkdirSync(path.join(tmp, "out"));
    fs.mkdirSync(path.join(tmp, "assets"));
    fs.writeFileSync(path.join(tmp, "index.html"), "<p>a</p>");
    fs.writeFileSync(path.join(tmp, "project.json"), "{}");
    const h = hashProjectInputs(tmp, { w: 1, fps: 30 });
    fs.writeFileSync(path.join(tmp, "project.json"), '{"updatedAt":"x"}');
    fs.writeFileSync(path.join(tmp, "out", "video.mp4"), "zz");
    expect(hashProjectInputs(tmp, { fps: 30, w: 1 })).toBe(h);
    expect(hashProjectInputs(tmp, { w: 2, fps: 30 })).not.toBe(h);
    fs.writeFileSync(path.join(tmp, "index.html"), "<p>b</p>");
    expect(hashProjectInputs(tmp, { w: 1, fps: 30 })).not.toBe(h);
    const h2 = hashProjectInputs(tmp, { w: 1, fps: 30 });
    fs.writeFileSync(path.join(tmp, "assets", "a.png"), "img");
    expect(hashProjectInputs(tmp, { w: 1, fps: 30 })).not.toBe(h2);
  });
});
