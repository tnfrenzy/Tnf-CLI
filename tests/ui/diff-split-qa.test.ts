import { describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

vi.mock("../../ui/src/lib/prefs.js", () => ({
  loadDiffMode: () => "unified",
  saveDiffMode: () => undefined,
}));

import { DiffView, parsePatch, trimTrailingEmpty } from "../../ui/src/components/run/DiffView.js";
import { numberLines } from "../../ui/src/run/diffComments.js";
import { pairSplitRows } from "../../ui/src/run/diffSplit.js";
import { tokenizeLine } from "../../ui/src/run/syntaxHighlight.js";

const LABELS = { label: "View", unified: "Unified", split: "Split", largePlain: "Too large" };

function render(patch: string, props: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(createElement(DiffView, { patch, modeToggle: LABELS, ...props } as never));
}

function bigPatch(n: number): string {
  const body: string[] = [];
  for (let i = 0; i < n; i++) body.push(i % 3 === 0 ? `-old ${i}` : i % 3 === 1 ? `+new ${i}` : ` ctx ${i}`);
  return `diff --git a/big.ts b/big.ts\n--- a/big.ts\n+++ b/big.ts\n@@ -1,${n} +1,${n} @@\n${body.join("\n")}\n`;
}

const SRC_FILES = [
  "ui/src/components/run/DiffView.tsx",
  "ui/src/components/run/DiffSplitView.tsx",
  "ui/src/components/run/HighlightedText.tsx",
  "ui/src/run/syntaxHighlight.ts",
  "ui/src/run/diffSplit.ts",
];

const MIXED = `diff --git a/new.ts b/new.ts
new file mode 100644
--- /dev/null
+++ b/new.ts
@@ -0,0 +1,2 @@
+const a = 1;
+const b = 2;
diff --git a/gone.ts b/gone.ts
deleted file mode 100644
--- a/gone.ts
+++ b/gone.ts
@@ -1,2 +0,0 @@
-const x = 1;
-const y = 2;
diff --git a/mid.ts b/mid.ts
--- a/mid.ts
+++ b/mid.ts
@@ -1,3 +1,3 @@
 keep
-old line
\\ No newline at end of file
+new line
 tail
@@ -10,2 +10,2 @@
 other
-z
+zz
`;

function clickable(html: string): string[] {
  const out: string[] = [];
  const re = /data-line="(\d+)"[^>]*?data-side="(old|new)"|data-side="(old|new)"[^>]*?data-line="(\d+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.push(m[1] ? `${m[1]}:${m[2]}` : `${m[4]}:${m[3]}`);
  return out.sort();
}

describe("diff split QA", () => {
  it("(1) large patch pairs fast and falls back to plain", () => {
    const patch = bigPatch(20000);
    const file = parsePatch(patch)[0]!;
    const t0 = performance.now();
    pairSplitRows(numberLines(trimTrailingEmpty(file.lines)));
    expect(performance.now() - t0).toBeLessThan(500);
    const html = render(patch, { defaultMode: "split" });
    expect(html).not.toContain("tok-");
    expect(html).toContain("diff-large-note");
  });

  it("(2) tokenizer has no catastrophic backtracking", () => {
    const inputs = ["'".repeat(5000), '"'.repeat(5000), "`".repeat(5000), "a".repeat(20000), "'abc ".repeat(2000), "/*".repeat(3000), '"\\'.repeat(3000)];
    for (const s of inputs) {
      for (const lang of ["ts", "js", "py", "sh", "css", "json", "html", "md"] as const) {
        const t0 = performance.now();
        tokenizeLine(s, lang);
        expect(performance.now() - t0).toBeLessThan(50);
      }
    }
  });

  it("(3) hostile content is escaped in both modes", () => {
    const patch = `diff --git a/x.ts b/x.ts
--- a/x.ts
+++ b/x.ts
@@ -1,1 +1,2 @@
 ok
+<script>alert(1)</script><img src=x onerror=alert(2)> javascript:alert(3)
`;
    for (const mode of ["unified", "split"]) {
      const html = render(patch, { defaultMode: mode });
      expect(html).not.toContain("<script>");
      expect(html).not.toContain("<img");
      expect(html).toContain("&lt;script&gt;");
    }
  });

  it("(4) sources have no raw HTML, external URLs or dynamic imports", () => {
    for (const f of SRC_FILES) {
      const s = readFileSync(f, "utf8");
      expect(s, f).not.toMatch(/dangerouslySetInnerHTML|innerHTML/);
      expect(s, f).not.toMatch(/https?:\/\//);
      expect(s, f).not.toMatch(/\bimport\s*\(/);
    }
  });

  it("(5) clickable (line, side) set matches across modes; comment lands on one cell", () => {
    const u = render(MIXED, { defaultMode: "unified", onLineClick: () => undefined });
    const s = render(MIXED, { defaultMode: "split", onLineClick: () => undefined });
    expect(clickable(s)).toEqual(clickable(u));
    expect(clickable(s).length).toBeGreaterThan(0);
    const comments = [{ file: "mid.ts", line: 2, side: "old" as const, text: "c" }];
    for (const mode of ["unified", "split"]) {
      const html = render(MIXED, { defaultMode: mode, onLineClick: () => undefined, comments });
      expect((html.match(/has-comment/g) ?? []).length).toBe(1);
      const cell = html.match(/<div[^>]*has-comment[^>]*>/)![0];
      expect(cell).toContain('data-line="2"');
      expect(cell).toContain('data-side="old"');
    }
  });

  it("(6) no-newline marker is a non-clickable meta line in both modes and does not shift numbers", () => {
    const withMarker = clickable(render(MIXED, { defaultMode: "split", onLineClick: () => undefined }));
    const unified = clickable(render(MIXED, { defaultMode: "unified", onLineClick: () => undefined }));
    expect(withMarker).toEqual(unified);
    for (const mode of ["unified", "split"]) {
      const html = render(MIXED, { defaultMode: mode, onLineClick: () => undefined });
      const marker = html.match(/<[^>]*>[^<]*No newline at end of file[^<]*</)?.[0] ?? "";
      expect(marker).not.toContain("data-line");
    }
    const f = parsePatch(MIXED).find((x) => x.path === "mid.ts")!;
    const rows = pairSplitRows(numberLines(trimTrailingEmpty(f.lines)));
    const tail = rows.find((r) => r.type === "pair" && r.right?.text === " tail".slice(1));
    expect(tail && tail.type === "pair" ? tail.right?.line : undefined).toBe(3);
  });

  it("(7) switching mode keeps the draft box exactly once at the same anchor", () => {
    const calls: string[] = [];
    const renderAfterLine = (file: string, line: number, side: "new" | "old"): ReactNode | null => {
      calls.push(`${file}:${line}:${side}`);
      return file === "mid.ts" && line === 2 && side === "old" ? createElement("div", { className: "draft-box" }, "draft") : null;
    };
    const seen: string[][] = [];
    for (const mode of ["unified", "split"]) {
      calls.length = 0;
      const html = render(MIXED, { defaultMode: mode, onLineClick: () => undefined, renderAfterLine });
      expect((html.match(/draft-box/g) ?? []).length).toBe(1);
      expect(calls).toContain("mid.ts:2:old");
      seen.push([...calls].sort());
    }
    expect(seen[1]).toEqual(seen[0]);
  });
});
