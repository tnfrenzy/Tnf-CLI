/**
 * Per-run skill directory: <dataDir>/run-skills/<runId>/.claude/skills/<slug>/SKILL.md.
 * The root lives under dataDir (never inside a worktree) and is passed to the CLI as an add-dir.
 * Only SKILL.md files are written, never with execute permission.
 */
import { lstatSync, mkdirSync, readdirSync, rmSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { validateAgentSkillMd } from "../roles/agent-skill-validate.js";
import { librarySkillDescription, librarySkillSlug, renderLibrarySkillMd } from "../roles/library-skill-md.js";
import type { LibraryItem } from "../roles/role-library.js";
import { SkillError, resolveInside, validateSlug } from "../skill-workshop/package.js";

export const MAX_RUN_SKILLS = 30;
export const MAX_RUN_SKILL_BYTES = 128 * 1024;

export interface RunSkillDir {
  /** Pass this to the CLI as the add-dir. */
  addDir: string;
  /** Skills written, in order. bytes = byte length of the rendered SKILL.md. */
  skills: { slug: string; itemId: string; description: string; bytes: number }[];
}

const RUN_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

function runSkillsBase(dataDir: string): string {
  return path.resolve(dataDir, "run-skills");
}

function toVietnamese(err: unknown): Error {
  if (err instanceof SkillError) return err;
  const detail = err instanceof Error ? err.message : String(err);
  return new Error(`Không dựng được thư mục skill cho lần chạy: ${detail}`);
}

export function buildRunSkillDir(opts: { dataDir: string; runId: string; items: LibraryItem[] }): RunSkillDir {
  const { dataDir, runId, items } = opts;
  if (typeof runId !== "string" || !RUN_ID_RE.test(runId)) {
    throw new Error("Mã lần chạy không hợp lệ: chỉ dùng chữ, số, gạch ngang, gạch dưới, tối đa 64 ký tự.");
  }
  if (items.length > MAX_RUN_SKILLS) {
    throw new Error(`Quá nhiều skill cho một lần chạy: ${items.length} (tối đa ${MAX_RUN_SKILLS}).`);
  }
  const base = runSkillsBase(dataDir);
  const root = resolveInside(base, runId);
  try {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root, { recursive: true });
    const taken = new Set<string>();
    const skills: RunSkillDir["skills"] = [];
    for (const item of items) {
      const slug = librarySkillSlug(item, taken);
      validateSlug(slug);
      const md = renderLibrarySkillMd(item, slug);
      const bytes = Buffer.byteLength(md, "utf8");
      if (bytes > MAX_RUN_SKILL_BYTES) {
        throw new Error(`Skill "${slug}" quá lớn: ${Math.round(bytes / 1024)} KB (tối đa ${MAX_RUN_SKILL_BYTES / 1024} KB).`);
      }
      const errors = validateAgentSkillMd(md, slug);
      if (errors.length > 0) {
        throw new Error(`Skill "${slug}" không hợp lệ: ${errors.join("; ")}`);
      }
      const file = resolveInside(root, `.claude/skills/${slug}/SKILL.md`);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, md, { encoding: "utf8", mode: 0o644 });
      skills.push({ slug, itemId: item.id, description: librarySkillDescription(item), bytes });
    }
    return { addDir: root, skills };
  } catch (err) {
    try {
      rmSync(root, { recursive: true, force: true });
    } catch {
      // best effort
    }
    throw toVietnamese(err);
  }
}

function removeAt(base: string, name: string): boolean {
  try {
    const target = resolveInside(base, name);
    if (target === base) return false;
    let st;
    try {
      st = lstatSync(target);
    } catch {
      return false;
    }
    if (st.isSymbolicLink()) {
      try {
        unlinkSync(target);
      } catch {
        rmdirSync(target);
      }
    } else {
      rmSync(target, { recursive: true, force: true });
    }
    return true;
  } catch {
    return false;
  }
}

export function removeRunSkillDir(dataDir: string, runId: string): void {
  try {
    if (typeof runId !== "string" || !RUN_ID_RE.test(runId)) return;
    removeAt(runSkillsBase(dataDir), runId);
  } catch {
    // never throws
  }
}

/** Remove every run directory not listed in keepRunIds; returns how many were removed. */
export function sweepRunSkillDirs(dataDir: string, keepRunIds: Set<string>): number {
  let removed = 0;
  try {
    const keep = keepRunIds;
    const base = runSkillsBase(dataDir);
    let names: string[];
    try {
      names = readdirSync(base);
    } catch {
      return removed;
    }
    for (const name of names) {
      if (keep.has(name)) continue;
      if (removeAt(base, name)) removed++;
    }
  } catch {
    // never throws
  }
  return removed;
}
