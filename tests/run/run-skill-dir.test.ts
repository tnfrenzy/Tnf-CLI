import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MAX_RUN_SKILLS,
  MAX_RUN_SKILL_BYTES,
  buildRunSkillDir,
  removeRunSkillDir,
  sweepRunSkillDirs
} from "../../src/core/run/run-skill-dir.js";
import { validateAgentSkillMd } from "../../src/core/roles/agent-skill-validate.js";
import type { LibraryItem } from "../../src/core/roles/role-library.js";

let dataDir: string;

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-rsd-"));
});
afterEach(() => {
  fs.rmSync(dataDir, { recursive: true, force: true });
});

function item(n: number, name?: string, content?: string): LibraryItem {
  return {
    id: `item-${n}`,
    name: name ?? `Skill so ${n}`,
    type: "skill",
    content: content ?? `# Tieu de ${n}\n\nNoi dung ${n}.`,
    roleIds: [],
    createdAt: 1
  };
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const runsBase = () => path.join(dataDir, "run-skills");

describe("buildRunSkillDir", () => {
  it("writes only SKILL.md files under .claude/skills/<slug>", () => {
    const res = buildRunSkillDir({ dataDir, runId: "run-1", items: [item(1), item(2)] });
    expect(res.addDir).toBe(path.join(dataDir, "run-skills", "run-1"));
    expect(res.skills).toHaveLength(2);
    expect(res.skills.map((s) => s.itemId)).toEqual(["item-1", "item-2"]);
    for (const s of res.skills) {
      expect(s.bytes).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(0);
    }
    const files = walk(res.addDir)
      .map((f) => path.relative(res.addDir, f).split(path.sep).join("/"))
      .sort();
    expect(files).toEqual(res.skills.map((s) => `.claude/skills/${s.slug}/SKILL.md`).sort());
    for (const { slug, bytes } of res.skills) {
      const file = path.join(res.addDir, ".claude", "skills", slug, "SKILL.md");
      const md = fs.readFileSync(file, "utf8");
      expect(Buffer.byteLength(md, "utf8")).toBe(bytes);
      expect(validateAgentSkillMd(md, slug)).toEqual([]);
    }
  });

  it("rejects 31 items with a Vietnamese error and creates nothing; 30 pass", () => {
    const many = Array.from({ length: MAX_RUN_SKILLS + 1 }, (_, i) => item(i));
    expect(() => buildRunSkillDir({ dataDir, runId: "run-big", items: many })).toThrow(/Quá nhiều skill/);
    expect(fs.existsSync(path.join(runsBase(), "run-big"))).toBe(false);
    const ok = buildRunSkillDir({ dataDir, runId: "run-ok", items: many.slice(0, MAX_RUN_SKILLS) });
    expect(ok.skills).toHaveLength(MAX_RUN_SKILLS);
  });

  it("rejects an oversized item and leaves no directory", () => {
    const huge = item(1, "Huge", "x".repeat(MAX_RUN_SKILL_BYTES + 10));
    expect(() => buildRunSkillDir({ dataDir, runId: "run-huge", items: [item(2), huge] })).toThrow(/quá lớn/);
    expect(fs.existsSync(path.join(runsBase(), "run-huge"))).toBe(false);
  });

  it("rejects escaping runIds without creating anything outside dataDir", () => {
    for (const bad of ["../x", "a/b", "..", "", "C:\\x"]) {
      expect(() => buildRunSkillDir({ dataDir, runId: bad, items: [item(1)] })).toThrow(/Mã lần chạy không hợp lệ/);
    }
    expect(fs.existsSync(path.join(path.dirname(dataDir), "x"))).toBe(false);
    expect(fs.existsSync(runsBase())).toBe(false);
  });

  it("keeps path-like item names inside the root", () => {
    const res = buildRunSkillDir({ dataDir, runId: "run-evil", items: [item(1, "../../evil"), item(2, "..\\..\\evil2")] });
    for (const f of walk(res.addDir)) {
      expect(f.startsWith(res.addDir + path.sep)).toBe(true);
    }
    expect(walk(dataDir).every((f) => f.startsWith(res.addDir + path.sep))).toBe(true);
    for (const { slug: s } of res.skills) expect(s).toMatch(/^lib-[a-z0-9-]+$/);
  });
});

describe("removeRunSkillDir", () => {
  it("removes the run and never touches outside run-skills", () => {
    buildRunSkillDir({ dataDir, runId: "run-a", items: [item(1)] });
    buildRunSkillDir({ dataDir, runId: "run-b", items: [item(2)] });
    const victim = path.join(dataDir, "victim");
    fs.mkdirSync(victim);
    const sentinel = path.join(victim, "keep.txt");
    fs.writeFileSync(sentinel, "x");
    const outside = path.join(dataDir, "sentinel.txt");
    fs.writeFileSync(outside, "x");

    removeRunSkillDir(dataDir, "run-a");
    expect(fs.existsSync(path.join(runsBase(), "run-a"))).toBe(false);
    expect(fs.existsSync(path.join(runsBase(), "run-b"))).toBe(true);

    expect(() => removeRunSkillDir(dataDir, "..")).not.toThrow();
    expect(() => removeRunSkillDir(dataDir, "../victim")).not.toThrow();
    expect(fs.existsSync(sentinel)).toBe(true);
    expect(fs.existsSync(outside)).toBe(true);
    expect(fs.existsSync(path.join(runsBase(), "run-b"))).toBe(true);
  });
});

describe("sweepRunSkillDirs", () => {
  it("keeps listed runs and removes the rest", () => {
    buildRunSkillDir({ dataDir, runId: "keep-1", items: [item(1)] });
    buildRunSkillDir({ dataDir, runId: "drop-1", items: [item(2)] });
    buildRunSkillDir({ dataDir, runId: "drop-2", items: [item(3)] });
    const removed = sweepRunSkillDirs(dataDir, new Set(["keep-1"]));
    expect(removed).toBe(2);
    expect(fs.existsSync(path.join(runsBase(), "keep-1"))).toBe(true);
    expect(fs.existsSync(path.join(runsBase(), "drop-1"))).toBe(false);
    expect(fs.existsSync(path.join(runsBase(), "drop-2"))).toBe(false);
    expect(sweepRunSkillDirs(dataDir, new Set(["keep-1"]))).toBe(0);
  });

  it("does not throw when run-skills is missing", () => {
    expect(sweepRunSkillDirs(dataDir, new Set())).toBe(0);
  });
});
