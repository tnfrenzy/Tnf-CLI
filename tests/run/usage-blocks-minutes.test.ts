import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scanUsage } from "../../src/core/usage/usage-blocks.js";

let tmp: string;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "usage-minutes-"));
});
afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

function line(ts: string, id: string, usage: Record<string, number>): string {
  return JSON.stringify({ timestamp: ts, sessionId: "s1", requestId: "r" + id, message: { id, model: "m1", usage } });
}

function write(lines: string[]): void {
  const full = path.join(tmp, "projects", "p1", "a.jsonl");
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, lines.join("\n") + "\n", "utf8");
}

describe("usage-blocks activeMinutes", () => {
  it("sums entries in the same minute and sorts ascending, counting all token kinds", async () => {
    write([
      line("2026-11-01T12:05:40.000Z", "c", { input_tokens: 1, output_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 4 }),
      line("2026-11-01T12:00:10.000Z", "a", { input_tokens: 10, output_tokens: 20 }),
      line("2026-11-01T12:00:50.000Z", "b", { input_tokens: 5, output_tokens: 5 }),
    ]);
    const r = await scanUsage({ claudeDir: tmp, now: new Date("2026-11-01T12:10:00.000Z") });
    expect(r.activeMinutes).toEqual([
      { t: Date.parse("2026-11-01T12:00:00.000Z"), tokens: 40 },
      { t: Date.parse("2026-11-01T12:05:00.000Z"), tokens: 10 },
    ]);
  });

  it("is empty when there is no active block", async () => {
    write([line("2026-11-01T10:00:00.000Z", "a", { input_tokens: 10, output_tokens: 20 })]);
    const r = await scanUsage({ claudeDir: tmp, now: new Date("2026-11-02T00:00:00.000Z") });
    expect(r.activeBlock).toBeNull();
    expect(r.activeMinutes).toEqual([]);
  });

  it("excludes entries of older blocks", async () => {
    write([
      line("2026-11-01T01:00:00.000Z", "old", { input_tokens: 100, output_tokens: 100 }),
      line("2026-11-01T12:00:30.000Z", "new", { input_tokens: 1, output_tokens: 2 }),
    ]);
    const r = await scanUsage({ claudeDir: tmp, now: new Date("2026-11-01T12:30:00.000Z") });
    expect(r.blocks).toHaveLength(2);
    expect(r.activeMinutes).toEqual([{ t: Date.parse("2026-11-01T12:00:00.000Z"), tokens: 3 }]);
  });
});
