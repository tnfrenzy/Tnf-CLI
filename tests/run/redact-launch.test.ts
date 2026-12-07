import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildRunRedactValues, finalizeRunRedaction } from "../../src/core/run/redact-launch.js";
import { createRunRedactor } from "../../src/core/run/redact-event.js";

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "redact-launch-"));
});
afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("buildRunRedactValues", () => {
  it("reads copied env files from the worktree", () => {
    fs.writeFileSync(path.join(tmp, ".env"), "DB=worktree-secret-1\n");
    const v = buildRunRedactValues({ worktreePath: tmp, copiedFiles: [".env"], childEnv: {}, processEnv: {} });
    expect(v).toContain("worktree-secret-1");
  });

  it("reads top-level .env* of repoRoot, skipping templates and subdirs", () => {
    fs.writeFileSync(path.join(tmp, ".env"), "A=repo-secret-a\n");
    fs.writeFileSync(path.join(tmp, ".env.local"), "B=repo-secret-b\n");
    fs.writeFileSync(path.join(tmp, ".env.example"), "C=repo-secret-c\n");
    fs.mkdirSync(path.join(tmp, "sub"));
    fs.writeFileSync(path.join(tmp, "sub", ".env"), "D=repo-secret-d\n");
    const v = buildRunRedactValues({ repoRoot: tmp, childEnv: {}, processEnv: {} });
    expect(v).toContain("repo-secret-a");
    expect(v).toContain("repo-secret-b");
    expect(v).not.toContain("repo-secret-c");
    expect(v).not.toContain("repo-secret-d");
  });

  it("merges child and process env and dedupes", () => {
    const v = buildRunRedactValues({
      childEnv: { API_TOKEN: "shared-value-123", OTHER_KEY: "child-only-value" },
      processEnv: { MY_SECRET: "shared-value-123", PLAIN: "not-sensitive-value" },
    });
    expect(v.filter((x) => x === "shared-value-123")).toHaveLength(1);
    expect(v).toContain("child-only-value");
    expect(v).not.toContain("not-sensitive-value");
  });

  it("returns empty with no sources", () => {
    expect(buildRunRedactValues({ childEnv: {}, processEnv: {} })).toEqual([]);
  });
});

describe("finalizeRunRedaction", () => {
  it("writes redactions.json when something was masked", () => {
    const r = createRunRedactor({ extraValues: ["super-secret-val"] });
    r.text("x super-secret-val y");
    const file = finalizeRunRedaction(tmp, "run1", r);
    expect(file).toBe(path.join(tmp, "runs", "run1", "redactions.json"));
    expect(fs.existsSync(file as string)).toBe(true);
  });

  it("returns null and writes nothing when nothing masked", () => {
    const r = createRunRedactor({ extraValues: ["super-secret-val"] });
    expect(finalizeRunRedaction(tmp, "run2", r)).toBeNull();
    expect(fs.existsSync(path.join(tmp, "runs", "run2"))).toBe(false);
  });

  it("returns null for undefined redactor", () => {
    expect(finalizeRunRedaction(tmp, "run3", undefined)).toBeNull();
  });
});
