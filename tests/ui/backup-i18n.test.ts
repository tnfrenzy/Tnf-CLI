import { describe, expect, it } from "vitest";
import { dicts } from "../../ui/src/i18n";

const KEYS = [
  "backup.title",
  "backup.create",
  "backup.restore",
  "backup.warningPrivate",
  "backup.confirmRestore",
  "backup.restartRequired",
  "backup.stillRunning",
  "backup.schemaNewer",
  "backup.empty",
  "backup.dir",
  "backup.prerestore",
  "backup.kindBackup",
  "backup.badName",
  "backup.confirmRequired",
  "backup.restoreFailed",
  "backup.confirmYes",
  "backup.cancel",
  "backup.colDate",
  "backup.colSize",
  "backup.colKind",
] as const;

describe("backup.* i18n keys", () => {
  for (const lang of ["vi", "en"] as const) {
    it(`${lang} has every key, non-empty`, () => {
      const d = dicts[lang] as Record<string, string>;
      for (const k of KEYS) expect((d[k] ?? "").trim().length, `${lang}.${k}`).toBeGreaterThan(0);
    });
  }
  it("both languages have the same backup.* keys", () => {
    const pick = (l: "vi" | "en") => Object.keys(dicts[l]).filter((k) => k.startsWith("backup.")).sort();
    expect(pick("vi")).toEqual(pick("en"));
  });
});
