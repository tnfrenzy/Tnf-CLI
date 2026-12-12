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

  it("the office fills the whole stage (no letterbox frame); zen stretches the stage over the screen", () => {
    const css = read("office/city.css");
    expect(css).toMatch(/\.single-screen \.stage-office \{[^}]*container-type: size/);
    expect(css).toMatch(/\.single-screen \.stage-office \.office-viewport \{[^}]*width: 100% !important; height: 100% !important/);
    expect(css).toMatch(/\.single-screen\.zen \.stage-office \{ position: absolute; inset: 0/);
  });

  it("the scene has no dark ground slab under the building", () => {
    expect(read("components/office/OfficeScene25D.tsx")).not.toContain("iso4-ground");
    expect(read("styles.css")).not.toContain("iso4-ground");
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
