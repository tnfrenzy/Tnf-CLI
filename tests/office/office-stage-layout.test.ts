import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const UI = path.resolve(__dirname, "..", "..", "ui", "src");
const read = (p: string) => fs.readFileSync(path.join(UI, p), "utf8");

describe("office stage: no zoom-reset button, no legend line, office fills the stage", () => {
  it("the zoom bar has only + and − (no fit/reset button)", () => {
    const src = read("components/office/OfficeViewport.tsx");
    expect(src).not.toContain("office_zoom_reset");
    expect(src).not.toContain("⤢");
    expect(src).toContain("office_zoom_in");
    expect(src).toContain("office_zoom_out");
  });

  it("the stage has no 'idle · working · done' legend under the office", () => {
    const src = read("office/OfficeStage.tsx");
    expect(src).not.toContain("legend_idle");
    expect(src).not.toContain("stage-legend");
    expect(read("office/city.css")).not.toContain(".stage-legend");
  });

  it("the office is sized by the stage in both directions (container query on the stage, ratio from the viewport)", () => {
    const css = read("office/city.css");
    expect(css).toMatch(/\.single-screen \.stage-office \{[^}]*container-type: size/);
    expect(css).toMatch(/\.single-screen \.stage-office \.office-viewport \{[^}]*min\(100cqw, calc\(100cqh \* var\(--ov-ratio/);
    expect(read("components/office/OfficeViewport.tsx")).toContain('"--ov-ratio"');
  });
});

describe("full-scene mode (zen) keeps the status chip", () => {
  it("only the sidebar is hidden in zen; the chip stays and sits below the exit button, clear of the zoom bar", () => {
    const css = read("office/city.css");
    expect(css).toMatch(/\.single-screen\.zen \.side \{ display: none; \}/);
    expect(css).not.toMatch(/\.single-screen\.zen[^{]*\.scene-hud[^{]*\{[^}]*display: none/);
    expect(css).toMatch(/\.single-screen\.zen \.scene-hud \{[^}]*top: 56px[^}]*left: 18px/);
  });

  it("App renders the chip whether or not zen is on", () => {
    const app = read("App.tsx");
    const chip = app.indexOf('className={`scene-hud');
    const zenExit = app.indexOf("zen-exit");
    expect(chip).toBeGreaterThan(-1);
    expect(zenExit).toBeGreaterThan(chip);
    expect(app.slice(Math.max(0, chip - 80), chip)).not.toMatch(/zen\s*\?|!zen\s*&&|zen\s*&&/);
  });
});
