import { describe, expect, it } from "vitest";
import { dicts } from "../../ui/src/i18n";

const KEYS = [
  "stall.badge",
  "stall.reason.idle",
  "stall.reason.repeat",
  "stall.stop",
  "stall.dismiss",
  "stall.since",
  "stall.autoStopOn",
  "stall.settings.enabled",
  "stall.settings.idleMinutes",
  "stall.settings.repeatLimit",
  "stall.settings.autoStop",
  "stall.settings.hint",
] as const;

const LANGS = ["vi", "en"] as const;

function text(lang: (typeof LANGS)[number], key: string): unknown {
  return (dicts[lang] as Record<string, unknown>)[key];
}

describe("stall.* i18n keys", () => {
  for (const lang of LANGS) {
    for (const key of KEYS) {
      it(`${lang}.${key} is a non-empty string`, () => {
        const v = text(lang, key);
        expect(typeof v).toBe("string");
        expect((v as string).trim().length).toBeGreaterThan(0);
      });
    }

    it(`${lang}.stall.since has {minutes}`, () => {
      expect(text(lang, "stall.since") as string).toContain("{minutes}");
    });
  }
});
