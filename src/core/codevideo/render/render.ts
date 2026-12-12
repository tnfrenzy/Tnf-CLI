import type { ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { BROWSER_MISSING_MESSAGE, FFMPEG_MISSING_MESSAGE, findBrowser, findFfmpeg } from "./browser.js";
import { cacheComplete, markCacheComplete } from "./cache.js";
import { CV_FLOOR_LIMITS, CV_PRESETS, type CvPreset } from "../floor-settings.js";
import { launchPage, projectFileUrl, type LaunchFn, type PageSession } from "./cdp.js";
import {
  buildFfmpegArgs,
  defaultFfSpawn,
  detectEncoder,
  formatFrameName,
  sanitizeMessage,
  type EncoderName,
  type FfSpawnFn,
  type Quality,
} from "./frames.js";

export interface RenderDeps {
  /** ffmpeg spawn seam (must behave like shell:false spawn). */
  spawn?: FfSpawnFn;
  /** Page launcher seam (real = headless Edge/Chrome over CDP). */
  launch?: LaunchFn;
  now?: () => number;
  /** Frame/file system seam. */
  fs?: Pick<typeof fs.promises, "mkdir" | "writeFile" | "rename" | "rm"> & Partial<Pick<typeof fs.promises, "readFile">>;
}

/** Tuning from the floor settings; every field is optional (defaults = one page, quality preset, half-size draft). */
export interface RenderTune {
  preset?: CvPreset;
  /** Target bitrate in kbit/s for the final render; null/absent = constant quality from the preset. */
  bitrateKbps?: number | null;
  /** Browser pages capturing frames in parallel (1 to 4). */
  workers?: number;
  /** Size factor of the draft render (0.25 to 1; default 0.5). */
  draftScale?: number;
  /** Frame cache: where captured frames live and the hash of the inputs they belong to. */
  cache?: { dir: string; key: string };
}

export interface RenderOptions {
  projectDir: string;
  indexFile?: string;
  outFile: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  /** First frame's time in the page timeline (default 0): lets one scene be rendered alone. */
  startSec?: number;
  audioFile?: string;
  quality: Quality;
  browserPath?: string;
  ffmpegPath?: string;
  /** Overall page-ready wait. Default 30 s. */
  readyTimeoutMs?: number;
  /** Per-frame (seek + capture) timeout. Default 30 s. */
  frameTimeoutMs?: number;
  /** Also keep every captured frame as frame_000000.jpg ... in this directory. */
  framesDir?: string;
  tune?: RenderTune;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
  deps?: RenderDeps;
}

export type RenderResult =
  | {
      ok: true;
      file: string;
      frames: number;
      /** Duration of the produced video in seconds. */
      seconds: number;
      encoder: EncoderName;
      width: number;
      height: number;
      fps: number;
      /** Wall-clock render time in seconds. */
      elapsedSec: number;
      framesPerSec: number;
      /** Browser pages that captured frames (1 when serial). */
      workers: number;
      /** True when every frame came from the frame cache. */
      fromCache: boolean;
    }
  | { ok: false; error: string };

export const MISSING_SEEK_MESSAGE =
  "Trang chưa có __seek(t). Hãy định nghĩa window.__seek = (t) => { ... } (t tính bằng giây) đặt toàn bộ hoạt ảnh về đúng thời điểm t, không dùng requestAnimationFrame hay Date.now(); và window.__ready là Promise resolve khi ảnh/phông/video đã tải xong.";

class RenderError extends Error {}

function fail(message: string): never {
  throw new RenderError(message);
}

/** Effective output geometry/fps for a quality level. Draft = half size, half fps. */
export function planRender(o: Pick<RenderOptions, "width" | "height" | "fps" | "durationSec" | "quality"> & { tune?: Pick<RenderTune, "draftScale"> }): {
  outWidth: number;
  outHeight: number;
  fps: number;
  scale: number;
  totalFrames: number;
} {
  const draft = o.quality === "draft";
  const scale = draft ? Math.min(1, Math.max(0.1, o.tune?.draftScale ?? 0.5)) : 1;
  const fps = draft ? Math.max(1, Math.round(o.fps / 2)) : o.fps;
  return {
    outWidth: Math.max(2, Math.round(o.width * scale)),
    outHeight: Math.max(2, Math.round(o.height * scale)),
    fps,
    scale,
    totalFrames: Math.max(1, Math.round(o.durationSec * fps)),
  };
}

function validate(o: RenderOptions): void {
  const posInt = (n: number): boolean => Number.isFinite(n) && Number.isInteger(n) && n > 0;
  if (!posInt(o.width) || !posInt(o.height) || o.width > 7680 || o.height > 7680) fail("Kích thước video không hợp lệ.");
  if (!Number.isFinite(o.fps) || o.fps < 1 || o.fps > 120) fail("Tốc độ khung hình (fps) không hợp lệ (1-120).");
  if (!Number.isFinite(o.durationSec) || o.durationSec <= 0 || o.durationSec > 3600) fail("Thời lượng video không hợp lệ.");
}

function waitClose(child: ChildProcess): Promise<number | null> {
  return new Promise((resolve) => {
    if (child.exitCode !== null) return resolve(child.exitCode);
    child.once("close", (code) => resolve(code));
    child.once("error", () => resolve(null));
  });
}

function writeChunk(child: ChildProcess, buf: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    const stdin = child.stdin;
    if (!stdin || stdin.destroyed) return reject(new Error("ffmpeg đã dừng."));
    const onErr = (e: Error): void => reject(e);
    stdin.once("error", onErr);
    const ok = stdin.write(buf, () => undefined);
    if (ok) {
      stdin.off("error", onErr);
      resolve();
    } else {
      stdin.once("drain", () => {
        stdin.off("error", onErr);
        resolve();
      });
    }
  });
}

/** Turn an HTML project directory into an MP4. Never throws. */
export async function renderProject(opts: RenderOptions): Promise<RenderResult> {
  const deps = opts.deps ?? {};
  const now = deps.now ?? Date.now;
  const spawnFn = deps.spawn ?? defaultFfSpawn;
  const launch = deps.launch ?? launchPage;
  const fsp = deps.fs ?? fs.promises;
  const started = now();
  const safe = (m: string): string => sanitizeMessage(m, [opts.projectDir, opts.outFile, opts.audioFile, opts.framesDir]);

  let sessions: PageSession[] = [];
  let ffmpeg: ChildProcess | null = null;
  let tmpOut: string | null = null;

  try {
    validate(opts);
    if (opts.signal?.aborted) fail("Đã hủy dựng video.");

    const indexFile = opts.indexFile ?? "index.html";
    const projectDir = path.resolve(opts.projectDir);
    const indexAbs = path.resolve(projectDir, indexFile);
    const rel = path.relative(projectDir, indexAbs);
    if (rel.startsWith("..") || path.isAbsolute(rel)) fail("Tệp trang phải nằm trong thư mục dự án.");
    if (!deps.launch && !fs.existsSync(indexAbs)) fail(`Không thấy tệp trang ${path.basename(indexFile)} trong thư mục dự án.`);
    if (opts.audioFile && !deps.spawn && !fs.existsSync(opts.audioFile)) fail("Không thấy tệp âm thanh.");

    const browserPath = opts.browserPath ?? (deps.launch ? "fake-browser" : findBrowser());
    if (!browserPath) fail(BROWSER_MISSING_MESSAGE);
    const ffmpegPath = opts.ffmpegPath ?? (deps.spawn ? "ffmpeg" : findFfmpeg());
    if (!ffmpegPath) fail(FFMPEG_MISSING_MESSAGE);

    const tune = opts.tune ?? {};
    const spec = CV_PRESETS[tune.preset ?? "quality"];
    const plan = planRender(opts);
    const encoder = await detectEncoder(ffmpegPath, spawnFn, !deps.spawn);
    if (opts.signal?.aborted) fail("Đã hủy dựng video.");

    const readyMs = opts.readyTimeoutMs ?? 30_000;
    /** One browser page loaded with the project and waiting for __ready / __seek. */
    const openSession = async (): Promise<PageSession> => {
      const s = await launch({ browserPath, projectDir, signal: opts.signal, commandTimeoutMs: opts.frameTimeoutMs });
      sessions.push(s);
      await s.setViewport(opts.width, opts.height);
      await s.navigate(projectFileUrl(projectDir, indexFile), readyMs);
      let hasSeek: unknown;
      try {
        hasSeek = await s.evaluate(
          "(async () => { if (window.__ready) await window.__ready; if (document.fonts && document.fonts.ready) await document.fonts.ready; return typeof window.__seek === 'function'; })()",
          readyMs,
        );
      } catch (e) {
        const errs = s.pageErrors();
        const detail = errs.length ? ` Lỗi trong trang: ${errs.slice(0, 3).join(" ; ")}` : "";
        fail(`Trang không sẵn sàng (window.__ready lỗi hoặc quá hạn ${Math.round(readyMs / 1000)}s): ${(e as Error).message}.${detail}`);
      }
      if (hasSeek !== true) {
        const errs = s.pageErrors();
        fail(errs.length ? `${MISSING_SEEK_MESSAGE} Lỗi trong trang: ${errs.slice(0, 3).join(" ; ")}` : MISSING_SEEK_MESSAGE);
      }
      return s;
    };

    // Frame cache: a finished capture of exactly this page and these parameters is replayed from disk (no browser).
    const cache = tune.cache;
    const cached = !!cache && cacheComplete(cache.dir, cache.key, plan.totalFrames) && !!fsp.readFile;
    if (!cached) {
      const wanted = Math.min(CV_FLOOR_LIMITS.workers[1], Math.max(1, Math.round(tune.workers ?? 1)), plan.totalFrames);
      await openSession();
      if (wanted > 1) await Promise.all(Array.from({ length: wanted - 1 }, () => openSession()));
    }

    const outAbs = path.resolve(opts.outFile);
    await fsp.mkdir(path.dirname(outAbs), { recursive: true });
    if (opts.framesDir) await fsp.mkdir(opts.framesDir, { recursive: true });
    if (cache && !cached) {
      await fsp.rm(cache.dir, { recursive: true, force: true });
      await fsp.mkdir(cache.dir, { recursive: true });
    }
    tmpOut = `${outAbs}.part.mp4`;

    const args = buildFfmpegArgs({
      fps: plan.fps,
      outFile: tmpOut,
      encoder,
      quality: opts.quality,
      durationSec: plan.totalFrames / plan.fps,
      audioFile: opts.audioFile,
      input: { kind: "pipe", codec: "mjpeg" },
      tune: { crf: spec.crf, x264Preset: spec.x264Preset, nvencCq: spec.nvencCq, nvencPreset: spec.nvencPreset, bitrateKbps: tune.bitrateKbps ?? null },
    });
    ffmpeg = spawnFn(ffmpegPath, args);
    let ffErr = "";
    ffmpeg.stderr?.on("data", (d: Buffer) => {
      if (ffErr.length < 8000) ffErr += d.toString("utf8");
    });
    ffmpeg.stdout?.resume();
    const closePromise = waitClose(ffmpeg);

    const frameMs = opts.frameTimeoutMs ?? 30_000;
    const jpegQuality = opts.quality === "draft" ? 70 : spec.jpeg;
    const grab = async (s: PageSession, i: number): Promise<Buffer> => {
      const t = (opts.startSec ?? 0) + i / plan.fps;
      try {
        await s.evaluate(`Promise.resolve(window.__seek(${JSON.stringify(t)})).then(() => 0)`, frameMs);
      } catch (e) {
        fail(`__seek(${t.toFixed(3)}) bị lỗi ở khung ${i}: ${(e as Error).message}`);
      }
      return s.screenshot({ format: "jpeg", quality: jpegQuality, width: opts.width, height: opts.height, scale: plan.scale });
    };

    // Frames are captured in groups of one per page (in parallel) and always handed to ffmpeg in order.
    const group = Math.max(1, sessions.length);
    for (let first = 0; first < plan.totalFrames; first += group) {
      if (opts.signal?.aborted) fail("Đã hủy dựng video.");
      const idx = Array.from({ length: Math.min(group, plan.totalFrames - first) }, (_, k) => first + k);
      const jpgs = cached ? await Promise.all(idx.map((i) => fsp.readFile!(path.join(cache!.dir, formatFrameName(i))))) : await Promise.all(idx.map((i, k) => grab(sessions[k]!, i)));
      for (let k = 0; k < idx.length; k++) {
        const i = idx[k]!;
        const jpg = jpgs[k]!;
        if (opts.framesDir) await fsp.writeFile(path.join(opts.framesDir, formatFrameName(i)), jpg);
        if (cache && !cached) await fsp.writeFile(path.join(cache.dir, formatFrameName(i)), jpg);
        try {
          await writeChunk(ffmpeg, jpg);
        } catch {
          // ffmpeg died; surface its own message below
          const code = await closePromise;
          fail(`ffmpeg dừng giữa chừng (mã ${code ?? "?"}): ${ffErr.trim().split("\n").slice(-3).join(" | ")}`);
        }
        opts.onProgress?.(i + 1, plan.totalFrames);
      }
    }

    ffmpeg.stdin?.end();
    const code = await closePromise;
    if (code !== 0) fail(`ffmpeg lỗi (mã ${code ?? "?"}): ${ffErr.trim().split("\n").slice(-3).join(" | ")}`);
    await fsp.rm(outAbs, { force: true });
    await fsp.rename(tmpOut, outAbs);
    tmpOut = null;
    if (cache && !cached) markCacheComplete(cache.dir, cache.key, plan.totalFrames);

    const elapsedSec = Math.max(0.001, (now() - started) / 1000);
    return {
      ok: true,
      file: outAbs,
      frames: plan.totalFrames,
      seconds: plan.totalFrames / plan.fps,
      encoder,
      width: plan.outWidth,
      height: plan.outHeight,
      fps: plan.fps,
      elapsedSec,
      framesPerSec: plan.totalFrames / elapsedSec,
      workers: sessions.length,
      fromCache: cached,
    };
  } catch (e) {
    const message = e instanceof RenderError ? e.message : e instanceof Error ? e.message : "Lỗi không xác định khi dựng video.";
    return { ok: false, error: safe(message) };
  } finally {
    if (ffmpeg && ffmpeg.exitCode === null) {
      try {
        ffmpeg.stdin?.destroy();
        ffmpeg.kill();
      } catch {
        /* ignore */
      }
    }
    for (const s of sessions) {
      try {
        await s.close();
      } catch {
        /* ignore */
      }
    }
    sessions = [];
    if (tmpOut) {
      try {
        await fsp.rm(tmpOut, { force: true });
      } catch {
        /* ignore */
      }
    }
  }
}
