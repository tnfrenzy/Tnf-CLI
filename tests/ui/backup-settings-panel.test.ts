import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const panel = readFileSync("ui/src/pages/SettingsPanel.tsx", "utf8");

describe("SettingsPanel mounts BackupSection", () => {
  it("imports BackupSection", () => {
    expect(panel).toContain('import { BackupSection } from "../components/settings/BackupSection";');
  });
  it("renders BackupSection right after CleanupSection", () => {
    const cleanup = panel.indexOf("<CleanupSection />");
    const backup = panel.indexOf("<BackupSection />");
    expect(cleanup).toBeGreaterThan(0);
    expect(backup).toBeGreaterThan(cleanup);
    expect(panel.slice(cleanup + "<CleanupSection />".length, backup).trim()).toBe("");
  });
});
