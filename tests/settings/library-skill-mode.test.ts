import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig, librarySkillModeOf } from "../../src/core/app/config.js";
import { applyTuning, currentTuning, validateTuning } from "../../src/core/app/app-settings.js";

/** Writes a temp controller.json derived from the repo config, with librarySkillMode set (or removed when undefined). */
function tempConfig(librarySkillMode: unknown, present = true): string {
  const repoCfg = path.join(process.cwd(), "config", "controller.json");
  const raw = JSON.parse(fs.readFileSync(repoCfg, "utf8")) as Record<string, unknown>;
  delete raw["librarySkillMode"];
  if (present) raw["librarySkillMode"] = librarySkillMode;
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-lsm-"));
  fs.mkdirSync(path.join(d, "config"));
  const f = path.join(d, "config", "controller.json");
  fs.writeFileSync(f, JSON.stringify(raw), "utf8");
  return f;
}

describe("librarySkillMode config", () => {
  it("defaults to inline when not configured", () => {
    const cfg = loadConfig(tempConfig(undefined, false));
    expect(cfg.librarySkillMode).toBeUndefined();
    expect(librarySkillModeOf(cfg)).toBe("inline");
  });
  it("accepts ondemand", () => {
    expect(librarySkillModeOf(loadConfig(tempConfig("ondemand")))).toBe("ondemand");
  });
  it("accepts explicit inline", () => {
    expect(librarySkillModeOf(loadConfig(tempConfig("inline")))).toBe("inline");
  });
  it("treats JSON null as absent", () => {
    const cfg = loadConfig(tempConfig(null));
    expect(cfg.librarySkillMode).toBeUndefined();
    expect(librarySkillModeOf(cfg)).toBe("inline");
  });
  it("rejects invalid values with a Vietnamese error", () => {
    expect(() => loadConfig(tempConfig("foo"))).toThrow(/librarySkillMode.*phải là/);
    expect(() => loadConfig(tempConfig(1))).toThrow(/librarySkillMode.*phải là/);
  });
});

describe("Tuning.libraryOnDemandSkills", () => {
  it("true maps to ondemand", () => {
    const cfg = loadConfig(tempConfig(undefined, false));
    applyTuning(cfg, { libraryOnDemandSkills: true });
    expect(librarySkillModeOf(cfg)).toBe("ondemand");
    expect(currentTuning(cfg).libraryOnDemandSkills).toBe(true);
  });
  it("false maps to inline", () => {
    const cfg = loadConfig(tempConfig("ondemand"));
    applyTuning(cfg, { libraryOnDemandSkills: false });
    expect(librarySkillModeOf(cfg)).toBe("inline");
    expect(currentTuning(cfg).libraryOnDemandSkills).toBe(false);
  });
  it("leaves the mode unchanged when the key is absent", () => {
    const cfg = loadConfig(tempConfig("ondemand"));
    applyTuning(cfg, { defaultMaxTurns: 20 });
    expect(cfg.librarySkillMode).toBe("ondemand");
    const cfg2 = loadConfig(tempConfig(undefined, false));
    applyTuning(cfg2, {});
    expect(cfg2.librarySkillMode).toBeUndefined();
  });
  it("validateTuning rejects a non-boolean value", () => {
    const cfg = loadConfig(tempConfig(undefined, false));
    const r = validateTuning({ libraryOnDemandSkills: "yes" }, cfg);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain("Giá trị bật/tắt không hợp lệ");
    expect(validateTuning({ libraryOnDemandSkills: true }, cfg).ok).toBe(true);
  });
  it("defaults to false for the default config", () => {
    expect(currentTuning(loadConfig(tempConfig(undefined, false))).libraryOnDemandSkills).toBe(false);
  });
});
