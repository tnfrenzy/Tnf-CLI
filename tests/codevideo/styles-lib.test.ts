import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import vm from "node:vm";
import { CV_STYLES } from "../../src/core/codevideo/catalog";

const root = resolve(__dirname, "..", "..");
const libPath = join(root, "config", "codevideo", "lib", "tnf-styles.js");
const source = readFileSync(libPath, "utf8");

interface Tokens {
  colors: string[];
  fonts: { heading: string; body: string };
  radius: number;
}
interface Styles {
  tokens: Record<string, Tokens>;
  css: (id: string) => string;
  apply: (root: unknown, id: string) => boolean;
}

interface FakeTag {
  id: string;
  textContent: string;
}

function fakeDom() {
  const tags: FakeTag[] = [];
  const doc = {
    head: {
      appendChild(t: FakeTag) {
        tags.push(t);
      },
    },
    getElementById(id: string) {
      return tags.find((t) => t.id === id) ?? null;
    },
    createElement(): FakeTag {
      return { id: "", textContent: "" };
    },
  };
  const classes: string[] = [];
  const rootEl = {
    ownerDocument: doc,
    classList: {
      get length() {
        return classes.length;
      },
      add(c: string) {
        if (!classes.includes(c)) classes.push(c);
      },
      remove(c: string) {
        const i = classes.indexOf(c);
        if (i >= 0) classes.splice(i, 1);
      },
    } as unknown as DOMTokenList,
  };
  // index access for the fake classList
  const proxied = new Proxy(rootEl.classList as object, {
    get(target, prop) {
      if (typeof prop === "string" && /^\d+$/.test(prop)) return classes[Number(prop)];
      return Reflect.get(target, prop);
    },
  });
  (rootEl as { classList: unknown }).classList = proxied;
  return { rootEl, tags, classes };
}

function load(): Styles {
  const window: Record<string, unknown> = {};
  const ctx = vm.createContext({ window });
  vm.runInContext(source, ctx, { filename: "tnf-styles.js" });
  return window.TNF_STYLES as Styles;
}

describe("tnf-styles.js (node:vm)", () => {
  const S = load();

  it("has tokens matching the catalog swatch for every style id", () => {
    for (const style of CV_STYLES) {
      const t = S.tokens[style.id];
      expect(t, style.id).toBeTruthy();
      expect([...t.colors], style.id).toEqual(style.swatch);
      expect(typeof t.fonts.heading).toBe("string");
      expect(typeof t.fonts.body).toBe("string");
      expect(typeof t.radius).toBe("number");
    }
    expect(Object.keys(S.tokens).sort()).toEqual(CV_STYLES.map((s) => s.id).sort());
  });

  it("css(id) is non-empty and defines --tnf- variables", () => {
    for (const style of CV_STYLES) {
      const out = S.css(style.id);
      expect(out.length, style.id).toBeGreaterThan(0);
      expect(out, style.id).toContain("--tnf-");
      expect(out, style.id).toContain(".tnf-style-" + style.id);
    }
  });

  it("unknown id: css returns empty string and apply returns false", () => {
    const { rootEl, tags, classes } = fakeDom();
    expect(S.css("nope")).toBe("");
    expect(S.apply(rootEl, "nope")).toBe(false);
    expect(tags.length).toBe(0);
    expect(classes.length).toBe(0);
  });

  it("css has no keyframes, animation or transition", () => {
    for (const style of CV_STYLES) {
      expect(S.css(style.id), style.id).not.toMatch(/@keyframes|animation|transition/);
    }
  });

  it("css is deterministic", () => {
    for (const style of CV_STYLES) {
      expect(S.css(style.id)).toBe(S.css(style.id));
    }
  });

  it("apply sets the class and keeps a single style tag", () => {
    const { rootEl, tags, classes } = fakeDom();
    expect(S.apply(rootEl, "hud")).toBe(true);
    expect(S.apply(rootEl, "bauhaus")).toBe(true);
    expect(classes).toEqual(["tnf-style-bauhaus"]);
    expect(tags.length).toBe(1);
    expect(tags[0].id).toBe("tnf-styles-style");
    expect(tags[0].textContent).toBe(S.css("bauhaus"));
  });

  it("source avoids nondeterministic and network APIs", () => {
    for (const banned of ["Math.random", "Date.now", "requestAnimationFrame", "fetch(", "XMLHttpRequest"]) {
      expect(source.includes(banned), banned).toBe(false);
    }
  });
});
