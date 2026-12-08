import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BACKUP_EXCLUDED,
  backupFileName,
  DB_SCHEMA_VERSION,
  isValidBackupName,
  resolveBackupDir,
  resolveConfigPath,
} from "../../src/core/app/backup-types.js";

describe("backup-types", () => {
  it("resolveBackupDir uses LOCALAPPDATA and throws when missing", () => {
    const dir = resolveBackupDir({ LOCALAPPDATA: path.join("X", "Local") });
    expect(dir.split(path.sep).slice(-3)).toEqual(["TNF", "Controller", "backups"]);
    expect(dir.startsWith("X")).toBe(true);
    expect(() => resolveBackupDir({})).toThrow(/LOCALAPPDATA/);
  });

  it("backupFileName builds stamped names for both kinds", () => {
    const t = new Date(2026, 11, 7, 9, 5, 3).getTime();
    expect(backupFileName(t, "backup")).toBe("tnf-backup-20261207-090503.zip");
    expect(backupFileName(t, "prerestore")).toBe("tnf-prerestore-20261207-090503.zip");
    expect(isValidBackupName(backupFileName(t, "backup"))).toBe(true);
    expect(isValidBackupName(backupFileName(t, "prerestore"))).toBe(true);
  });

  it("isValidBackupName rejects traversal, separators and other extensions", () => {
    for (const bad of [
      "..", "../tnf-backup-20261207-090503.zip", "a/tnf-backup-20261207-090503.zip",
      "a\\tnf-backup-20261207-090503.zip", "tnf-backup-20261207-090503.tar", "tnf-backup-20261207-090503.zip.exe",
      "tnf-backup-..-090503.zip", "other-20261207-090503.zip", "",
    ]) expect(isValidBackupName(bad), bad).toBe(false);
  });

  it("BACKUP_EXCLUDED covers secrets and profiles; schema version is positive", () => {
    expect(BACKUP_EXCLUDED).toContain("controller.token");
    expect(BACKUP_EXCLUDED).toContain("cli-profiles");
    expect(DB_SCHEMA_VERSION).toBeGreaterThan(0);
  });

  it("resolveConfigPath prefers TNF_CONFIG", () => {
    expect(resolveConfigPath({ repoRoot: "R" }, { TNF_CONFIG: "C.json" })).toBe("C.json");
    expect(resolveConfigPath({ repoRoot: "R" }, {})).toBe(path.join("R", "config", "controller.json"));
  });
});
