// src/core/codevideo/core.ts
// Orchestrates a code-driven video: coder run -> draft render -> contact sheet -> self-review -> final render.
import fs from "node:fs";
import path from "node:path";
import {
  buildCreatePrompt,
  buildFixPrompt,
  buildPreviewFixPrompt,
  buildPreviewPrompt,
  buildReviewPrompt,
  buildRevisePrompt,
  createCvAgentRunner,
  type CvAgentRunner,
  type CvStepManager,
} from "./agent.js";
import { ensureTurntable, type Models3dEngine } from "./models3d.js";
import { clearFrameCache, FRAME_CACHE_DIR, hashProjectInputs, makeContactSheet, renderProject, type RenderOptions, type RenderResult, type RenderTune } from "./render/index.js";
import { CV_PRESETS, parseFloorSettings } from "./floor-settings.js";
import { normalizeBrand } from "./settings.js";
import { createCvSettingsStore, type CvSettingsStore } from "./settings.js";
import { createCvStore, type CvCreateInput, type CvStore } from "./store.js";
import { CV_LIMITS, CV_PREVIEW_SECONDS, CvError } from "./types.js";
import type { CvBrand, CvProject } from "./types.js";

export type CvJobKind = "generate" | "revise" | "render" | "preview";
export type CvPhase = "model3d" | "coding" | "draft" | "review" | "final" | "preview" | "done";

export interface CvJob {
  slug: string;
  kind: CvJobKind;
  phase: CvPhase;
  startedAt: string;
  /** Frames rendered so far in the current render phase (0 when not rendering). */
  done: number;
  total: number;
  /** Number of draft/review rounds finished. */
  round: number;
}

export interface CvCoreOptions {
  manager: CvStepManager;
  dataDir: string;
  log?: (msg: string) => void;
  /** Test seams. */
  runner?: CvAgentRunner;
  render?: (o: RenderOptions) => Promise<RenderResult>;
  sheet?: typeof makeContactSheet;
  /** The 3D workshop (building 3): a project with a 3D session gets its turntable video from there. */
  models3d?: Models3dEngine | null;
}

export interface CvCore {
  store: CvStore;
  settings: CvSettingsStore;
  models3d: Models3dEngine | null;
  dataDir: string;
  create(input: CvCreateInput): CvProject;
  /** Changes the settings of ONE floor (video project): size, fps, length, render options, brand. Refused while a job runs. */
  updateFloor(slug: string, patch: unknown): CvProject;
  /** Brand kit of one floor (its brand.json). */
  brandOf(slug: string): CvBrand;
  startGenerate(slug: string): CvJob;
  startRevise(slug: string, instruction: string): CvJob;
  startRender(slug: string): CvJob;
  startPreview(slug: string, opts?: { thenGenerate?: boolean }): CvJob;
  cancel(slug: string): boolean;
  job(slug: string): CvJob | null;
  /** Resolves when the job of this slug finishes (for tests and shutdown). */
  whenIdle(slug: string): Promise<void>;
  /** After a restart: projects left in coding/rendering by a killed process become failed (nothing is running). */
  recover(): number;
}

const SHEET_FRAMES = 8;
const FIX_ATTEMPTS = 2;

export function createCodeVideoCore(opts: CvCoreOptions): CvCore {
  const log = opts.log ?? (() => undefined);
  const store = createCvStore(opts.dataDir);
  const settings = createCvSettingsStore(opts.dataDir);
  const runner = opts.runner ?? createCvAgentRunner(opts.manager);
  const render = opts.render ?? renderProject;
  const sheet = opts.sheet ?? makeContactSheet;

  const jobs = new Map<string, CvJob>();
  const finished = new Map<string, Promise<void>>();
  const controllers = new Map<string, { abort: AbortController; runId: string }>();
  // Rendering is CPU/GPU heavy: one render at a time across all projects.
  let renderChain: Promise<unknown> = Promise.resolve();
  const withRenderLock = <T>(fn: () => Promise<T>): Promise<T> => {
    const p = renderChain.then(fn, fn);
    renderChain = p.catch(() => undefined);
    return p;
  };

  const sheetTimes = (duration: number): number[] => Array.from({ length: SHEET_FRAMES }, (_, i) => Math.min(duration - 0.05, ((i + 0.5) / SHEET_FRAMES) * duration));

  const toolPaths = (): { browserPath?: string; ffmpegPath?: string } => {
    const s = settings.get();
    return { ...(s.browserPath ? { browserPath: s.browserPath } : {}), ...(s.ffmpegPath ? { ffmpegPath: s.ffmpegPath } : {}) };
  };

  /** Floor settings turned into render tuning; the frame cache only serves the final render of the main page. */
  const tuneFor = (p: CvProject, quality: "draft" | "final", cacheable: boolean): RenderTune => {
    const fl = p.settings;
    const dir = store.dir(p.slug);
    const spec = CV_PRESETS[fl.preset];
    return {
      preset: fl.preset,
      bitrateKbps: fl.bitrateKbps,
      workers: fl.workers,
      draftScale: fl.previewScale,
      ...(fl.frameCache && cacheable && quality === "final"
        ? {
            cache: {
              dir: path.join(dir, FRAME_CACHE_DIR),
              key: hashProjectInputs(dir, { w: p.width, h: p.height, fps: p.fps, d: p.duration, jpeg: spec.jpeg, q: quality }),
            },
          }
        : {}),
    };
  };

  const readBrandOf = (slug: string): CvBrand => {
    try {
      return normalizeBrand(JSON.parse(fs.readFileSync(path.join(store.dir(slug), "brand.json"), "utf8")), settings.get().brand);
    } catch {
      return settings.get().brand;
    }
  };

  const check = (slug: string): { job: CvJob | undefined; signal: AbortSignal } => ({ job: jobs.get(slug), signal: controllers.get(slug)!.abort.signal });

  async function renderOnce(
    slug: string,
    quality: "draft" | "final",
    o?: { indexFile?: string; outFile?: string; durationSec?: number },
  ): Promise<RenderResult> {
    const p = store.get(slug);
    const dir = store.dir(slug);
    const job = jobs.get(slug)!;
    const outFile = o?.outFile ? path.join(dir, o.outFile) : path.join(dir, "out", quality === "draft" ? "draft.mp4" : "video.mp4");
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    const audio = p.audio ? store.resolveInside(slug, p.audio) : undefined;
    store.setState(slug, "rendering");
    return withRenderLock(() =>
      render({
        projectDir: dir,
        outFile,
        width: p.width,
        height: p.height,
        fps: p.fps,
        durationSec: o?.durationSec ?? p.duration,
        ...(o?.indexFile ? { indexFile: o.indexFile } : {}),
        ...(audio && fs.existsSync(audio) ? { audioFile: audio } : {}),
        quality,
        tune: tuneFor(p, quality, !o?.indexFile),
        signal: check(slug).signal,
        onProgress: (done, total) => {
          job.done = done;
          job.total = total;
        },
        ...toolPaths(),
      }),
    );
  }

  async function runCoder(slug: string, prompt: string): Promise<{ ok: boolean; error?: string }> {
    const ctl = controllers.get(slug)!;
    store.setState(slug, "coding");
    const r = await runner(prompt, store.dir(slug), { onRun: (id) => (ctl.runId = id) });
    const cur = store.get(slug);
    store.update(slug, { costUsd: cur.costUsd + r.costUsd, rounds: cur.rounds + 1 });
    if (!r.ok) return { ok: false, error: r.error ?? "Claude không hoàn tất lượt viết mã." };
    return { ok: true };
  }

  /** Draft render with up to FIX_ATTEMPTS coder fixes when the page fails to render. */
  async function renderDraftWithFixes(slug: string): Promise<{ ok: true } | { ok: false; error: string }> {
    for (let attempt = 0; ; attempt++) {
      const job = jobs.get(slug)!;
      job.phase = "draft";
      job.done = 0;
      const r = await renderOnce(slug, "draft");
      if (r.ok) return { ok: true };
      if (check(slug).signal.aborted) return { ok: false, error: "Đã hủy." };
      if (attempt >= FIX_ATTEMPTS) return { ok: false, error: r.error };
      log(`codevideo ${slug}: render nháp lỗi, nhờ Claude sửa (lần ${attempt + 1}): ${r.error.slice(0, 200)}`);
      job.phase = "coding";
      const fixed = await runCoder(slug, buildFixPrompt(store.get(slug), store.dir(slug), r.error));
      if (!fixed.ok) return { ok: false, error: fixed.error ?? r.error };
    }
  }

  async function pipeline(slug: string, kind: CvJobKind, instruction: string | null): Promise<void> {
    const job = jobs.get(slug)!;
    const fail = (error: string): void => {
      store.setState(slug, "failed", error);
    };
    try {
      let p = store.get(slug);
      const dir = store.dir(slug);
      if (kind === "generate" && p.model3dSession && opts.models3d) {
        job.phase = "model3d";
        const t = await ensureTurntable(opts.models3d, p.model3dSession, dir, {
          width: 1080,
          height: 1080,
          signal: check(slug).signal,
          onProgress: (pr) => {
            job.done = pr.done;
            job.total = pr.total;
          },
        });
        if (!t.ok) return fail(t.cancelled ? "Đã hủy." : t.error);
        job.done = 0;
        job.total = 0;
        job.phase = "coding";
      }
      if (kind !== "render") {
        const assets = store.listAssets(slug);
        const prompt =
          kind === "generate"
            ? buildCreatePrompt(p, dir, assets, fs.existsSync(path.join(dir, "assets", "cabin-turntable.mp4")))
            : buildRevisePrompt(p, dir, instruction ?? "", assets);
        const coded = await runCoder(slug, prompt);
        if (!coded.ok) return fail(check(slug).signal.aborted ? "Đã hủy." : coded.error!);
        if (check(slug).signal.aborted) return fail("Đã hủy.");

        const rounds = kind === "generate" ? p.settings.reviewRounds : 0;
        for (let i = 0; i < rounds; i++) {
          const d = await renderDraftWithFixes(slug);
          if (!d.ok) return fail(d.error);
          p = store.get(slug);
          const sheetRel = `out/sheet-${i + 1}.png`;
          const times = sheetTimes(p.duration);
          const s = await sheet({
            videoOrFramesDir: path.join(dir, "out", "draft.mp4"),
            times,
            cols: 4,
            thumbWidth: Math.round(Math.min(480, p.width / 2)),
            outFile: path.join(dir, sheetRel),
            ...(toolPaths().ffmpegPath ? { ffmpegPath: toolPaths().ffmpegPath! } : {}),
          });
          if (!s.ok) {
            log(`codevideo ${slug}: không tạo được bảng khung: ${s.error}`);
            break;
          }
          job.phase = "review";
          const rev = await runCoder(slug, buildReviewPrompt(p, dir, sheetRel, times));
          if (!rev.ok) return fail(check(slug).signal.aborted ? "Đã hủy." : rev.error!);
          job.round = i + 1;
        }
      }
      job.phase = "final";
      job.done = 0;
      for (let attempt = 0; ; attempt++) {
        const r = await renderOnce(slug, "final");
        if (r.ok) break;
        if (check(slug).signal.aborted) return fail("Đã hủy.");
        if (attempt >= FIX_ATTEMPTS || kind === "render") return fail(r.error);
        job.phase = "coding";
        const fixed = await runCoder(slug, buildFixPrompt(store.get(slug), store.dir(slug), r.error));
        if (!fixed.ok) return fail(fixed.error ?? r.error);
        job.phase = "final";
      }
      store.update(slug, { video: "out/video.mp4" });
      store.setState(slug, "done");
      job.phase = "done";
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e));
    }
  }

  /** Preview: coder writes preview.html, a short draft render goes to out/preview.mp4. Always restores the previous state. */
  async function pipelinePreview(slug: string): Promise<{ ok: boolean; cancelled: boolean }> {
    const job = jobs.get(slug)!;
    const prev = store.get(slug);
    const dir = store.dir(slug);
    let error: string | null = null;
    try {
      const coded = await runCoder(slug, buildPreviewPrompt(store.get(slug), dir, store.listAssets(slug)));
      if (!coded.ok) error = check(slug).signal.aborted ? "Đã hủy." : coded.error!;
      else if (check(slug).signal.aborted) error = "Đã hủy.";
      else {
        job.phase = "preview";
        job.done = 0;
        for (let attempt = 0; ; attempt++) {
          const r = await renderOnce(slug, "draft", { indexFile: "preview.html", durationSec: CV_PREVIEW_SECONDS, outFile: "out/preview.mp4" });
          if (r.ok) break;
          if (check(slug).signal.aborted) {
            error = "Đã hủy.";
            break;
          }
          if (attempt >= 1) {
            error = r.error;
            break;
          }
          log(`codevideo ${slug}: render preview lỗi, nhờ Claude sửa: ${r.error.slice(0, 200)}`);
          job.phase = "coding";
          const fixed = await runCoder(slug, buildPreviewFixPrompt(store.get(slug), dir, r.error));
          if (!fixed.ok) {
            error = fixed.error ?? r.error;
            break;
          }
          job.phase = "preview";
          job.done = 0;
        }
        if (error === null) store.update(slug, { preview: "out/preview.mp4" });
      }
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      if (error === null) store.setState(slug, prev.state);
      else store.setState(slug, prev.state, error);
    }
    return { ok: error === null, cancelled: check(slug).signal.aborted };
  }

  function start(slug: string, kind: CvJobKind, instruction: string | null, extra?: { thenGenerate?: boolean }): CvJob {
    store.get(slug);
    if (jobs.has(slug)) throw new CvError("Dự án này đang được xử lý.", 409);
    const job: CvJob = { slug, kind, phase: kind === "render" ? "final" : "coding", startedAt: new Date().toISOString(), done: 0, total: 0, round: 0 };
    jobs.set(slug, job);
    controllers.set(slug, { abort: new AbortController(), runId: "" });
    let res = { ok: false, cancelled: false };
    const inner = kind === "preview" ? pipelinePreview(slug) : pipeline(slug, kind, instruction).then(() => ({ ok: false, cancelled: false }));
    const run = inner
      .then((r) => {
        res = r;
      })
      .finally(() => {
        jobs.delete(slug);
        controllers.delete(slug);
        finished.delete(slug);
      });
    // Chained after the finally block above, so `jobs` no longer holds the slug (no 409).
    const chained = run.then(async () => {
      if (!extra?.thenGenerate || !res.ok || res.cancelled) return;
      try {
        start(slug, "generate", null);
        await finished.get(slug);
      } catch (e) {
        log(`codevideo ${slug}: không nối được generate sau preview: ${e instanceof Error ? e.message : String(e)}`);
      }
    });
    finished.set(slug, chained);
    return job;
  }

  return {
    store,
    settings,
    models3d: opts.models3d ?? null,
    dataDir: opts.dataDir,
    // A new floor starts with the studio's default review rounds; every other option is the floor's own.
    create: (input) => store.create({ ...input, settings: { reviewRounds: settings.get().reviewRounds, ...input.settings } }, settings.get().brand),
    brandOf: readBrandOf,
    updateFloor(slug, patch) {
      const cur = store.get(slug);
      if (jobs.has(slug)) throw new CvError("Tầng này đang được xử lý, hãy chờ hoặc hủy trước khi đổi cài đặt.", 409);
      const o = (patch && typeof patch === "object" && !Array.isArray(patch) ? patch : {}) as Record<string, unknown>;
      const upd: Partial<CvProject> = {};
      for (const k of ["width", "height"] as const) {
        if (o[k] === undefined) continue;
        const v = o[k];
        if (typeof v !== "number" || !Number.isInteger(v) || v < CV_LIMITS.minSide || v > CV_LIMITS.maxSide) {
          throw new CvError(`Kích thước phải là số nguyên từ ${CV_LIMITS.minSide} đến ${CV_LIMITS.maxSide}.`, 400);
        }
        upd[k] = v;
      }
      if (o.fps !== undefined) {
        if (typeof o.fps !== "number" || !CV_LIMITS.fps.includes(o.fps)) throw new CvError(`Tốc độ khung hình phải là một trong ${CV_LIMITS.fps.join(", ")}.`, 400);
        upd.fps = o.fps;
      }
      if (o.duration !== undefined) {
        if (typeof o.duration !== "number" || !Number.isFinite(o.duration) || o.duration < CV_LIMITS.minDuration || o.duration > CV_LIMITS.maxDuration) {
          throw new CvError(`Thời lượng phải từ ${CV_LIMITS.minDuration} đến ${CV_LIMITS.maxDuration} giây.`, 400);
        }
        upd.duration = o.duration;
      }
      if (o.settings !== undefined) upd.settings = parseFloorSettings(o.settings, cur.settings, true);
      const brand = o.brand !== undefined ? normalizeBrand(o.brand, readBrandOf(slug)) : null;
      if (upd.settings && !upd.settings.frameCache) clearFrameCache(store.dir(slug));
      const next = store.update(slug, upd);
      if (brand) store.writeBrand(slug, brand);
      return next;
    },
    startGenerate: (slug) => start(slug, "generate", null),
    startRevise(slug, instruction) {
      const text = (instruction ?? "").trim();
      if (!text) throw new CvError("Hãy nhập yêu cầu sửa.", 400);
      if (text.length > 4000) throw new CvError("Yêu cầu sửa quá dài (tối đa 4000 ký tự).", 400);
      return start(slug, "revise", text);
    },
    startRender: (slug) => start(slug, "render", null),
    startPreview: (slug, o) => start(slug, "preview", null, { thenGenerate: !!o?.thenGenerate }),
    cancel(slug) {
      const ctl = controllers.get(slug);
      if (!ctl) return false;
      ctl.abort.abort();
      if (ctl.runId) opts.manager.cancel(ctl.runId);
      return true;
    },
    recover() {
      let n = 0;
      for (const item of store.list()) {
        if ((item.state === "coding" || item.state === "rendering") && !jobs.has(item.slug)) {
          store.setState(item.slug, "failed", "Việc dựng bị ngắt do ứng dụng khởi động lại. Hãy bấm dựng lại.");
          n++;
        }
      }
      return n;
    },
    job: (slug) => jobs.get(slug) ?? null,
    whenIdle: (slug) => finished.get(slug) ?? Promise.resolve(),
  };
}
