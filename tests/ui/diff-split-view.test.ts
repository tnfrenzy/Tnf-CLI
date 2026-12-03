import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parsePatch } from "../../ui/src/components/run/DiffView.js";
import { SplitFileBody } from "../../ui/src/components/run/DiffSplitView.js";

const P = "diff --git a/f.txt b/f.txt\n--- a/f.txt\n+++ b/f.txt\n@@ -10,5 +10,5 @@\n a\n-b\n+B\n c\n\n d\n";

function file() {
  return parsePatch(P)[0]!;
}

describe("SplitFileBody", () => {
  it("renders click targets, pairs del/add in one row, marks comments", () => {
    const html = renderToStaticMarkup(
      createElement(SplitFileBody, {
        file: file(),
        lang: null,
        onLineClick: () => {},
        comments: [{ file: "f.txt", line: 11, side: "old", text: "x" }],
      }),
    );
    const cells = [...html.matchAll(/data-line="(\d+)" data-side="(old|new)"/g)].map((m) => [Number(m[1]), m[2]]);
    const key = (c: unknown[]) => `${c[0]}:${c[1]}`;
    expect(cells.map(key).sort()).toEqual([[10, "new"], [11, "old"], [11, "new"], [12, "new"], [13, "new"], [14, "new"]].map(key).sort());
    const rows = html.split('<div class="ds-row">');
    const pairRow = rows.find((r) => r.includes('data-line="11" data-side="old"'))!;
    expect(pairRow).toContain('data-line="11" data-side="new"');
    expect(html.match(/has-comment/g)).toHaveLength(1);
    expect(html).toMatch(/dl del clickable has-comment" data-line="11" data-side="old"/);
    expect(html).toContain('<div class="ds-full dl hunk">@@ -10,5 +10,5 @@</div>');
    // left ctx shows old line number but is not clickable
    expect(html).toMatch(/<div class="ds-cell dl ctx"><span class="ln">10<\/span>/);
    const plain = renderToStaticMarkup(createElement(SplitFileBody, { file: file(), lang: null }));
    expect(plain).not.toContain("data-line");
    expect(plain).not.toContain("clickable");
    expect(plain).toContain('<span class="ln"></span>');
  });

  it("calls renderAfterLine only for clickable cells and puts the box right after its row", () => {
    const f = parsePatch("diff --git a/f.txt b/f.txt\n--- a/f.txt\n+++ b/f.txt\n@@ -10,2 +10,2 @@\n a\n-b\n+B\n")[0]!;
    const calls: string[] = [];
    const html = renderToStaticMarkup(
      createElement(SplitFileBody, {
        file: f,
        lang: null,
        onLineClick: () => {},
        renderAfterLine: (p, l, s) => {
          calls.push(`${p}:${l}:${s}`);
          return l === 11 && s === "old" ? createElement("i", { id: "box" }, "BOX") : null;
        },
      }),
    );
    expect(calls).toEqual(["f.txt:10:new", "f.txt:11:old", "f.txt:11:new"]);
    expect(html).toMatch(/data-line="11" data-side="new"[^]*?<\/div><\/div><div class="ds-row"><div class="ds-full dl-inline"><i id="box">BOX<\/i><\/div><\/div><\/div>$/);
    expect(html.match(/dl-inline/g)).toHaveLength(1);
  });

  it("escapes HTML in content", () => {
    const f = parsePatch("diff --git a/f.txt b/f.txt\n--- a/f.txt\n+++ b/f.txt\n@@ -1 +1 @@\n-<b>x</b>\n+<script>y</script>\n")[0]!;
    const html = renderToStaticMarkup(createElement(SplitFileBody, { file: f, lang: null, onLineClick: () => {} }));
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>x");
    expect(html).toContain("&lt;script&gt;");
  });
});
