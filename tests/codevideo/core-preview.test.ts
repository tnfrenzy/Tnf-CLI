import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createCodeVideoCore, type CvAgentRunner, type CvStepManager } from "../../src/core/codevideo/index.js";
import type { RenderOptions, RenderResult } from "../../src/core/codevideo/render/index.js";

let dataDir: string;

const manager: CvStepManager = {
  startRun: async () => ({ id: "r1" }),
  waitFor: async () => ({ status: "done" }),
  cancel: () => true,
  store: { getProject: () => ({}), upsertProject: () => undefined },
};

const okRender = async (o: RenderOptions): Promise<RenderResult> => {
  fs.mkdirSync(path.dirname(o.outFile), { recursive: true });
  fs.writeFileSync(o.outFile, "fake");
  o.onProgress?.(1, 1);
  return { ok: true, file: o.outFile, frames: 1, seconds: o.durationSec, encoder: "libx264", width: o.width, height: o.height, fps: o.fps, elapsedSec: 0, framesPerSec: 1 };
};
const sheetOk = async (o: { outFile: string }) => {
  fs.writeFileSync(o.outFile, "png");
  return { ok: true as const, file: o.outFile, count: 8 };
};

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cv-core-"));
});
afterEach(() => {
  fs.rmSync(dataDir, { recursive: true, force: true });
});

function make(runner: CvAgentRunner, render = okRender) {
  return createCodeVideoCore({ manager, dataDir, runner, render, sheet: sheetOk as never });
}

const okRunner: CvAgentRunner = async () => ({ ok: true, text: "", costUsd: 0, runId: "r" });
const norm = (f: string): string => f.replace(/\\/g, "/");

describe("startPreview", () => {
  it("renders preview.html for 10s as draft into out/preview.mp4", async () => {
    const prompts: string[] = [];
    const calls: RenderOptions[] = [];
    const core = make(
      async (prompt) => {
        prompts.push(prompt);
        return { ok: true, text: "", costUsd: 0, runId: "r" };
      },
      async (o) => {
        calls.push(o);
        return okRender(o);
      },
    );
    const p = core.create({ title: "Demo", brief: "Mô tả" });
    core.startPreview(p.slug);
    await core.whenIdle(p.slug);
    expect(prompts[0]).toContain("preview.html");
    expect(calls).toHaveLength(1);
    expect(calls[0]!.indexFile).toBe("preview.html");
    expect(calls[0]!.durationSec).toBe(10);
    expect(calls[0]!.quality).toBe("draft");
    expect(norm(calls[0]!.outFile).endsWith("out/preview.mp4")).toBe(true);
    expect(core.store.get(p.slug).preview).toBe("out/preview.mp4");
    expect(fs.existsSync(path.join(core.store.dir(p.slug), "out", "preview.mp4"))).toBe(true);
  });

  it("restores the previous state (draft, and done with its video)", async () => {
    const core = make(okRunner);
    const p = core.create({ title: "Demo", brief: "Mô tả" });
    core.startPreview(p.slug);
    await core.whenIdle(p.slug);
    expect(core.store.get(p.slug).state).toBe("draft");
    expect(core.store.get(p.slug).video).toBeUndefined();

    core.store.update(p.slug, { video: "out/video.mp4" });
    core.store.setState(p.slug, "done");
    core.startPreview(p.slug);
    await core.whenIdle(p.slug);
    const cur = core.store.get(p.slug);
    expect(cur.state).toBe("done");
    expect(cur.video).toBe("out/video.mp4");
    expect(cur.error).toBeUndefined();
  });

  it("a render error gets one coder fix, then fails with the state restored", async () => {
    const prompts: string[] = [];
    let renders = 0;
    const core = make(
      async (prompt) => {
        prompts.push(prompt);
        return { ok: true, text: "", costUsd: 0, runId: "r" };
      },
      async () => {
        renders++;
        return { ok: false, error: "boom" } as RenderResult;
      },
    );
    const p = core.create({ title: "Demo", brief: "Mô tả" });
    core.startPreview(p.slug);
    await core.whenIdle(p.slug);
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain("boom");
    expect(renders).toBe(2);
    const cur = core.store.get(p.slug);
    expect(cur.state).toBe("draft");
    expect(cur.error).toContain("boom");
    expect(cur.preview).toBeUndefined();
  });

  it("sets preview when the second render succeeds after a fix", async () => {
    let renders = 0;
    const core = make(okRunner, async (o) => {
      renders++;
      return renders === 1 ? ({ ok: false, error: "boom" } as RenderResult) : okRender(o);
    });
    const p = core.create({ title: "Demo", brief: "Mô tả" });
    core.startPreview(p.slug);
    await core.whenIdle(p.slug);
    expect(renders).toBe(2);
    const cur = core.store.get(p.slug);
    expect(cur.preview).toBe("out/preview.mp4");
    expect(cur.state).toBe("draft");
    expect(cur.error).toBeUndefined();
  });

  it("a failing fix run ends the job with its error and one render", async () => {
    let runs = 0;
    let renders = 0;
    const core = make(
      async () => {
        runs++;
        return runs === 2 ? { ok: false, text: "", costUsd: 0, runId: "r", error: "fixfail" } : { ok: true, text: "", costUsd: 0, runId: "r" };
      },
      async () => {
        renders++;
        return { ok: false, error: "boom" } as RenderResult;
      },
    );
    const p = core.create({ title: "Demo", brief: "Mô tả" });
    core.startPreview(p.slug);
    await core.whenIdle(p.slug);
    expect(renders).toBe(1);
    const cur = core.store.get(p.slug);
    expect(cur.error).toContain("fixfail");
    expect(cur.state).toBe("draft");
    expect(cur.preview).toBeUndefined();
  });

  it("thenGenerate runs generate to out/video.mp4 after the preview", async () => {
    const calls: RenderOptions[] = [];
    const core = make(okRunner, async (o) => {
      calls.push(o);
      return okRender(o);
    });
    const p = core.create({ title: "Demo", brief: "Mô tả" });
    core.startPreview(p.slug, { thenGenerate: true });
    await core.whenIdle(p.slug);
    const cur = core.store.get(p.slug);
    expect(cur.state).toBe("done");
    expect(cur.video).toBe("out/video.mp4");
    expect(fs.existsSync(path.join(core.store.dir(p.slug), "out", "video.mp4"))).toBe(true);
    expect(calls[0]!.indexFile).toBe("preview.html");
    expect(calls.slice(1).every((c) => c.indexFile === undefined)).toBe(true);
    expect(norm(calls[calls.length - 1]!.outFile).endsWith("out/video.mp4")).toBe(true);
  });

  it("a cancelled preview does not chain generate", async () => {
    let renders = 0;
    let core: ReturnType<typeof make>;
    const slugBox: { slug: string } = { slug: "" };
    core = make(
      async () => {
        core.cancel(slugBox.slug);
        return { ok: true, text: "", costUsd: 0, runId: "r" };
      },
      async (o) => {
        renders++;
        return okRender(o);
      },
    );
    const p = core.create({ title: "Demo", brief: "Mô tả" });
    slugBox.slug = p.slug;
    core.startPreview(p.slug, { thenGenerate: true });
    await core.whenIdle(p.slug);
    expect(renders).toBe(0);
    expect(core.job(p.slug)).toBeNull();
    expect(fs.existsSync(path.join(core.store.dir(p.slug), "out", "video.mp4"))).toBe(false);
    expect(core.store.get(p.slug).state).toBe("draft");
  });

  it("without thenGenerate no video is produced", async () => {
    const core = make(okRunner);
    const p = core.create({ title: "Demo", brief: "Mô tả" });
    core.startPreview(p.slug);
    await core.whenIdle(p.slug);
    expect(fs.existsSync(path.join(core.store.dir(p.slug), "out", "video.mp4"))).toBe(false);
  });
});

describe("store preview", () => {
  it("store giữ preview", () => {
    const core = make(async () => ({ ok: true, text: "", costUsd: 0, runId: "r" }));
    const p = core.create({ title: "Demo", brief: "Mô tả" });
    core.store.update(p.slug, { preview: "out/preview.mp4" });
    const again = make(async () => ({ ok: true, text: "", costUsd: 0, runId: "r" }));
    expect(again.store.get(p.slug).preview).toBe("out/preview.mp4");
  });
});
