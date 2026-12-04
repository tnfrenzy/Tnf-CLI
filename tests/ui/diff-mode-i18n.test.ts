import { describe, expect, it } from "vitest";
import { dicts } from "../../ui/src/i18n";

const KEYS = ["diff_mode_label", "diff_mode_unified", "diff_mode_split", "diff_large_plain"] as const;
const LANGS = ["vi", "en"] as const;
const VI =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

function text(lang: (typeof LANGS)[number], key: string): unknown {
  return (dicts[lang] as Record<string, unknown>)[key];
}

describe("diff view mode i18n keys", () => {
  for (const lang of LANGS) {
    for (const key of KEYS) {
      it(`${lang}.${key} exists and is a non-empty string`, () => {
        expect(Object.prototype.hasOwnProperty.call(dicts[lang], key)).toBe(true);
        const v = text(lang, key);
        expect(typeof v).toBe("string");
        expect((v as string).trim().length).toBeGreaterThan(0);
      });
    }
  }

  for (const key of KEYS) {
    it(`en.${key} has no Vietnamese diacritics`, () => {
      expect(text("en", key) as string).not.toMatch(VI);
    });
  }
});
