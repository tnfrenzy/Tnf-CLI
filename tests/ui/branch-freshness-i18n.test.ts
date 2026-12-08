import { describe, expect, it } from "vitest";
import { dicts } from "../../ui/src/i18n";

const KEYS = [
  "freshness_fresh",
  "freshness_stale",
  "freshness_conflict",
  "freshness_unknown",
  "freshness_behind",
  "freshness_update",
  "freshness_updateAsk",
  "freshness_recheck",
  "freshness_oldGit",
  "freshness_updated",
  "freshness_updateFailed",
] as const;

const LANGS = ["vi", "en"] as const;

describe("freshness_* i18n keys", () => {
  for (const lang of LANGS) {
    for (const key of KEYS) {
      it(`${lang}.${key} is a non-empty string`, () => {
        const v = (dicts[lang] as Record<string, unknown>)[key];
        expect(typeof v).toBe("string");
        expect((v as string).trim().length).toBeGreaterThan(0);
      });
    }
    it(`${lang}.freshness_behind contains {n}`, () => {
      expect((dicts[lang] as Record<string, string>).freshness_behind).toContain("{n}");
    });
  }
});
