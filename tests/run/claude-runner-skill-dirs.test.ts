import { describe, expect, it } from "vitest";
import { buildClaudeArgs, type RunnerOptions } from "../../src/core/run/claude-runner.js";
import { listCliProviders } from "../../src/core/run/providers/registry.js";

function base(extra: Partial<RunnerOptions> = {}): RunnerOptions {
  return {
    runId: "r1", claudePath: "claude.exe", cwd: ".", env: {}, authMode: "subscription",
    prompt: "x", model: "sonnet", maxTurns: 1, maxBudgetUsd: 1, timeoutMs: 60000, allowedTools: [],
    streamFile: "s.jsonl", maxConcurrentSubagents: 3, maxSubagentSpawnDepth: 1,
    ...extra,
  };
}

/** Hand-written argv of the base options as produced before skillDirs existed. */
const BASELINE = [
  "-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages", "--forward-subagent-text",
  "--model", "sonnet", "--permission-mode", "dontAsk", "--max-turns", "1", "--max-budget-usd", "1",
];

describe("buildClaudeArgs skillDirs", () => {
  it("emits --add-dir pairs before extraArgs and after --session-id / --resume", () => {
    const sid = buildClaudeArgs(base({ skillDirs: ["a", "b"], extraArgs: ["--x"], sessionId: "s1" }));
    const i = sid.indexOf("--add-dir");
    expect(sid.slice(i, i + 4)).toEqual(["--add-dir", "a", "--add-dir", "b"]);
    expect(i).toBeLessThan(sid.indexOf("--x"));
    expect(i).toBeGreaterThan(sid.indexOf("--session-id"));
    const res = buildClaudeArgs(base({ skillDirs: ["a", "b"], extraArgs: ["--x"], resumeSessionId: "s2" }));
    expect(res.indexOf("--add-dir")).toBeGreaterThan(res.indexOf("--resume"));
    expect(res.lastIndexOf("--add-dir")).toBeLessThan(res.indexOf("--x"));
  });

  it("matches the old argv when skillDirs is undefined or empty", () => {
    const none = buildClaudeArgs(base());
    expect(buildClaudeArgs(base({ skillDirs: [] }))).toEqual(none);
    expect(none).not.toContain("--add-dir");
    expect(none).toEqual(BASELINE);
  });

  it("drops empty and whitespace-only entries", () => {
    const args = buildClaudeArgs(base({ skillDirs: ["", "  ", "a"] }));
    expect(args.filter((x) => x === "--add-dir")).toHaveLength(1);
    expect(args.slice(-2)).toEqual(["--add-dir", "a"]);
  });

  it("drops duplicates keeping first-seen order", () => {
    const args = buildClaudeArgs(base({ skillDirs: ["a", "b", "a"] }));
    expect(args.slice(-4)).toEqual(["--add-dir", "a", "--add-dir", "b"]);
    expect(args.filter((x) => x === "--add-dir")).toHaveLength(2);
  });

  it("does not change the order of the other flags", () => {
    const opts = { sessionId: "s1", extraArgs: ["--x"], allowedTools: ["Read"], settingsFile: "set.json" };
    const without = buildClaudeArgs(base(opts));
    const withDirs = buildClaudeArgs(base({ ...opts, skillDirs: ["a", "b"] }));
    const stripped: string[] = [];
    for (let i = 0; i < withDirs.length; i++) {
      if (withDirs[i] === "--add-dir") i++;
      else stripped.push(withDirs[i]!);
    }
    expect(stripped).toEqual(without);
  });

  it("only the claude provider exists, so no other provider can receive skillDirs", () => {
    expect(listCliProviders().map((p) => p.id)).toEqual(["claude"]);
  });
});
