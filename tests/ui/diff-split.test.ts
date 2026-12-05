import { describe, expect, it } from "vitest";
import { parsePatch } from "../../ui/src/components/run/DiffView.js";
import { numberLines } from "../../ui/src/run/diffComments.js";
import { pairSplitRows, type SplitRow } from "../../ui/src/run/diffSplit.js";

function num(patch: string) {
  const ls = parsePatch(patch)[0].lines.slice();
  while (ls.length && ls[ls.length - 1].kind === "ctx" && ls[ls.length - 1].text === "") ls.pop();
  return numberLines(ls);
}

function rowsOf(body: string): SplitRow[] {
  const patch = `diff --git a/f.txt b/f.txt\n--- a/f.txt\n+++ b/f.txt\n${body}`;
  return pairSplitRows(num(patch));
}

const pairs = (rows: SplitRow[]) => rows.filter((r) => r.type === "pair") as Extract<SplitRow, { type: "pair" }>[];

describe("pairSplitRows", () => {
  it("pairs 2 del with 3 add, extra add has null left", () => {
    const rows = rowsOf("@@ -1,2 +1,3 @@\n-a\n-b\n+x\n+y\n+z\n");
    expect(rows[0]).toEqual({ type: "hunk", text: "@@ -1,2 +1,3 @@" });
    const p = pairs(rows);
    expect(p).toHaveLength(3);
    expect(p[0].left).toMatchObject({ kind: "del", text: "a", line: 1, side: "old", clickable: true });
    expect(p[0].right).toMatchObject({ kind: "add", text: "x", line: 1, side: "new", clickable: true });
    expect(p[1].left?.text).toBe("b");
    expect(p[1].right?.text).toBe("y");
    expect(p[2].left).toBeNull();
    expect(p[2].right).toMatchObject({ text: "z", line: 3 });
  });

  it("del only (deleted file) has null right", () => {
    const p = pairs(rowsOf("@@ -1,2 +0,0 @@\n-a\n-b\n"));
    expect(p).toHaveLength(2);
    expect(p.every((r) => r.right === null && r.left !== null)).toBe(true);
  });

  it("add only (new file) has null left", () => {
    const p = pairs(rowsOf("@@ -0,0 +1,2 @@\n+a\n+b\n"));
    expect(p).toHaveLength(2);
    expect(p.every((r) => r.left === null && r.right !== null)).toBe(true);
    expect(p[1].right?.line).toBe(2);
  });

  it("context rows between blocks", () => {
    const p = pairs(rowsOf("@@ -1,3 +1,3 @@\n-a\n+A\n keep\n-c\n+C\n"));
    expect(p).toHaveLength(3);
    expect(p[1].left).toEqual({ kind: "ctx", text: "keep", line: 2, side: "old", clickable: false });
    expect(p[1].right).toEqual({ kind: "ctx", text: "keep", line: 2, side: "new", clickable: true });
    expect(p[2].left?.text).toBe("c");
    expect(p[2].right?.text).toBe("C");
  });

  it("empty context line keeps empty text", () => {
    const p = pairs(rowsOf("@@ -1,2 +1,2 @@\n \n-a\n+b\n"));
    expect(p[0].left?.text).toBe("");
    expect(p[0].right?.text).toBe("");
  });

  it("multiple hunks restart numbering", () => {
    const rows = rowsOf("@@ -1 +1 @@\n-a\n+b\n@@ -10 +10 @@\n-c\n+d\n");
    expect(rows.map((r) => r.type)).toEqual(["hunk", "pair", "hunk", "pair"]);
    const p = pairs(rows);
    expect(p[1].left?.line).toBe(10);
    expect(p[1].right?.line).toBe(10);
  });

  it("lines before the first hunk are meta", () => {
    const patch = "diff --git a/f.txt b/f.txt\n--- a/f.txt\n+++ b/f.txt\n stray\n-orphan\n@@ -1 +1 @@\n-a\n+b\n";
    const rows = pairSplitRows(num(patch));
    expect(rows.slice(0, 2).map((r) => r.type)).toEqual(["meta", "meta"]);
    expect(rows.some((r) => r.type === "hunk")).toBe(true);
    expect(pairs(rows)).toHaveLength(1);
  });

  it("no-newline marker inside a del/add block does not break it", () => {
    const rows = rowsOf("@@ -1 +1 @@\n-a\n\\ No newline at end of file\n+b\n");
    expect(rows.map((r) => r.type)).toEqual(["hunk", "pair", "meta"]);
    const p = pairs(rows);
    expect(p[0].left?.text).toBe("a");
    expect(p[0].right?.text).toBe("b");
    expect(rows[2]).toEqual({ type: "meta", text: "\\ No newline at end of file" });
  });

  it("clickable (line, side) set equals unified-mode click targets", () => {
    const body = "@@ -1,4 +1,4 @@\n a\n-b\n-c\n+B\n+C\n+D\n d\n@@ -20 +20,2 @@\n-x\n+y\n+z\n";
    const patch = `diff --git a/f.txt b/f.txt\n--- a/f.txt\n+++ b/f.txt\n${body}`;
    const numbered = num(patch);
    const expected = new Set<string>();
    for (const l of numbered) {
      if (l.kind === "del" && l.oldLine !== null) expected.add(`${l.oldLine}/old`);
      else if ((l.kind === "add" || l.kind === "ctx") && l.newLine !== null) expected.add(`${l.newLine}/new`);
    }
    const actual = new Set<string>();
    for (const r of pairSplitRows(numbered)) {
      if (r.type !== "pair") continue;
      for (const c of [r.left, r.right]) if (c && c.clickable) actual.add(`${c.line}/${c.side}`);
    }
    expect(actual).toEqual(expected);
  });

  it("does not mutate input", () => {
    const patch = "diff --git a/f b/f\n--- a/f\n+++ b/f\n@@ -1 +1 @@\n-a\n+b\n";
    const numbered = num(patch);
    const copy = JSON.stringify(numbered);
    pairSplitRows(numbered);
    expect(JSON.stringify(numbered)).toBe(copy);
  });
});
