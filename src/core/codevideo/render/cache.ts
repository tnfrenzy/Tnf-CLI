// Frame cache of the final render: captured frames are kept under out/.framecache so rendering an unchanged page
// again (for example only the audio changed) skips the browser. The key is a hash of everything the page is made of.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const FRAME_CACHE_DIR = path.join("out", ".framecache");
const MARKER = "complete.json";
const TEXT_LIMIT = 2 * 1024 * 1024;

function walk(root: string, rel: string, out: string[]): void {
  for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (rel === "" && (e.name === "out" || e.name === "versions" || e.name === "project.json" || e.name === "node_modules")) continue;
    if (e.isDirectory()) walk(root, r, out);
    else if (e.isFile()) out.push(r);
  }
}

/**
 * Hash of the project's page files (index.html, scenes, lib, brand, assets...) plus the render parameters.
 * Small files are hashed by content; big ones (footage) by name, size and modified time.
 */
export function hashProjectInputs(projectDir: string, params: Record<string, string | number | boolean>): string {
  const files: string[] = [];
  walk(projectDir, "", files);
  files.sort();
  const h = crypto.createHash("sha1");
  h.update(JSON.stringify(params, Object.keys(params).sort()));
  for (const f of files) {
    const abs = path.join(projectDir, f);
    const st = fs.statSync(abs);
    h.update(`\n${f}|${st.size}|`);
    if (st.size <= TEXT_LIMIT) h.update(fs.readFileSync(abs));
    else h.update(String(st.mtimeMs));
  }
  return h.digest("hex");
}

/** True when `dir` holds a finished capture of exactly `key` with `frames` frames. */
export function cacheComplete(dir: string, key: string, frames: number): boolean {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, MARKER), "utf8")) as { key?: unknown; frames?: unknown };
    return m.key === key && m.frames === frames;
  } catch {
    return false;
  }
}

export function markCacheComplete(dir: string, key: string, frames: number): void {
  fs.writeFileSync(path.join(dir, MARKER), JSON.stringify({ key, frames }), "utf8");
}

export function clearFrameCache(projectDir: string): void {
  fs.rmSync(path.join(projectDir, FRAME_CACHE_DIR), { recursive: true, force: true });
}
