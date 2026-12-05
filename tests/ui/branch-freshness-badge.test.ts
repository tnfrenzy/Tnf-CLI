import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BranchFreshnessBadge, BranchFreshnessView } from "../../ui/src/components/queue/BranchFreshnessBadge.js";
import { dicts, I18nContext } from "../../ui/src/i18n.js";
import { freshnessBadgeView } from "../../ui/src/run/branchFreshness.js";
import type { BranchFreshness } from "../../ui/src/types.js";

const mk = (o: Partial<BranchFreshness>): BranchFreshness => ({
  status: "stale", behind: 3, ahead: 1, conflictFiles: [], baseSha: "a", branchSha: "b", mergeTreeSupported: true, ...o,
});
const wrap = (el: unknown) =>
  renderToStaticMarkup(
    createElement(I18nContext.Provider, { value: { lang: "vi", t: dicts.vi, setLang: () => {} } }, el as never),
  );
const render = (props: Record<string, unknown>) => wrap(createElement(BranchFreshnessBadge, props as never));

describe("freshnessBadgeView", () => {
  it("hides for null", () => expect(freshnessBadgeView(null).show).toBe(false));
  it("canUpdate only for clean stale + committed", () => {
    expect(freshnessBadgeView(mk({})).canUpdate).toBe(true);
    expect(freshnessBadgeView(mk({}), "đang chạy").canUpdate).toBe(false);
    expect(freshnessBadgeView(mk({ mergeTreeSupported: false })).canUpdate).toBe(false);
  });
});

describe("BranchFreshnessBadge", () => {
  it("renders nothing for null", () => expect(render({ freshness: null })).toBe(""));
  it("stale clean shows update button when onUpdate given", () => {
    const html = render({ freshness: mk({}), onUpdate: () => {}, onRecheck: () => {} });
    expect(html).toContain(dicts.vi.freshness_update);
    expect(html).toContain(dicts.vi.freshness_recheck);
    expect(render({ freshness: mk({}) })).not.toContain(dicts.vi.freshness_update);
  });
  it("conflict lists files (open) and has no update button", () => {
    const f = mk({ status: "conflict", conflictFiles: ["src/a.ts"] });
    const html = wrap(
      createElement(BranchFreshnessView, { freshness: f, onUpdate: () => {}, open: true, onToggle: () => {}, confirmUpdate: () => true }),
    );
    expect(html).toContain("src/a.ts");
    expect(html).toContain("verdict err");
    expect(html).not.toContain(dicts.vi.freshness_update);
  });
  it("collapsed by default hides files", () => {
    expect(render({ freshness: mk({ status: "conflict", conflictFiles: ["src/a.ts"] }) })).not.toContain("src/a.ts");
  });
  it("busy disables buttons", () => {
    expect(render({ freshness: mk({}), onUpdate: () => {}, busy: true })).toContain("disabled");
  });
  it("compact is a single span without buttons", () => {
    const html = render({ freshness: mk({}), compact: true, onUpdate: () => {} });
    expect(html.startsWith("<span")).toBe(true);
    expect(html).not.toContain("<button");
  });
});
