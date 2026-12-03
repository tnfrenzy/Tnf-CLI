import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RoleLibrary, type LibraryItem } from "../../src/core/roles/role-library.js";
import { splitLibraryItems, skillHintsByRole } from "../../src/core/run/library-skills.js";
import { planLibraryAppend } from "../../src/core/run/run-input.js";
import { buildRunSkillDir, removeRunSkillDir, sweepRunSkillDirs } from "../../src/core/run/run-skill-dir.js";
import { skillPermissionRule } from "../../src/core/run/skill-dir-support.js";

// Integration of the pure pieces (split -> build dir -> hints -> cleanup, and the paste fallback). The launch-level
// wiring (detect injection, --add-dir argv, notices) is covered by library-skills-launch.test.ts; these cases drive
// the same functions directly so each branch is asserted without spawning the fake CLI.
const KB = 1024;
let tmp: string;
let lib: RoleLibrary;

const item = (id: string, name: string, type: "skill" | "prompt", content: string, roleIds: string[] = []): LibraryItem => ({
  id, name, type, content, roleIds, createdAt: 1,
});

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-libint-"));
  lib = new RoleLibrary(path.join(tmp, "lib"), () => ["implementer"]);
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("library skills integration", () => {
  it("on-demand: builds the per-run dir outside the worktree, hints carry the slug, permission rule is derived", () => {
    const dataDir = path.join(tmp, "data");
    const items = [
      item("i1", "impl skill", "skill", "Impl description.\n\nIMPL-BODY", ["implementer"]),
      item("i2", "coord skill", "skill", "Coord description.\n\nCOORD-BODY"),
      item("i3", "a prompt", "prompt", "PROMPT-BODY"),
    ];
    const { inline, onDemand } = splitLibraryItems(items, "ondemand");
    expect(inline.map((i) => i.id)).toEqual(["i3"]);
    expect(onDemand.map((i) => i.id)).toEqual(["i1", "i2"]);

    const res = buildRunSkillDir({ dataDir, runId: "run-a", items: onDemand });
    expect(res.addDir).toBe(path.join(path.resolve(dataDir), "run-skills", "run-a"));
    expect(res.addDir.includes(`${path.sep}.claude${path.sep}`)).toBe(false);
    expect(res.addDir.startsWith(path.join(os.homedir(), ".claude"))).toBe(false);
    for (const s of res.skills) {
      expect(fs.existsSync(path.join(res.addDir, ".claude", "skills", s.slug, "SKILL.md"))).toBe(true);
      expect(skillPermissionRule(s.slug)).toContain(s.slug);
    }
    const hints = skillHintsByRole(res.skills, onDemand);
    const [implSlug, coordSlug] = res.skills.map((s) => s.slug);
    expect(hints.byRole["implementer"]!.join("\n")).toContain(implSlug);
    expect(hints.coordinator.join("\n")).toContain(coordSlug);
    expect(JSON.stringify(hints)).not.toContain("IMPL-BODY");

    // inline remainder goes through the paste plan
    const plan = planLibraryAppend(inline, ["implementer"], lib);
    expect(plan.coordinator.join("\n")).toContain("PROMPT-BODY");
  });

  it("fallback (unsupported / inline mode): no dir is built and everything is pasted", () => {
    const dataDir = path.join(tmp, "data");
    const items = [item("i1", "my skill", "skill", "SKILL-BODY", ["implementer"]), item("i2", "my prompt", "prompt", "PROMPT-BODY")];
    const { inline, onDemand } = splitLibraryItems(items, "inline");
    expect(onDemand).toHaveLength(0);
    expect(inline).toHaveLength(2);
    // the launcher only calls buildRunSkillDir for on-demand items, so nothing exists on disk
    expect(fs.existsSync(path.join(dataDir, "run-skills"))).toBe(false);
    const plan = planLibraryAppend(inline, ["implementer"], lib);
    expect(plan.byRole["implementer"]!.join("\n")).toContain("SKILL-BODY");
    expect(plan.coordinator.join("\n")).toContain("PROMPT-BODY");
  });

  it("cleanup: removeRunSkillDir deletes the dir and sweepRunSkillDirs removes orphans, returning the count", () => {
    const dataDir = path.join(tmp, "data");
    const mk = (runId: string) => buildRunSkillDir({ dataDir, runId, items: [item(`id-${runId}`, `skill ${runId}`, "skill", "Desc.\n\nBODY")] });
    const a = mk("run-a");
    const b = mk("run-b");
    const c = mk("run-c");
    removeRunSkillDir(dataDir, "run-a");
    expect(fs.existsSync(a.addDir)).toBe(false);
    expect(sweepRunSkillDirs(dataDir, new Set(["run-b"]))).toBe(1);
    expect(fs.existsSync(b.addDir)).toBe(true);
    expect(fs.existsSync(c.addDir)).toBe(false);
    expect(sweepRunSkillDirs(path.join(tmp, "missing"), new Set())).toBe(0);
  });

  it("64 KB cap applies only to pasted text: large on-demand skills pass, the same skills pasted are rejected", () => {
    const dataDir = path.join(tmp, "data");
    const big = [
      item("b1", "big one", "skill", "A".repeat(40 * KB)),
      item("b2", "big two", "skill", "B".repeat(40 * KB)),
    ];
    const { inline, onDemand } = splitLibraryItems(big, "ondemand");
    expect(planLibraryAppend(inline, ["implementer"], lib).totalBytes).toBe(0);
    const res = buildRunSkillDir({ dataDir, runId: "run-big", items: onDemand });
    expect(res.skills).toHaveLength(2);
    expect(() => planLibraryAppend(big, ["implementer"], lib)).toThrow(/vượt giới hạn 64 KB/);
  });
});
