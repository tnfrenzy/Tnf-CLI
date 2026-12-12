import fs from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CV_GENRES,
  CV_STYLES,
  getGenre,
  getStyle,
  isGenreId,
  isStyleId,
} from "../../src/core/codevideo/catalog.js";

const all = [...CV_GENRES, ...CV_STYLES];

describe("codevideo catalog", () => {
  it("id duy nhất và khớp [a-z0-9-]", () => {
    for (const list of [CV_GENRES, CV_STYLES]) {
      const ids = list.map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it("đủ thể loại và phong cách bắt buộc, mỗi tab tối thiểu 30 mục", () => {
    const gids = CV_GENRES.map((g) => g.id);
    for (const id of ["animation-2d", "explainer", "post-fx", "scene-3d", "tvc"]) expect(gids).toContain(id);
    const ids = CV_STYLES.map((s) => s.id);
    for (const id of ["pixel-art", "hud", "bauhaus", "flat-vector", "aurora-glass"]) {
      expect(ids).toContain(id);
    }
    expect(CV_GENRES.length).toBeGreaterThanOrEqual(30);
    expect(CV_STYLES.length).toBeGreaterThanOrEqual(30);
  });

  it("mỗi mục có tên, tóm tắt vi+en, guide 4-8 câu, swatch hex hợp lệ", () => {
    for (const i of all) {
      for (const t of [i.name, i.summary]) {
        expect(t.vi.trim()).not.toBe("");
        expect(t.en.trim()).not.toBe("");
      }
      expect(i.guide.trim()).not.toBe("");
      const sentences = i.guide.split(/\.\s+|\.$/).filter((s) => s.trim());
      expect(sentences.length, i.id).toBeGreaterThanOrEqual(4);
      expect(sentences.length, i.id).toBeLessThanOrEqual(8);
      expect(i.swatch.length).toBeGreaterThanOrEqual(3);
      expect(i.swatch.length).toBeLessThanOrEqual(5);
      for (const c of i.swatch) expect(c).toMatch(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    }
  });

  it("tra cứu id đúng và id lạ trả null", () => {
    expect(getGenre("tvc")?.id).toBe("tvc");
    expect(getStyle("hud")?.id).toBe("hud");
    expect(getGenre("hud")).toBeNull();
    expect(getStyle("nope")).toBeNull();
    expect(isGenreId("tvc")).toBe(true);
    expect(isGenreId("pixel-art")).toBe(false);
    expect(isStyleId("pixel-art")).toBe(true);
    expect(isStyleId(5)).toBe(false);
    expect(isStyleId(undefined)).toBe(false);
  });

  it("catalog files chỉ import lẫn nhau, không import module node", () => {
    for (const f of ["catalog", "catalog-genres-more", "catalog-styles-more"]) {
      const src = fs.readFileSync(`src/core/codevideo/${f}.ts`, "utf8");
      for (const m of src.matchAll(/^\s*import\s[^;]*from\s+"([^"]+)"/gm)) expect(m[1], f).toMatch(/^\.\/catalog(-genres-more|-styles-more)?\.js$/);
    }
  });
});
