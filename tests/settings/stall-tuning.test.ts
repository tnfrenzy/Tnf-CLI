import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyTuning, currentTuning, sanitizeTuning, validateTuning } from "../../src/core/app/app-settings.js";
import { loadConfig } from "../../src/core/app/config.js";
import { parseStallConfig, STALL_LIMITS } from "../../src/core/run/stall-detector.js";

function tempConfig(stallWatch: unknown): string {
  const base = loadConfig();
  void base;
  const repoCfg = path.join(process.cwd(), "config", "controller.json");
  const raw = JSON.parse(fs.readFileSync(repoCfg, "utf8")) as Record<string, unknown>;
  raw["stallWatch"] = stallWatch;
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-stall-"));
  fs.mkdirSync(path.join(d, "config"));
  const f = path.join(d, "config", "controller.json");
  fs.writeFileSync(f, JSON.stringify(raw), "utf8");
  return f;
}

describe("config", () => {
  it("defaults stallWatch when the key is missing", () => {
    const cfg = loadConfig();
    expect(cfg.stallWatch).toEqual(parseStallConfig(undefined));
  });
  it("clamps an out-of-range raw stallWatch", () => {
    const cfg = loadConfig(tempConfig({ idleMinutes: 99999, repeatLimit: 1, longToolMinutes: 1, enabled: false, autoStop: true }));
    expect(cfg.stallWatch).toEqual({
      enabled: false,
      idleMinutes: STALL_LIMITS.idleMinutes.max,
      repeatLimit: STALL_LIMITS.repeatLimit.min,
      longToolMinutes: STALL_LIMITS.longToolMinutes.min,
      autoStop: true,
    });
  });
});

describe("stall tuning keys", () => {
  it("sanitizeTuning keeps right types and drops wrong ones", () => {
    expect(sanitizeTuning({ stallWatchEnabled: true, stallIdleMinutes: 30, stallRepeatLimit: 5, stallAutoStop: false })).toEqual({
      stallWatchEnabled: true,
      stallIdleMinutes: 30,
      stallRepeatLimit: 5,
      stallAutoStop: false,
    });
    expect(sanitizeTuning({ stallWatchEnabled: "yes", stallIdleMinutes: "30", stallRepeatLimit: NaN, stallAutoStop: 1 })).toEqual({});
  });
  it("currentTuning returns defaults when stallWatch is undefined", () => {
    const cfg = loadConfig();
    delete cfg.stallWatch;
    const t = currentTuning(cfg);
    const d = parseStallConfig(undefined);
    expect(t.stallWatchEnabled).toBe(d.enabled);
    expect(t.stallIdleMinutes).toBe(d.idleMinutes);
    expect(t.stallRepeatLimit).toBe(d.repeatLimit);
    expect(t.stallAutoStop).toBe(d.autoStop);
  });
  it("applyTuning updates stallWatch, keeps longToolMinutes, clamps", () => {
    const cfg = loadConfig();
    cfg.stallWatch = { ...parseStallConfig(undefined), longToolMinutes: 120 };
    applyTuning(cfg, { stallWatchEnabled: false, stallIdleMinutes: 30, stallRepeatLimit: 4, stallAutoStop: true });
    expect(cfg.stallWatch).toEqual({ enabled: false, idleMinutes: 30, repeatLimit: 4, longToolMinutes: 120, autoStop: true });
    applyTuning(cfg, { stallIdleMinutes: 100000, stallRepeatLimit: 1 });
    expect(cfg.stallWatch?.idleMinutes).toBe(STALL_LIMITS.idleMinutes.max);
    expect(cfg.stallWatch?.repeatLimit).toBe(STALL_LIMITS.repeatLimit.min);
    expect(cfg.stallWatch?.longToolMinutes).toBe(120);
  });
  it("validateTuning rejects out-of-range or non-integer stall values in Vietnamese", () => {
    const cfg = loadConfig();
    for (const body of [{ stallIdleMinutes: 1 }, { stallIdleMinutes: 10000 }, { stallIdleMinutes: 20.5 }, { stallRepeatLimit: 2 }, { stallRepeatLimit: 51 }, { stallRepeatLimit: 4.5 }]) {
      const r = validateTuning(body, cfg);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.message).toMatch(/số nguyên từ/);
    }
    expect(validateTuning({ stallIdleMinutes: 5, stallRepeatLimit: 50 }, cfg).ok).toBe(true);
    expect(validateTuning({ stallIdleMinutes: 240, stallRepeatLimit: 3 }, cfg).ok).toBe(true);
  });
  it("applyTuning without stall keys leaves stallWatch untouched", () => {
    const cfg = loadConfig();
    const before = cfg.stallWatch;
    applyTuning(cfg, { scoutBudgetUsd: 1 });
    expect(cfg.stallWatch).toEqual(before);
  });
});
