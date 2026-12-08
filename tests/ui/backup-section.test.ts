import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dicts } from "../../ui/src/i18n";

const src = readFileSync("ui/src/components/settings/BackupSection.tsx", "utf8");

describe("BackupSection source", () => {
  it("uses the backup api and helpers", () => {
    for (const s of ["api.listBackups(", "api.createBackup(", "api.restoreBackup(", "restoreErrorKey", "backupRows", "canRestore", "useT", "ApiError"]) {
      expect(src).toContain(s);
    }
  });
  it("restore runs only after the confirm step reaches execute", () => {
    expect(src).toContain("nextConfirmStep");
    const exec = src.indexOf('"execute"');
    const call = src.indexOf("api.restoreBackup(");
    expect(exec).toBeGreaterThan(0);
    expect(call).toBeGreaterThan(exec);
  });
  it("every backup. key used exists in vi and en", () => {
    const keys = new Set(src.match(/t\["(backup\.[A-Za-z0-9_]+)"\]/g)?.map((m) => m.slice(3, -2)) ?? []);
    for (const k of ["backup.restartRequired", "backup.warningPrivate", "backup.dir", "backup.create", "backup.restore"]) {
      expect(keys.has(k), k).toBe(true);
    }
    for (const k of [...keys, "backup.restoreFailed"]) {
      expect(k in dicts.vi, k).toBe(true);
      expect(k in dicts.en, k).toBe(true);
    }
  });
});
