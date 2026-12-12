import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PREFLIGHT_SCRIPTS, detectChecks, preflightBlock, runPreflight, type CheckRunner } from "../../src/core/queue/integrate-preflight.js";

describe("integrate preflight (pure parts)", () => {
  let dir: string;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-pf-unit-")); });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
  const pkg = (scripts: Record<string, unknown>) => fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ scripts }));

  it("only the fixed script names can ever run, and only those the repo defines, in order", () => {
    expect([...PREFLIGHT_SCRIPTS]).toEqual(["typecheck", "test", "build"]);
    pkg({ build: "b", test: "t", lint: "l", "test:fast": "f" });
    expect(detectChecks(dir)).toEqual({ present: ["test", "build"], missing: ["typecheck"] });
    fs.rmSync(path.join(dir, "package.json"));
    expect(detectChecks(dir).present).toEqual([]);
  });

  it("stops at the first failure and keeps its tail; all green is ok", async () => {
    pkg({ typecheck: "a", test: "b", build: "c" });
    const seen: string[] = [];
    const run = (fail?: string): CheckRunner => async (name) => { seen.push(name); return { code: name === fail ? 2 : 0, tail: name === fail ? "boom" : "", ms: 1, timedOut: false }; };
    const ok = await runPreflight(dir, run());
    expect(ok.ok).toBe(true);
    expect(seen).toEqual(["typecheck", "test", "build"]);
    seen.length = 0;
    const bad = await runPreflight(dir, run("test"));
    expect(bad.ok).toBe(false);
    expect(seen).toEqual(["typecheck", "test"]);
    expect(bad.outcomes[1]).toMatchObject({ name: "test", code: 2, tail: "boom" });
  });

  it("the prompt block names what passed, shows the failure as untrusted data and forbids re-running the green steps", () => {
    const block = preflightBlock({ ok: false, missing: [], outcomes: [
      { name: "typecheck", code: 0, tail: "", ms: 1, timedOut: false },
      { name: "test", code: 1, tail: "FAIL tests/x.test.ts", ms: 1, timedOut: false },
    ] });
    expect(block).toContain("npm run typecheck: ĐẠT");
    expect(block).toContain("npm run test: LỖI (mã 1)");
    expect(block).toContain("<<<PREFLIGHT\nFAIL tests/x.test.ts\nPREFLIGHT>>>");
    expect(block).toContain("KHÔNG chạy lại các bước đã ĐẠT");
  });
});
