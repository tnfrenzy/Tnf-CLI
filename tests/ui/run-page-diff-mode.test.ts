import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync("ui/src/pages/RunPage.tsx", "utf8");

function diffViewTags(): string[] {
  const out: string[] = [];
  const re = /<DiffView\b[\s\S]*?(?:\/>|<\/DiffView>)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out.push(m[0]);
  return out;
}

describe("RunPage diff mode toggle", () => {
  const tags = diffViewTags();
  const diffTag = tags.find((s) => s.includes('texts["diff.patch"]'));
  const patchViewerTag = tags.find((s) => s.includes("fileView.text"));

  it("diff.patch DiffView uses all four i18n keys in modeToggle", () => {
    expect(diffTag).toBeDefined();
    expect(diffTag).toContain("modeToggle=");
    for (const k of ["diff_mode_label", "diff_mode_unified", "diff_mode_split", "diff_large_plain"]) {
      expect(diffTag).toContain(`t.${k}`);
    }
  });

  it("keeps onLineClick and renderAfterLine", () => {
    expect(diffTag).toContain("onLineClick=");
    expect(diffTag).toContain("renderAfterLine=");
  });

  it(".patch file viewer has no modeToggle", () => {
    expect(patchViewerTag).toBeDefined();
    expect(patchViewerTag).not.toContain("modeToggle");
  });
});
