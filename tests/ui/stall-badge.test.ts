import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StallBadge, StallBadgeView } from "../../ui/src/components/run/StallBadge.js";
import { dicts, I18nContext } from "../../ui/src/i18n.js";

const base = {
  badgeLabel: "BADGE_X",
  reasonLabel: "REASON_X",
  sinceLabel: "SINCE_X",
  stopLabel: "STOP_X",
  dismissLabel: "DISMISS_X",
};
const render = (extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(StallBadgeView, { ...base, ...extra }));

const stall = (over: Record<string, unknown> = {}) => ({
  reason: "idle" as const,
  detail: "DETAIL_X",
  detected_at: Date.now() - 5 * 60000,
  dismissed_at: null,
  ...over,
});
const renderC = (run: Record<string, unknown>, compact?: boolean) =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "vi", t: dicts.vi, setLang: () => {} } },
      createElement(StallBadge, { run: run as never, compact }),
    ),
  );

describe("StallBadge", () => {
  it("renders nothing when not shown", () => {
    expect(renderC({ id: "r", status: "running", stall: null })).toBe("");
    expect(renderC({ id: "r", status: "running", stall: stall({ dismissed_at: 5 }) })).toBe("");
    expect(renderC({ id: "r", status: "done", stall: stall() })).toBe("");
  });

  it("renders label and two buttons when stalled", () => {
    const html = renderC({ id: "r", status: "running", stall: stall() });
    expect(html).toContain(dicts.vi["stall.badge"]);
    expect(html).toContain(dicts.vi["stall.stop"]);
    expect(html).toContain(dicts.vi["stall.dismiss"]);
    expect((html.match(/<button/g) ?? []).length).toBe(2);
  });

  it("compact is shorter and omits detail", () => {
    const run = { id: "r", status: "running", stall: stall() };
    const full = renderC(run);
    const small = renderC(run, true);
    expect(small.length).toBeLessThan(full.length);
    expect(small).not.toContain("DETAIL_X");
  });
});

describe("StallBadgeView", () => {
  it("renders normal mode with escaped detail", () => {
    const html = render({ detail: "<b>x</b>" });
    expect(html).toContain("BADGE_X");
    expect(html).toContain("REASON_X");
    expect(html).toContain("SINCE_X");
    expect(html).toContain("STOP_X");
    expect(html).toContain("DISMISS_X");
    expect((html.match(/<button/g) ?? []).length).toBe(2);
    expect(html).toContain("&lt;b&gt;");
    expect(html).not.toContain("<b>x");
  });

  it("compact shows only badge and two small buttons", () => {
    const html = render({ compact: true, detail: "DETAIL_X" });
    expect(html).toContain("BADGE_X");
    expect((html.match(/<button/g) ?? []).length).toBe(2);
    expect(html).toContain("btn-sm");
    expect(html).not.toContain("DETAIL_X");
    expect(html).not.toContain("SINCE_X");
  });

  it("busy disables both buttons", () => {
    const html = render({ busy: true });
    expect((html.match(/disabled=""/g) ?? []).length).toBe(2);
  });

  it("shows error line", () => {
    expect(render({ error: "ERR_X" })).toContain("ERR_X");
    expect(render()).not.toContain("ERR_X");
  });
});
