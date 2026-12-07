import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { CV_GENRES, CV_STYLES } from "../../src/core/codevideo/catalog.js";
import { catalogArtIds, catalogArtSvg, catalogArtUri } from "../../src/core/codevideo/art.js";

const KINDS = [["genre", CV_GENRES], ["style", CV_STYLES]] as const;

describe("catalog illustrations", () => {
  it("every genre and style gets a self-contained SVG using its colours", () => {
    for (const [kind, list] of KINDS) {
      for (const it of list) {
        const svg = catalogArtSvg(kind, it.id, it.swatch).toLowerCase();
        expect(svg.startsWith("<svg "), it.id).toBe(true);
        expect(svg.endsWith("</svg>"), it.id).toBe(true);
        expect(
          it.swatch.some((c) => svg.includes(c.toLowerCase())),
          `${kind}:${it.id} uses no swatch colour`,
        ).toBe(true);
        expect(svg, it.id).not.toMatch(/<script|href=|xlink|http:\/\/(?!www\.w3\.org)|https:/i);
      }
    }
  });

  it("every catalog id has an explicit drawing, and every drawing belongs to a catalog id", () => {
    for (const [kind, list] of KINDS) {
      const ids = list.map((i) => i.id).sort();
      expect(catalogArtIds(kind).sort(), kind).toEqual(ids);
    }
  });

  it("no two items draw the same picture (the hash-and-recolour bug)", () => {
    const seen = new Map<string, string>();
    for (const [kind, list] of KINDS) {
      for (const it of list) {
        const svg = catalogArtSvg(kind, it.id, it.swatch);
        const other = seen.get(svg);
        expect(other, `${kind}:${it.id} is identical to ${other}`).toBeUndefined();
        seen.set(svg, `${kind}:${it.id}`);
      }
    }
    expect(seen.size).toBe(CV_GENRES.length + CV_STYLES.length);
  });

  it("shape does not depend on colour: recolouring never makes two items collide", () => {
    const sw = ["#102030", "#a0b0c0", "#d0e0f0", "#405060", "#708090"];
    const all = [...CV_GENRES.map((i) => catalogArtSvg("genre", i.id, sw)), ...CV_STYLES.map((i) => catalogArtSvg("style", i.id, sw))];
    expect(new Set(all).size).toBe(all.length);
  });

  it("an unknown id is not assigned a drawing by hash: it gets one plain placeholder", () => {
    const sw = ["#111111", "#eeeeee", "#888888"];
    const a = catalogArtSvg("style", "khong-co-1", sw);
    const b = catalogArtSvg("style", "khong-co-2", sw);
    const c = catalogArtSvg("genre", "constructor", sw);
    expect(a).toBe(b);
    expect(a).toBe(c);
    for (const [kind, list] of KINDS) for (const it of list) expect(catalogArtSvg(kind, it.id, sw), it.id).not.toBe(a);
  });

  it("is deterministic", () => {
    for (const [kind, list] of KINDS) for (const it of list) expect(catalogArtSvg(kind, it.id, it.swatch)).toBe(catalogArtSvg(kind, it.id, it.swatch));
  });

  it("makes a data URI and survives an empty swatch", () => {
    expect(catalogArtUri("genre", "tvc", ["#111", "#eee"])).toMatch(/^data:image\/svg\+xml;utf8,%3Csvg/);
    expect(catalogArtSvg("style", "x", [])).toContain("<svg");
    for (const [kind, list] of KINDS) for (const it of list) expect(catalogArtSvg(kind, it.id, []), it.id).toContain("<svg");
  });

  it("art files import only their own kit and each other (the UI imports them directly, no node modules)", () => {
    for (const f of ["art", "art-kit", "art-genres-more", "art-styles-more"]) {
      const imports = [...fs.readFileSync(`src/core/codevideo/${f}.ts`, "utf8").matchAll(/^\s*import\s[^;]*from\s+"([^"]+)"/gm)].map((m) => m[1]!);
      for (const spec of imports) expect(spec, f).toMatch(/^\.\/art(-kit|-genres-more|-styles-more)?\.js$/);
    }
  });
});
