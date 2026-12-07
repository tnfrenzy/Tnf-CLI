import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const prefs = vi.hoisted(() => ({
  loadDiffMode: vi.fn(() => "unified" as "unified" | "split"),
  saveDiffMode: vi.fn(),
}));
vi.mock("../../ui/src/lib/prefs.js", () => prefs);

import { DiffView, parsePatch } from "../../ui/src/components/run/DiffView.js";

const LABELS = { label: "Diff view mode", unified: "Unified", split: "Split", largePlain: "Large diff: highlighting off" };

const PATCH = `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,5 +1,5 @@
 import x from "y";
-const a = 1 & 2;

 if (a < 3) { return "q's"; }
+const b = 2 > 1;
 end
`;

function render(props: Record<string, unknown>): string {
  return renderToStaticMarkup(createElement(DiffView, { patch: PATCH, ...props } as never));
}

function pairs(html: string): string[] {
  return [...html.matchAll(/data-line="(\d+)" data-side="(old|new)"/g)].map((m) => `${m[1]}:${m[2]}`).sort();
}

function decode(s: string): string {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
}

function bigPatch(): string {
  const n = 3001;
  const body = Array.from({ length: n }, (_, i) => `+const v${i} = ${i};`).join("\n");
  return `diff --git a/big.ts b/big.ts\n--- a/big.ts\n+++ b/big.ts\n@@ -0,0 +1,${n} @@\n${body}\n`;
}

describe("DiffView unified/split mode", () => {
  beforeEach(() => {
    prefs.loadDiffMode.mockReset();
    prefs.loadDiffMode.mockReturnValue("unified");
  });

  it("without modeToggle: no toggle, no tokens, no prefix, no large note", () => {
    const html = render({});
    for (const s of ["diff-mode-toggle", "tok-", "dl-prefix", "diff-large-note"]) expect(html).not.toContain(s);
  });

  it("without modeToggle stays unified even if prefs or defaultMode say split", () => {
    prefs.loadDiffMode.mockReturnValue("split");
    expect(render({})).not.toContain("diff-split");
    expect(render({ defaultMode: "split" })).not.toContain("diff-split");
  });

  it("defaultMode beats prefs; prefs used otherwise", () => {
    prefs.loadDiffMode.mockReturnValue("unified");
    expect(render({ modeToggle: LABELS, defaultMode: "split" })).toContain("diff-split");
    prefs.loadDiffMode.mockReturnValue("split");
    expect(render({ modeToggle: LABELS })).toContain("diff-split");
    prefs.loadDiffMode.mockReturnValue("unified");
    expect(render({ modeToggle: LABELS })).not.toContain("diff-split");
  });

  it("split exposes the same data-line/data-side set as unified", () => {
    const onLineClick = () => {};
    const uni = render({ modeToggle: LABELS, defaultMode: "unified", onLineClick });
    const spl = render({ modeToggle: LABELS, defaultMode: "split", onLineClick });
    expect(pairs(uni).length).toBeGreaterThan(0);
    expect(pairs(spl)).toEqual(pairs(uni));
  });

  it("unified with toggle highlights a .ts file, first-token keyword included", () => {
    const html = render({ modeToggle: LABELS, defaultMode: "unified" });
    expect(html).toContain("tok-kw");
    expect(html).toMatch(/<span class="dl-prefix">\+<\/span>[^]*?<span class="tok-kw">const<\/span>/);
  });

  it("prefix + text of each unified line reconstructs the original l.text", () => {
    const lines = parsePatch(PATCH)[0]!.lines.filter((l) => l.kind === "add" || l.kind === "del" || l.kind === "ctx");
    const html = render({ modeToggle: LABELS, defaultMode: "unified" });
    const rows = html.split('<div class="dl ').slice(1).map((seg) => seg.slice(0, seg.indexOf("</div>")));
    const texts = rows
      .filter((r) => /^(add|del|ctx)/.test(r))
      .map((r) => decode(r.replace(/^[^>]*>/, "").replace(/<[^>]*>/g, "")));
    expect(texts).toEqual(lines.map((l) => l.text || " "));
    expect(lines.some((l) => l.kind === "ctx" && l.text === "")).toBe(true);
  });

  it("file over the threshold: no tokens, large note in both modes", () => {
    for (const defaultMode of ["unified", "split"]) {
      const html = renderToStaticMarkup(createElement(DiffView, { patch: bigPatch(), modeToggle: LABELS, defaultMode } as never));
      expect(html).not.toContain("tok-");
      expect(html).toContain("diff-large-note");
    }
  });

  it("selected mode button has aria-pressed true, the other false", () => {
    const uni = render({ modeToggle: LABELS, defaultMode: "unified" });
    expect(uni).toMatch(/aria-pressed="true">Unified<[^]*aria-pressed="false">Split</);
    const spl = render({ modeToggle: LABELS, defaultMode: "split" });
    expect(spl).toMatch(/aria-pressed="false">Unified<[^]*aria-pressed="true">Split</);
  });
});
