// Scene timeline of a video project: read it from scenes/*.js, change one scene's length or move it, write it back.
// No Claude run is needed: each scene file holds its own `TNF.scene({ id, start, end, ... })` literal and animates in
// scene-local time, so only the two numbers (and the page's total duration) change. Pure text functions plus one thin
// file layer; a file that does not have the standard literal is simply not editable (reported, never guessed).
import fs from "node:fs";
import path from "node:path";
import { CV_LIMITS, CvError, type CvScene } from "./types.js";

export type { CvScene };

export type SceneOp = { op: "duration"; id: string; seconds: number } | { op: "move"; id: string; dir: "up" | "down" };

const MIN_SCENE_SECONDS = 0.5;

// TNF.scene({ id: 'intro', start: 0, end: 3, ...   (quotes, spaces and line breaks are free)
// Groups: 1 = text up to the start number, 2 = quote, 3 = id, 4 = start, 5 = text between, 6 = end.
const SCENE_RE = /(TNF\.scene\(\s*\{\s*id\s*:\s*(['"`])([\w-]+)\2\s*,\s*start\s*:\s*)(-?\d+(?:\.\d+)?)(\s*,\s*end\s*:\s*)(-?\d+(?:\.\d+)?)/g;
const START_RE = /(TNF\.start\(\s*\{\s*duration\s*:\s*)(-?\d+(?:\.\d+)?)/;

const round = (v: number): number => Math.round(v * 1000) / 1000;

/** Scenes found in the text of one file, in file order. */
export function parseScenesText(file: string, text: string): CvScene[] {
  const out: CvScene[] = [];
  for (const m of text.matchAll(SCENE_RE)) out.push({ id: m[3]!, file, start: Number(m[4]), end: Number(m[6]) });
  return out;
}

/** New start/end written into the scene literals of one file (matched by id); other text is untouched. */
export function rewriteScenesText(text: string, times: ReadonlyMap<string, { start: number; end: number }>): string {
  return text.replace(SCENE_RE, (whole, head: string, _q: string, id: string, _a: string, mid: string) => {
    const t = times.get(id);
    return t ? `${head}${round(t.start)}${mid}${round(t.end)}` : whole;
  });
}

/** Sets the total duration in `TNF.start({ duration: N, ...` of index.html; null when the page has no such literal. */
export function rewriteDurationText(html: string, seconds: number): string | null {
  return START_RE.test(html) ? html.replace(START_RE, (_w, head: string) => `${head}${round(seconds)}`) : null;
}

export function pageDurationText(html: string): number | null {
  const m = START_RE.exec(html);
  return m ? Number(m[2]) : null;
}

/** Pure edit of a timeline. "duration" shifts later scenes by the change (gaps and overlaps stay); "move" swaps with the neighbour and lays the scenes end to end. */
export function planSceneEdit(scenes: readonly CvScene[], op: SceneOp): CvScene[] {
  const sorted = [...scenes].sort((a, b) => a.start - b.start || a.end - b.end);
  const i = sorted.findIndex((s) => s.id === op.id);
  if (i < 0) throw new CvError("Không tìm thấy cảnh này.", 404);
  if (op.op === "duration") {
    if (!Number.isFinite(op.seconds) || op.seconds < MIN_SCENE_SECONDS || op.seconds > CV_LIMITS.maxDuration) {
      throw new CvError(`Thời lượng cảnh phải từ ${MIN_SCENE_SECONDS} đến ${CV_LIMITS.maxDuration} giây.`, 400);
    }
    const cur = sorted[i]!;
    const delta = round(op.seconds) - round(cur.end - cur.start);
    return sorted.map((s, k) => (k < i ? { ...s } : k === i ? { ...s, end: round(s.end + delta) } : { ...s, start: round(s.start + delta), end: round(s.end + delta) }));
  }
  const j = op.dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= sorted.length) throw new CvError("Cảnh đã ở đầu hoặc cuối dòng thời gian.", 400);
  const order = [...sorted];
  [order[i], order[j]] = [order[j]!, order[i]!];
  let t = Math.min(...sorted.map((s) => s.start));
  return order.map((s) => {
    const len = round(s.end - s.start);
    const next = { ...s, start: round(t), end: round(t + len) };
    t += len;
    return next;
  });
}

export function totalOf(scenes: readonly CvScene[]): number {
  return round(Math.max(0, ...scenes.map((s) => s.end)));
}

function sceneFiles(dir: string): string[] {
  const sd = path.join(dir, "scenes");
  if (!fs.existsSync(sd)) return [];
  return fs.readdirSync(sd).filter((f) => f.endsWith(".js")).sort().map((f) => `scenes/${f}`);
}

/** Scenes of a project folder, sorted by start time. Duplicate ids are kept (and make the project not editable). */
export function readScenes(dir: string): CvScene[] {
  const all: CvScene[] = [];
  for (const rel of sceneFiles(dir)) all.push(...parseScenesText(rel, fs.readFileSync(path.join(dir, rel), "utf8")));
  return all.sort((a, b) => a.start - b.start || a.end - b.end);
}

/**
 * Applies one edit to the files of the project folder. Everything is computed and checked first (ids unique, the page
 * has its duration literal, the new total is within limits); only then are the files written. Returns the new timeline.
 */
export function applySceneEdit(dir: string, op: SceneOp): { scenes: CvScene[]; duration: number } {
  const before = readScenes(dir);
  if (before.length === 0) throw new CvError("Dự án chưa có cảnh nào ở dạng chuẩn để chỉnh.", 409);
  if (new Set(before.map((s) => s.id)).size !== before.length) throw new CvError("Có hai cảnh trùng mã, hãy nhờ Claude sửa trước khi chỉnh.", 409);
  const after = planSceneEdit(before, op);
  const duration = totalOf(after);
  if (duration < CV_LIMITS.minDuration || duration > CV_LIMITS.maxDuration) {
    throw new CvError(`Tổng thời lượng phải từ ${CV_LIMITS.minDuration} đến ${CV_LIMITS.maxDuration} giây (sau khi sửa là ${duration}).`, 400);
  }
  const indexPath = path.join(dir, "index.html");
  const html = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, "utf8") : "";
  const newHtml = rewriteDurationText(html, duration);
  if (newHtml === null) throw new CvError("Không tìm thấy dòng thời lượng trong index.html để cập nhật.", 409);
  const writes = new Map<string, string>([["index.html", newHtml]]);
  for (const rel of new Set(after.map((s) => s.file))) {
    const times = new Map(after.filter((s) => s.file === rel).map((s) => [s.id, { start: s.start, end: s.end }] as const));
    writes.set(rel, rewriteScenesText(fs.readFileSync(path.join(dir, rel), "utf8"), times));
  }
  for (const [rel, text] of writes) fs.writeFileSync(path.join(dir, rel), text, "utf8");
  return { scenes: readScenes(dir), duration };
}
