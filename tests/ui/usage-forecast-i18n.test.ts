import { describe, expect, it } from "vitest";
import { dicts } from "../../ui/src/i18n";

const KEYS = [
  "usage_forecast_line",
  "usage_forecast_no_hit",
  "usage_forecast_run_warn",
  "usage_forecast_note",
] as const;

const get = (lang: "vi" | "en", k: string) => (dicts[lang] as Record<string, unknown>)[k];

describe("usage forecast i18n", () => {
  it("has all four keys, non-empty, in vi and en", () => {
    for (const lang of ["vi", "en"] as const)
      for (const k of KEYS) {
        const v = get(lang, k);
        expect(typeof v).toBe("string");
        expect((v as string).trim().length).toBeGreaterThan(0);
      }
  });
  it("marks numbers as estimates", () => {
    for (const k of ["usage_forecast_line", "usage_forecast_no_hit", "usage_forecast_run_warn"]) {
      expect(get("vi", k)).toContain("ước tính");
      expect(get("en", k)).toContain("estimate");
    }
  });
  it("keeps the {time} placeholder", () => {
    for (const lang of ["vi", "en"] as const)
      for (const k of ["usage_forecast_line", "usage_forecast_run_warn"])
        expect(get(lang, k)).toContain("{time}");
  });
});
