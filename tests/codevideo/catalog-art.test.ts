import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { CV_GENRES, CV_STYLES } from "../../src/core/codevideo/catalog.js";
import { catalogArtSvg, catalogArtUri } from "../../src/core/codevideo/art.js";

describe("catalog illustrations", () => {
  it("every genre and style gets a self-contained SVG with its own colours", () => {
    for (const [kind, list] of [["genre", CV_GENRES], ["style", CV_STYLES]] as const) {
      for (const it of list) {
        const svg = catalogArtSvg(kind, it.id, it.swatch);
        expect(svg.startsWith("<svg "), it.id).toBe(true);
        expect(svg.endsWith("</svg>"), it.id).toBe(true);
        expect(svg, it.id).toContain(it.swatch[0]!);
        expect(svg, it.id).not.toMatch(/<script|href=|xlink|http:\/\/(?!www\.w3\.org)|https:/i);
      }
    }
  });

  it("is deterministic and differs between items", () => {
    const a = catalogArtSvg("style", "hud", ["#000", "#0f0", "#fff"]);
    expect(catalogArtSvg("style", "hud", ["#000", "#0f0", "#fff"])).toBe(a);
    expect(catalogArtSvg("style", "bauhaus", ["#000", "#0f0", "#fff"])).not.toBe(a);
    expect(catalogArtSvg("genre", "hud", ["#000", "#0f0", "#fff"])).not.toBe(a);
  });

  it("makes a data URI and survives an empty swatch", () => {
    expect(catalogArtUri("genre", "tvc", ["#111", "#eee"])).toMatch(/^data:image\/svg\+xml;utf8,%3Csvg/);
    expect(catalogArtSvg("style", "x", [])).toContain("<svg");
  });

  it("art.ts has no imports (the UI imports it directly)", () => {
    expect(fs.readFileSync("src/core/codevideo/art.ts", "utf8")).not.toMatch(/^\s*import\s/m);
  });
});
