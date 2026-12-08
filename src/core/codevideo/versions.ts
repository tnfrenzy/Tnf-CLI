// Version history of the page of one project: a snapshot of index.html, scenes/ and the brand files is taken before every
// change that rewrites them (Claude build or revise, scene edit, restore), so the user can go back. Assets and rendered
// videos are not copied (large, and they do not change with the page). The newest MAX_VERSIONS snapshots are kept.
import fs from "node:fs";
import path from "node:path";
import { CvError, type CvVersionMeta, type VersionReason } from "./types.js";

export const MAX_VERSIONS = 10;
const DIR = "versions";
/** Page files that belong to a snapshot (relative to the project folder). */
const PAGE_ENTRIES = ["index.html", "scenes", "brand.js", "brand.json"] as const;

export type { CvVersionMeta, VersionReason };

const ID_RE = /^v\d{14}-\d{2}$/;
const isVersionId = (v: unknown): v is string => typeof v === "string" && ID_RE.test(v);

const stamp = (d: Date): string => d.toISOString().replace(/\D/g, "").slice(0, 14);

function removeVersionDir(dir: string, id: string): void {
  fs.rmSync(path.join(dir, DIR, id), { recursive: true, force: true });
}

export function listVersions(dir: string): CvVersionMeta[] {
  const root = path.join(dir, DIR);
  if (!fs.existsSync(root)) return [];
  const out: CvVersionMeta[] = [];
  for (const id of fs.readdirSync(root)) {
    if (!isVersionId(id)) continue;
    try {
      const m = JSON.parse(fs.readFileSync(path.join(root, id, "meta.json"), "utf8")) as CvVersionMeta;
      if (m && m.id === id) out.push(m);
    } catch {
      /* damaged snapshot: ignored */
    }
  }
  return out.sort((a, b) => b.id.localeCompare(a.id));
}

/** Copies the page files into versions/<id>/; returns null when the page has nothing to save yet. */
export function snapshotVersion(
  dir: string,
  info: { reason: VersionReason; note?: string; duration: number; genre?: string | undefined; style?: string | undefined },
  now: Date = new Date(),
): CvVersionMeta | null {
  if (!fs.existsSync(path.join(dir, "index.html"))) return null;
  const base = stamp(now);
  let id = `v${base}-00`;
  for (let n = 1; fs.existsSync(path.join(dir, DIR, id)); n++) id = `v${base}-${String(n).padStart(2, "0")}`;
  const target = path.join(dir, DIR, id);
  fs.mkdirSync(target, { recursive: true });
  for (const e of PAGE_ENTRIES) {
    const src = path.join(dir, e);
    if (fs.existsSync(src)) fs.cpSync(src, path.join(target, "files", e), { recursive: true });
  }
  const meta: CvVersionMeta = {
    id,
    createdAt: now.toISOString(),
    reason: info.reason,
    note: (info.note ?? "").replace(/\s+/g, " ").trim().slice(0, 120),
    duration: info.duration,
    ...(info.genre ? { genre: info.genre } : {}),
    ...(info.style ? { style: info.style } : {}),
  };
  fs.writeFileSync(path.join(target, "meta.json"), JSON.stringify(meta, null, 2), "utf8");
  for (const old of listVersions(dir).slice(MAX_VERSIONS)) removeVersionDir(dir, old.id);
  return meta;
}

/** Puts the page files of a snapshot back (the caller snapshots the current page first). Returns the snapshot's meta. */
export function restoreVersionFiles(dir: string, id: string): CvVersionMeta {
  if (!isVersionId(id)) throw new CvError("Mã phiên bản không hợp lệ.", 400);
  const meta = listVersions(dir).find((v) => v.id === id);
  if (!meta) throw new CvError("Không tìm thấy phiên bản này.", 404);
  const files = path.join(dir, DIR, id, "files");
  if (!fs.existsSync(path.join(files, "index.html"))) throw new CvError("Phiên bản này bị hỏng (thiếu index.html).", 409);
  for (const e of PAGE_ENTRIES) {
    fs.rmSync(path.join(dir, e), { recursive: true, force: true });
    const src = path.join(files, e);
    if (fs.existsSync(src)) fs.cpSync(src, path.join(dir, e), { recursive: true });
  }
  return meta;
}
