import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LIBRARY_ON_DEMAND_KEY, readOnDemand, writeOnDemand } from "../../ui/src/components/settings/library-skill-mode.js";
import { LibrarySkillModeGroup } from "../../ui/src/components/settings/TuningSection.js";
import { dicts, I18nContext } from "../../ui/src/i18n.js";

const renderGroup = (draft: Record<string, string | boolean>) =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "vi", t: dicts.vi, setLang: () => {} } },
      createElement(LibrarySkillModeGroup, { draft, set: () => {} }),
    ),
  );

describe("LibrarySkillModeGroup", () => {
  const t = dicts.vi as Record<string, string>;
  it("checked with label and hint when on", () => {
    const html = renderGroup({ libraryOnDemandSkills: true });
    expect(html).toContain("checked");
    expect(html).toContain(t["librarySkills.settings.onDemand"]!);
    expect(html).toContain(t["librarySkills.settings.hint"]!);
  });
  it("not checked when off or missing", () => {
    expect(renderGroup({ libraryOnDemandSkills: false })).not.toContain("checked");
    expect(renderGroup({})).not.toContain("checked");
  });
  it("switch patch built via writeOnDemand", () => {
    expect(writeOnDemand({}, true)).toEqual({ libraryOnDemandSkills: true });
  });
});

describe("library skill mode draft helpers", () => {
  it("readOnDemand is true only for boolean true", () => {
    expect(readOnDemand({ libraryOnDemandSkills: true })).toBe(true);
    expect(readOnDemand({ libraryOnDemandSkills: false })).toBe(false);
    expect(readOnDemand({ libraryOnDemandSkills: "true" })).toBe(false);
    expect(readOnDemand({ other: true })).toBe(false);
  });

  it("writeOnDemand does not mutate and keeps other keys", () => {
    const orig = { stallAutoStop: true, dailyCostWarnUsd: "5" };
    const next = writeOnDemand(orig, true);
    expect(orig).toEqual({ stallAutoStop: true, dailyCostWarnUsd: "5" });
    expect(next).toEqual({ stallAutoStop: true, dailyCostWarnUsd: "5", libraryOnDemandSkills: true });
    expect(next).not.toBe(orig);
  });

  it("save-style loop sends the boolean straight into the body", () => {
    const draft = writeOnDemand({ stallWatchEnabled: false } as Record<string, string | boolean>, true);
    const body: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(draft)) if (typeof v === "boolean") body[k] = v;
    expect(body[LIBRARY_ON_DEMAND_KEY]).toBe(true);
  });

  it("both dictionaries carry the i18n keys", () => {
    for (const d of [dicts.vi, dicts.en] as Record<string, string>[]) {
      expect(d["librarySkills.settings.onDemand"]).toBeTruthy();
      expect(d["librarySkills.settings.hint"]).toBeTruthy();
    }
  });
});
