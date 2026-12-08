import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MIN_SKILL_DIR_VERSION,
  _resetSkillDirCache,
  decideSkillDirSupport,
  detectSkillDirSupport,
  detectWithConclusion,
  skillPermissionRule,
} from "../../src/core/run/skill-dir-support.js";

const env = { PATH: "x" } as NodeJS.ProcessEnv;
function opts(exec: (b: string, a: string[], e: NodeJS.ProcessEnv) => Promise<string>, extra: Record<string, unknown> = {}) {
  return { provider: "claude", binaryPath: "/bin/claude", argsPrefix: [] as string[], env, exec, ...extra };
}

describe("skill-dir-support", () => {
  beforeEach(() => _resetSkillDirCache());

  it("rejects non-claude provider without exec", async () => {
    const exec = vi.fn(async () => "9.9.9");
    const r = await detectSkillDirSupport(opts(exec, { provider: "codex" }));
    expect(r.supported).toBe(false);
    expect(r.reason).toContain("codex");
    expect(exec).not.toHaveBeenCalled();
  });

  it("claude with narrowed conclusion is unsupported without exec", async () => {
    const exec = vi.fn(async () => "9.9.9");
    const r = await detectSkillDirSupport(opts(exec));
    expect(r.supported).toBe(false);
    expect(r.reason.length).toBeGreaterThan(0);
    expect(exec).not.toHaveBeenCalled();
  });

  it("low version is unsupported with reason", async () => {
    const r = await detectWithConclusion(opts(async () => "2.1.31 (Claude Code)"), "confirmed");
    expect(r.supported).toBe(false);
    expect(r.reason).toContain("2.1.31");
    expect(r.reason).toContain(MIN_SKILL_DIR_VERSION);
  });

  it("sufficient versions are supported", async () => {
    const a = await detectWithConclusion(opts(async () => "2.1.32", { binaryPath: "/a" }), "confirmed");
    const b = await detectWithConclusion(opts(async () => "2.2.0", { binaryPath: "/b" }), "confirmed");
    expect(a).toMatchObject({ supported: true, version: "2.1.32" });
    expect(b).toMatchObject({ supported: true, version: "2.2.0" });
  });

  it("exec rejection resolves unsupported", async () => {
    const r = await detectWithConclusion(opts(async () => { throw new Error("boom"); }), "confirmed");
    expect(r.supported).toBe(false);
  });

  it("garbage output gives null version", async () => {
    const r = await detectWithConclusion(opts(async () => "no version here"), "confirmed");
    expect(r.supported).toBe(false);
    expect(r.version).toBeNull();
  });

  it("caches per binaryPath", async () => {
    const exec = vi.fn(async () => "2.1.40");
    await detectWithConclusion(opts(exec), "confirmed");
    await detectWithConclusion(opts(exec), "confirmed");
    expect(exec).toHaveBeenCalledTimes(1);
    await detectWithConclusion(opts(exec, { binaryPath: "/other" }), "confirmed");
    expect(exec).toHaveBeenCalledTimes(2);
  });

  it("passes binary, args with --version and env to exec", async () => {
    const exec = vi.fn(async () => "2.1.40");
    await detectWithConclusion(opts(exec, { argsPrefix: ["a", "b"] }), "confirmed");
    expect(exec).toHaveBeenCalledWith("/bin/claude", ["a", "b", "--version"], env);
  });

  it("decideSkillDirSupport pure rules", () => {
    expect(decideSkillDirSupport("claude", "narrowed", "9.9.9").supported).toBe(false);
    expect(decideSkillDirSupport("codex", "confirmed", "9.9.9").supported).toBe(false);
  });

  it("skillPermissionRule formats and validates", () => {
    expect(skillPermissionRule("foo")).toBe("Skill(foo)");
    expect(() => skillPermissionRule("a b")).toThrow();
    expect(() => skillPermissionRule("")).toThrow();
  });

  it("MIN_SKILL_DIR_VERSION matches the research report", () => {
    expect(MIN_SKILL_DIR_VERSION).toBe("2.1.32");
  });
});
