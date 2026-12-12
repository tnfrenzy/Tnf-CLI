import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { langFromPath, tokenizeLine, HIGHLIGHT_MAX_LINES } from "../../ui/src/run/syntaxHighlight.js";
import { HighlightedText } from "../../ui/src/components/run/HighlightedText.js";

describe("HighlightedText", () => {
  it("wraps non-plain tokens in tok-* spans", () => {
    const html = renderToStaticMarkup(createElement(HighlightedText, { text: 'const a = "x"', lang: "ts" }));
    expect(html).toContain('<span class="tok-kw">const</span>');
    expect(html).toContain('<span class="tok-str">');
  });
  it("escapes markup and never emits a script tag", () => {
    const text = "<script>alert(1)</script>";
    for (const lang of [null, "ts"] as const) {
      const html = renderToStaticMarkup(createElement(HighlightedText, { text, lang }));
      expect(html).toContain("&lt;script&gt;");
      expect(html).not.toContain("<script");
    }
  });
  it("renders plain tokens without span", () => {
    const html = renderToStaticMarkup(createElement(HighlightedText, { text: "const a", lang: null }));
    expect(html).not.toContain("<span");
    expect(html).toBe("const a");
  });
});

describe("langFromPath", () => {
  it("maps known extensions", () => {
    expect(langFromPath("a.ts")).toBe("ts");
    expect(langFromPath("src\\b.TSX")).toBe("ts");
    expect(langFromPath("x/y.js")).toBe("js");
    expect(langFromPath("a.json")).toBe("json");
    expect(langFromPath("a.css")).toBe("css");
    expect(langFromPath("a.py")).toBe("py");
    expect(langFromPath("a.md")).toBe("md");
    expect(langFromPath("a.sh")).toBe("sh");
    expect(langFromPath("a.html")).toBe("html");
  });
  it("returns null for unknown", () => {
    expect(langFromPath("a.xyz")).toBeNull();
    expect(langFromPath("Makefile")).toBeNull();
    expect(langFromPath("dir.ts/Makefile")).toBeNull();
  });
  it("exports the line cap", () => {
    expect(HIGHLIGHT_MAX_LINES).toBe(3000);
  });
});

describe("tokenizeLine", () => {
  const samples: Array<[string, "ts" | "py" | "sh" | "json" | "css" | "md" | "html"]> = [
    ['const s = "a\\"b" + \'c\' + `d`; // note', "ts"],
    ["let n = 0x1F + 3.14 + 1_000;", "ts"],
    ["def f(x): # hi", "py"],
    ["if [ -f a ]; then echo 'x'; fi", "sh"],
    ['{"a": [1, true, null]}', "json"],
    ["const s = 'unclosed", "ts"],
    ["const s = 'bad\\", "ts"],
    ["", "ts"],
    ["const ñ = 'é' // ✓", "ts"],
    ["a { color: red; }", "css"],
    ["<b>hi</b>", "html"],
    ["# title", "md"],
  ];
  it("joins back to the original text", () => {
    for (const [text, lang] of samples) {
      expect(tokenizeLine(text, lang).map((t) => t.text).join("")).toBe(text);
    }
  });
  it("classifies tokens", () => {
    const kw = tokenizeLine("const x = 1", "ts");
    expect(kw).toContainEqual({ type: "kw", text: "const" });
    expect(kw).toContainEqual({ type: "num", text: "1" });
    expect(tokenizeLine("function f() {}", "ts")).toContainEqual({ type: "kw", text: "function" });
    expect(tokenizeLine('"abc"', "ts")).toEqual([{ type: "str", text: '"abc"' }]);
    expect(tokenizeLine("// hi", "ts")).toEqual([{ type: "com", text: "// hi" }]);
    expect(tokenizeLine("# hi", "py")).toEqual([{ type: "com", text: "# hi" }]);
    expect(tokenizeLine("# hi", "ts").some((t) => t.type === "com")).toBe(false);
    expect(tokenizeLine("a;", "ts")).toContainEqual({ type: "punct", text: ";" });
  });
  it("does not match keywords inside identifiers", () => {
    expect(tokenizeLine("constant", "ts")).toEqual([{ type: "plain", text: "constant" }]);
  });
  it("returns one plain token for null lang or empty text", () => {
    expect(tokenizeLine("const x", null)).toEqual([{ type: "plain", text: "const x" }]);
    expect(tokenizeLine("", "ts")).toEqual([{ type: "plain", text: "" }]);
  });
  it("returns one plain token for very long lines, fast", () => {
    const line = "'" + "a".repeat(4998) + "'";
    expect(line.length).toBe(5000);
    const t0 = Date.now();
    const toks = tokenizeLine(line, "ts");
    expect(Date.now() - t0).toBeLessThan(200);
    expect(toks).toEqual([{ type: "plain", text: line }]);
  });
  it("handles repeated unclosed quotes quickly", () => {
    const line = "'\\".repeat(450);
    const t0 = Date.now();
    const toks = tokenizeLine(line, "ts");
    expect(Date.now() - t0).toBeLessThan(200);
    expect(toks.map((t) => t.text).join("")).toBe(line);
  });
});
