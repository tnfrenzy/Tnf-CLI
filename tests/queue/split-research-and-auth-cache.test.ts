import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateSplitterOutput } from "../../src/core/queue/queue-plan.js";
import { clearAuthStatusCache, runBillingGuardCached } from "../../src/core/run/billing-guard.js";

const cmd = (over: Record<string, unknown>) => ({
  id: "a", title: "t", body: "mô tả", files: ["src/a.ts"], dependsOn: [], verify: "npm run typecheck", size: 1, ...over,
});

describe("splitter files rule", () => {
  it("accepts empty files for a research command", () => {
    expect(validateSplitterOutput({ commands: [cmd({ kind: "research", files: [] })] }).ok).toBe(true);
  });
  it("still rejects empty files for a coding command", () => {
    const r = validateSplitterOutput({ commands: [cmd({ files: [] })] });
    expect(r.ok).toBe(false);
  });
});

describe("runBillingGuardCached", () => {
  const FAKE = path.resolve(__dirname, "..", "..", "fixtures", "fake-claude.mjs");
  it("reuses a good answer inside the TTL, asks again after it, and never reuses it for another environment", async () => {
    clearAuthStatusCache();
    let t = 1000;
    const env = { ...process.env };
    const a = await runBillingGuardCached(process.execPath, "subscription", env, [FAKE], () => t);
    t += 1000;
    const b = await runBillingGuardCached(process.execPath, "subscription", env, [FAKE], () => t);
    expect(b.status).toBe(a.status); // same object: no second spawn
    t += 61_000;
    const c = await runBillingGuardCached(process.execPath, "subscription", env, [FAKE], () => t);
    expect(c.status).not.toBe(a.status); // TTL over: asked again
    const bad = await runBillingGuardCached(process.execPath, "subscription", { ...env, FAKE_CLAUDE_AUTH: "api_key" }, [FAKE], () => t).catch((e) => e);
    expect(bad).toBeInstanceOf(Error); // api_key is still refused in subscription mode
  });
});
