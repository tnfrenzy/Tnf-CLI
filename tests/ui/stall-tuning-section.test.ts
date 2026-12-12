import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StallTuningGroup, STALL_LIMITS, clampStall } from "../../ui/src/components/settings/TuningSection.js";
import { STALL_LIMITS as CORE_STALL_LIMITS } from "../../src/core/run/stall-detector.js";
import { dicts, I18nContext } from "../../ui/src/i18n.js";

const render = () =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "vi", t: dicts.vi, setLang: () => {} } },
      createElement(StallTuningGroup, {
        draft: { stallWatchEnabled: true, stallIdleMinutes: "20", stallRepeatLimit: "8", stallAutoStop: false },
        set: () => {},
      }),
    ),
  );

const tag = (html: string, key: string) => {
  const m = html.match(new RegExp(`<input[^>]*aria-label="${key}"[^>]*>`));
  return m ? m[0] : "";
};

describe("StallTuningGroup", () => {
  const html = render();
  const t = dicts.vi as Record<string, string>;

  it("renders title, hint and 4 controls", () => {
    expect(html).toContain(t["stall.settings.title"]);
    expect(html).toContain("TẮT");
    expect((html.match(/<input/g) ?? []).length).toBe(4);
    for (const k of ["enabled", "idleMinutes", "repeatLimit", "autoStop"]) {
      expect(tag(html, t[`stall.settings.${k}`]!)).not.toBe("");
    }
  });

  it("number inputs carry min/max from STALL_LIMITS", () => {
    expect(STALL_LIMITS.idleMinutes).toEqual({ min: 5, max: 240, def: 20 });
    expect(STALL_LIMITS.repeatLimit).toEqual({ min: 3, max: 50, def: 8 });
    const idle = tag(html, t["stall.settings.idleMinutes"]!);
    expect(idle).toContain('min="5"');
    expect(idle).toContain('max="240"');
    const rep = tag(html, t["stall.settings.repeatLimit"]!);
    expect(rep).toContain('min="3"');
    expect(rep).toContain('max="50"');
  });

  it("UI STALL_LIMITS equal core STALL_LIMITS for shared fields", () => {
    expect(STALL_LIMITS.idleMinutes).toEqual(CORE_STALL_LIMITS.idleMinutes);
    expect(STALL_LIMITS.repeatLimit).toEqual(CORE_STALL_LIMITS.repeatLimit);
  });

  it("clampStall handles empty, low, high and non-numeric input", () => {
    const I = STALL_LIMITS.idleMinutes;
    const R = STALL_LIMITS.repeatLimit;
    expect(I.def).toBe(20);
    expect(R.def).toBe(8);
    expect(clampStall("", I)).toBe(20);
    expect(clampStall("abc", I)).toBe(20);
    expect(clampStall("1", I)).toBe(5);
    expect(clampStall("999", I)).toBe(240);
    expect(clampStall("", R)).toBe(8);
    expect(clampStall("abc", R)).toBe(8);
    expect(clampStall("1", R)).toBe(3);
    expect(clampStall("999", R)).toBe(50);
    expect(clampStall("30", I)).toBe(30);
  });

  it("auto-stop is unchecked and enabled is checked", () => {
    expect(tag(html, t["stall.settings.autoStop"]!)).not.toContain("checked");
    expect(tag(html, t["stall.settings.enabled"]!)).toContain("checked");
  });
});
