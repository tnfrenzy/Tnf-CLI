import { describe, expect, it } from "vitest";
import { dicts } from "../../ui/src/i18n";

const KEYS = ["sl_title","sl_col_level","sl_col_field","sl_col_message","sl_col_hint","sl_pass","sl_warn","sl_source_code","sl_source_agent","sl_dismiss","sl_undismiss","sl_dismissed_count","sl_all_pass","sl_checking","sl_deep_button","sl_agent_not_needed","sl_agent_skipped","sl_agent_done","sl_agent_failed","sl_save_anyway","sl_import_anyway","sl_untrusted_note"];
const get = (lang: "vi" | "en", k: string) => (dicts[lang] as Record<string, unknown>)[k];

describe("skill lint i18n", () => {
  it("has all 22 keys non-empty in vi and en", () => {
    expect(KEYS.length).toBe(22);
    for (const lang of ["vi", "en"] as const)
      for (const k of KEYS) {
        const v = get(lang, k);
        expect(typeof v).toBe("string");
        expect((v as string).trim().length).toBeGreaterThan(0);
      }
  });
  it("keeps {n} placeholder", () => {
    for (const lang of ["vi", "en"] as const) expect(get(lang, "sl_dismissed_count")).toContain("{n}");
  });
});
