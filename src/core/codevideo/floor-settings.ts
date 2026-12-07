// Settings of ONE floor (one video project) of the Video Studio tower. They are stored in the project's own
// project.json, never for the whole building. Pure (no node imports): the UI imports this file directly.
//
// Where the options come from (see docs/codevideo-genres-styles.md, "Render options considered"):
//  - preset / bitrate: Manim -ql/-qm/-qh quality flags, Remotion --crf, ffmpeg x264 presets;
//  - workers: Remotion --concurrency (several browser pages capture frames at once);
//  - frameCache: Remotion/Revideo style reuse of frames that did not change;
//  - previewScale: Remotion --scale, used for the light draft and quick preview.
import { CvError } from "./types.js";

export type CvPreset = "fast" | "balanced" | "quality" | "small";

export interface CvPresetSpec {
  /** x264 constant rate factor (lower = better and bigger). */
  crf: number;
  x264Preset: string;
  /** NVENC constant quality and preset when a GPU encoder is present. */
  nvencCq: number;
  nvencPreset: string;
  /** JPEG quality of the captured frames (50-100). */
  jpeg: number;
}

export const CV_PRESETS: Readonly<Record<CvPreset, CvPresetSpec>> = {
  fast: { crf: 24, x264Preset: "veryfast", nvencCq: 25, nvencPreset: "p3", jpeg: 80 },
  balanced: { crf: 21, x264Preset: "medium", nvencCq: 22, nvencPreset: "p4", jpeg: 88 },
  quality: { crf: 18, x264Preset: "medium", nvencCq: 19, nvencPreset: "p5", jpeg: 92 },
  small: { crf: 27, x264Preset: "slow", nvencCq: 29, nvencPreset: "p5", jpeg: 85 },
};

export const CV_PRESET_IDS = Object.keys(CV_PRESETS) as CvPreset[];

export interface CvFloorSettings {
  /** How many times the coder looks at a draft contact sheet and fixes it (0 to 3). */
  reviewRounds: number;
  /** Final render preset. */
  preset: CvPreset;
  /** Target bitrate in kbit/s; null = constant quality from the preset. */
  bitrateKbps: number | null;
  /** Browser pages capturing frames in parallel (1 to 4). */
  workers: number;
  /** Keep captured frames of the final render so an unchanged page is not captured again. */
  frameCache: boolean;
  /** Size factor of the light draft / quick preview (0.25 to 1). */
  previewScale: number;
}

export const CV_FLOOR_DEFAULTS: Readonly<CvFloorSettings> = {
  reviewRounds: 1,
  preset: "quality",
  bitrateKbps: null,
  workers: 1,
  frameCache: false,
  previewScale: 0.5,
};

export const CV_FLOOR_LIMITS = {
  reviewRounds: [0, 3],
  workers: [1, 4],
  bitrateKbps: [300, 80000],
  previewScale: [0.25, 1],
} as const;

const inRange = (v: unknown, [lo, hi]: readonly [number, number]): v is number => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

/**
 * Settings from untrusted input on top of `base`. strict = true (API writes) throws a Vietnamese CvError for a bad
 * value; strict = false (reading project.json) quietly keeps the base value instead.
 */
export function parseFloorSettings(input: unknown, base: CvFloorSettings = CV_FLOOR_DEFAULTS, strict = false): CvFloorSettings {
  const o = (input && typeof input === "object" && !Array.isArray(input) ? input : {}) as Record<string, unknown>;
  const out: CvFloorSettings = { ...base };
  const bad = (msg: string): void => {
    if (strict) throw new CvError(msg, 400);
  };
  if (o.reviewRounds !== undefined) {
    if (inRange(o.reviewRounds, CV_FLOOR_LIMITS.reviewRounds) && Number.isInteger(o.reviewRounds)) out.reviewRounds = o.reviewRounds;
    else bad("Số vòng tự kiểm phải là số nguyên từ 0 đến 3.");
  }
  if (o.preset !== undefined) {
    if (typeof o.preset === "string" && (CV_PRESET_IDS as string[]).includes(o.preset)) out.preset = o.preset as CvPreset;
    else bad("Mức chất lượng không hợp lệ.");
  }
  if (o.bitrateKbps !== undefined) {
    if (o.bitrateKbps === null) out.bitrateKbps = null;
    else if (inRange(o.bitrateKbps, CV_FLOOR_LIMITS.bitrateKbps)) out.bitrateKbps = Math.round(o.bitrateKbps);
    else bad("Bitrate phải từ 300 đến 80000 kbps (hoặc để trống).");
  }
  if (o.workers !== undefined) {
    if (inRange(o.workers, CV_FLOOR_LIMITS.workers) && Number.isInteger(o.workers)) out.workers = o.workers;
    else bad("Số luồng dựng phải là số nguyên từ 1 đến 4.");
  }
  if (o.frameCache !== undefined) {
    if (typeof o.frameCache === "boolean") out.frameCache = o.frameCache;
    else bad("Bộ nhớ đệm khung hình phải là bật hoặc tắt.");
  }
  if (o.previewScale !== undefined) {
    if (inRange(o.previewScale, CV_FLOOR_LIMITS.previewScale)) out.previewScale = Math.round(o.previewScale * 100) / 100;
    else bad("Kích thước xem trước phải từ 0.25 đến 1.");
  }
  return out;
}

/** Rough size of the output in MB for a bitrate (video only), to show next to the field. */
export function estimateSizeMb(bitrateKbps: number, durationSec: number): number {
  return Math.round(((bitrateKbps * 1000 * durationSec) / 8 / 1024 / 1024) * 10) / 10;
}
