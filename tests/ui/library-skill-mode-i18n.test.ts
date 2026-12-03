import { describe, expect, it } from "vitest";
import { dicts } from "../../ui/src/i18n";

const KEYS = ["librarySkills.settings.onDemand", "librarySkills.settings.hint"] as const;
const LANGS = ["vi", "en"] as const;

describe("librarySkills.settings.* i18n keys", () => {
  for (const lang of LANGS) {
    for (const key of KEYS) {
      it(`${lang}.${key} is a non-empty string`, () => {
        const v = (dicts[lang] as Record<string, unknown>)[key];
        expect(typeof v).toBe("string");
        expect((v as string).trim().length).toBeGreaterThan(0);
      });
    }
  }
});
