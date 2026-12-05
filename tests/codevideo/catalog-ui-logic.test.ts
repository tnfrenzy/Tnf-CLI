import { afterEach, describe, expect, it } from "vitest";
import { setCurLang } from "../../ui/src/lib/lang";
import { catalogCards, catalogLabel, filterCatalog } from "../../ui/src/codevideo/catalogView";
import { jobPercent, jobProgressText, phaseLabel } from "../../ui/src/codevideo/logic";
import { CV_GENRES, CV_STYLES } from "../../src/core/codevideo/catalog";

const VI = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
afterEach(() => setCurLang("vi"));

describe("catalog view", () => {
  it("cards cover every item", () => {
    expect(catalogCards("genre").map((c) => c.id)).toEqual(CV_GENRES.map((g) => g.id));
    expect(catalogCards("style")).toHaveLength(CV_STYLES.length);
  });
  it("filters ignoring case and accents", () => {
    const styles = catalogCards("style");
    expect(filterCatalog(styles, "GLASS").map((c) => c.id)).toEqual(["aurora-glass"]);
    const genres = catalogCards("genre");
    expect(filterCatalog(genres, "hoat hinh").map((c) => c.id)).toEqual(["animation-2d"]);
    expect(filterCatalog(genres, "Hoạt HÌNH").map((c) => c.id)).toEqual(["animation-2d"]);
    expect(filterCatalog(genres, "  ")).toHaveLength(genres.length);
    expect(filterCatalog(genres, "zzzz")).toEqual([]);
  });
  it("filters by id and in English", () => {
    setCurLang("en");
    expect(filterCatalog(catalogCards("genre"), "post-fx").map((c) => c.id)).toEqual(["post-fx"]);
    expect(filterCatalog(catalogCards("genre"), "explainer").map((c) => c.id)).toEqual(["explainer"]);
  });
  it("labels in both languages", () => {
    expect(catalogLabel("genre", "animation-2d")).toBe("Hoạt hình 2D");
    expect(catalogLabel("style", "")).toBe("Chưa chọn");
    expect(catalogLabel("style", "nope")).toBe("Chưa chọn");
    setCurLang("en");
    expect(catalogLabel("genre", "animation-2d")).toBe("2D Animation");
    expect(catalogLabel("style", null)).toBe("Not chosen");
    for (const c of [...catalogCards("genre"), ...catalogCards("style")]) expect(c.name + c.summary).not.toMatch(VI);
  });
});

describe("preview phase", () => {
  it("labels in both languages", () => {
    expect(phaseLabel({ kind: "preview", phase: "coding", round: 0 })).toBe("Claude đang viết bản xem nhanh");
    expect(phaseLabel({ kind: "preview", phase: "preview", round: 0 })).toBe("Đang dựng bản xem nhanh 10 giây");
    setCurLang("en");
    expect(phaseLabel({ kind: "preview", phase: "coding", round: 0 })).not.toMatch(VI);
    expect(phaseLabel({ kind: "preview", phase: "preview", round: 0 })).not.toMatch(VI);
    expect(jobProgressText({ kind: "preview", phase: "preview", startedAt: "", done: 5, total: 10, round: 0 })).toContain("50%");
  });
  it("percent counts the preview phase", () => {
    expect(jobPercent({ phase: "preview", done: 30, total: 60 })).toBe(50);
    expect(jobPercent({ phase: "preview", done: 0, total: 0 })).toBeNull();
    expect(jobPercent({ phase: "coding", done: 1, total: 2 })).toBeNull();
  });
});
