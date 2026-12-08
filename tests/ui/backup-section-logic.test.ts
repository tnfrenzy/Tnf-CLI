import { describe, expect, it } from "vitest";
import { backupRows, canRestore, restoreErrorKey, type BackupItem } from "../../ui/src/settings/backupSection";

const it1: BackupItem = { name: "tnf-backup-1.zip", size: 2048, createdAt: 1000, kind: "backup" };
const it2: BackupItem = { name: "tnf-prerestore-2.zip", size: 500, createdAt: 3000, kind: "prerestore" };
const it3: BackupItem = { name: "tnf-backup-3.zip", size: 3 * 1024 * 1024, createdAt: 2000, kind: "backup" };

describe("backupRows", () => {
  it("sorts newest first and flags prerestore", () => {
    const rows = backupRows([it1, it2, it3], "en");
    expect(rows.map((r) => r.name)).toEqual([it2.name, it3.name, it1.name]);
    expect(rows[0].isPrerestore).toBe(true);
    expect(rows[0].kindKey).toBe("backup.prerestore");
    expect(rows[1].isPrerestore).toBe(false);
  });
  it("formats size and date, does not mutate input", () => {
    const input = [it1, it2];
    const rows = backupRows(input, "vi");
    expect(input[0]).toBe(it1);
    expect(rows[1].size).toBe("2 KB");
    expect(rows[0].size).toBe("500 B");
    expect(rows[0].date.length).toBeGreaterThan(0);
  });
  it("handles empty list", () => {
    expect(backupRows([], "en")).toEqual([]);
  });
});

describe("restoreErrorKey", () => {
  it("has dedicated keys for known codes", () => {
    expect(restoreErrorKey("still_running")).toBe("backup.stillRunning");
    expect(restoreErrorKey("schema_newer")).toBe("backup.schemaNewer");
    expect(restoreErrorKey("bad_name")).not.toBe(restoreErrorKey("zzz"));
  });
  it("gives a generic key for unknown codes", () => {
    expect(restoreErrorKey("weird")).toBe("backup.restoreFailed");
    expect(restoreErrorKey("toString")).toBe("backup.restoreFailed");
  });
});

describe("canRestore", () => {
  it("is false when busy", () => {
    expect(canRestore(it1, true)).toBe(false);
    expect(canRestore(it1, false)).toBe(true);
  });
});
