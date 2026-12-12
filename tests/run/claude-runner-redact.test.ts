import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ClaudeRunner, type RunnerExit } from "../../src/core/run/claude-runner.js";
import { buildStreamFixture } from "./redact-fixtures.js";

async function runFixture(
  override?: string[],
): Promise<{ runner: ClaudeRunner; text: string; secrets: string[]; events: unknown[] }> {
  const fx = buildStreamFixture();
  const { secrets, extra } = fx;
  const lines = override ?? [...fx.lines, JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "tu-x", content: `note ${extra}` }] } })];
  const events: unknown[] = [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "runner-redact-"));
  const script = path.join(dir, "fake.cjs");
  const data = path.join(dir, "lines.txt");
  // Last line has no trailing newline to exercise the leftover-buffer path.
  fs.writeFileSync(data, lines.join("\n"), "utf8");
  fs.writeFileSync(
    script,
    `process.stdin.resume();process.stdin.on("end",()=>{process.stdout.write(require("fs").readFileSync(${JSON.stringify(data)},"utf8"));});`,
    "utf8",
  );
  const streamFile = path.join(dir, "stream.jsonl");
  const runner = new ClaudeRunner({
    runId: "r1",
    claudePath: process.execPath,
    claudeArgsPrefix: [script],
    cwd: dir,
    env: { ...process.env },
    authMode: "subscription" as never,
    prompt: "hi",
    model: "fake",
    maxTurns: 1,
    maxBudgetUsd: 1,
    timeoutMs: 30000,
    allowedTools: [],
    streamFile,
    maxConcurrentSubagents: 1,
    maxSubagentSpawnDepth: 1,
    redactValues: [extra],
  });
  runner.on("event", (e) => events.push(e));
  await new Promise<RunnerExit>((resolve) => {
    runner.on("exit", resolve);
    runner.start();
  });
  await new Promise((r) => setTimeout(r, 100));
  return { runner, text: fs.readFileSync(streamFile, "utf8"), secrets: [...secrets, extra], events };
}

describe("ClaudeRunner redaction", () => {
  it("writes redacted, valid, delta-free stream.jsonl", async () => {
    const { runner, text, secrets } = await runFixture();
    for (const s of secrets) expect(text).not.toContain(s);
    const lines = text.split("\n").filter((l) => l.length > 0);
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(() => JSON.parse(l)).not.toThrow();
    expect(text).not.toContain("text_delta");
    expect(text).not.toContain("thinking_delta");
    expect(text).toContain('"type":"result"');
    expect(runner.redactor).toBeDefined();
    expect(runner.redactor.tally.byKind["gia-tri-env"]).toBeGreaterThanOrEqual(1);
    expect(Object.keys(runner.redactor.tally.byKind).some((k) => k !== "gia-tri-env")).toBe(true);
  });

  it("keeps the assistant line intact and masks the tool result", async () => {
    const { text } = await runFixture();
    const line = text.split("\n").find((l) => l.includes('"type":"assistant"'));
    expect(line).toBeDefined();
    expect(JSON.parse(line!).message.content[0].name).toBe("Bash");
    expect(text).toContain("[ĐÃ CHE:");
  });

  it("writes the final line without trailing newline, redacted and parseable", async () => {
    const { extra } = buildStreamFixture();
    const last = JSON.stringify({ type: "result", subtype: "success", is_error: false, result: `fin ${extra}`, session_id: "s1" });
    const first = JSON.stringify({ type: "system", subtype: "init", session_id: "s1" });
    const { text, secrets } = await runFixture([first, last]);
    const lines = text.split("\n").filter((l) => l.length > 0);
    expect(lines).toHaveLength(2);
    const tail = JSON.parse(lines[1]!);
    expect(tail.type).toBe("result");
    expect(tail.result).toContain("[\u0110\u00c3 CHE:");
    for (const s of secrets) expect(text).not.toContain(s);
  });

  it("emits runner events without secrets", async () => {
    const { events, secrets } = await runFixture();
    expect(events.length).toBeGreaterThan(0);
    const dump = JSON.stringify(events);
    for (const s of secrets) expect(dump).not.toContain(s);
  });

  it("wraps non-JSON lines as redacted {raw}", async () => {
    const { extra } = buildStreamFixture();
    const { text, secrets } = await runFixture([
      `not json at all ${extra} ${"sk-" + "ant-abcdefghij1234567890"}`,
      JSON.stringify({ type: "result", subtype: "success", is_error: false, result: "ok", session_id: "s1" }),
    ]);
    const lines = text.split("\n").filter((l) => l.length > 0);
    const obj = JSON.parse(lines[0]!);
    expect(typeof obj.raw).toBe("string");
    expect(obj.raw).toContain("not json at all");
    expect(obj.raw).toContain("[\u0110\u00c3 CHE:");
    for (const s of secrets) expect(text).not.toContain(s);
  });
});
