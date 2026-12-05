import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentInfo, NormalizedEvent } from "../../src/core/run/events.js";
import type { CliRunner } from "../../src/core/run/providers/types.js";
import { createRunRedactor } from "../../src/core/run/redact-event.js";
import { finalizeRunRedaction } from "../../src/core/run/redact-launch.js";
import { saveFinalAnswerAsReport, saveRoleNote } from "../../src/core/run/run-artifacts.js";
import { RunEventSink, type EventSinkHost } from "../../src/core/run/run-event-sink.js";
import { RunStore } from "../../src/core/run/run-store.js";
import { StreamParser } from "../../src/core/run/stream-parser.js";
import { SAFE_SAMPLES, buildStreamFixture } from "./redact-fixtures.js";

const runRow = (id: string) => ({ id, status: "running" as const, prompt: "x", mode: "m", model: null, session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: "D:/x" });
const emptyUsage = { input: 0, output: 0, cache_read: 0, cache_write: 0 };

const cleanup: Array<() => void> = [];
afterEach(() => {
  while (cleanup.length) cleanup.pop()!();
});

function runPipeline(windowMs: number) {
  const { lines, secrets } = buildStreamFixture();
  const safeLine = (label: string) => JSON.stringify({ type: "assistant", message: { id: `safe-${label}`, content: [{ type: "text", text: SAFE_SAMPLES.find((s) => s.label === label)!.text }] } });
  const fixtureLines = [...lines.slice(0, -1), safeLine("git-sha-7"), safeLine("git-sha-40"), lines[lines.length - 1]!];

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "redact-e2e-"));
  const redactor = createRunRedactor({ extraValues: secrets });
  const textInputs: string[] = [];
  const origText = redactor.text.bind(redactor);
  vi.spyOn(redactor, "text").mockImplementation((s: string, w: string) => {
    textInputs.push(s);
    return origText(s, w);
  });
  const parser = new StreamParser("r", { redact: (t, w) => redactor.text(t, w) });
  const runner = { parser, redactor } as unknown as CliRunner;

  const store = new RunStore(":memory:");
  store.createRun(runRow("r"));
  store.createRun(runRow("r2"));
  cleanup.push(() => { store.close(); fs.rmSync(tmp, { recursive: true, force: true }); vi.restoreAllMocks(); });
  const appendCalls: unknown[][] = [];
  const origAppend = store.appendEvents.bind(store);
  vi.spyOn(store, "appendEvents").mockImplementation((...a: Parameters<typeof origAppend>) => { appendCalls.push(a); return origAppend(...a); });
  const updateCalls: unknown[][] = [];
  const origUpdate = store.updateRun.bind(store);
  vi.spyOn(store, "updateRun").mockImplementation((...a: Parameters<typeof origUpdate>) => { updateCalls.push(a); return origUpdate(...a); });

  const emitted: string[] = [];
  const timers: Array<{ fn: () => void; live: boolean }> = [];
  const host = {
    store, lastRateLimit: null, emit: (_n: string, p: unknown) => { emitted.push(JSON.stringify(p)); },
    emitUpdated: () => undefined, notifyWebhook: () => undefined, noteQuotaReset: () => undefined,
  } as unknown as EventSinkHost;
  const sink = new RunEventSink(host, {
    deltaWindowMs: windowMs,
    setTimer: (fn) => { const t = { fn, live: true }; timers.push(t); return t; },
    clearTimer: (h) => { (h as { live: boolean }).live = false; },
  });
  const fire = () => { for (const t of timers) if (t.live) { t.live = false; t.fn(); } };
  const notes = new Map<string, number>();
  const coding = { runDir: tmp, notesWritten: notes };
  const emit = (runId: string, ev: NormalizedEvent) => sink.onEvent(runId, runner, ev, coding);

  // Simulate ClaudeRunner: stream.jsonl gets the masked line, then the parser and the sink see it.
  fixtureLines.forEach((line, i) => {
    fs.appendFileSync(path.join(tmp, "stream.jsonl"), redactor.jsonLine(line) + "\n", "utf8");
    for (const ev of parser.feedLine(line)) emit("r", ev);
    if (i === 5) { fire(); sink.flush("r"); }
  });

  // Notes: planner via the sink (agent.finished), reviewer directly; different roles so both files exist.
  const planner: AgentInfo = { agent_id: "ag-planner", role: "planner", parent_id: "coordinator", tool_use_id: null, status: "finished", usage: emptyUsage, reply: `Kế hoạch dùng khóa ${secrets[0]} để gọi API.` };
  parser.agents.set(planner.agent_id, planner);
  emit("r", { type: "agent.finished", agent_id: planner.agent_id, summary: "xong" });
  const reviewer: AgentInfo = { agent_id: "ag-reviewer", role: "reviewer", parent_id: "coordinator", tool_use_id: null, status: "finished", usage: emptyUsage, reply: `Soát xét: thấy token ${secrets[2]} trong log.` };
  saveRoleNote(tmp, reviewer, notes, (t, w) => redactor.text(t, w));

  // Report and result text, verdict, error of the secondary run.
  const resultText = `Kết quả cuối. ${secrets[3]} ` + "Nội dung dài. ".repeat(120);
  saveFinalAnswerAsReport(tmp, resultText, (t, w) => redactor.text(t, w));
  emit("r", { type: "agent.verdict", agent_id: "ag-reviewer", role: "reviewer", verdict: "PASS", note: `ghi chú có ${secrets[1]}` });
  emit("r", { type: "run.result", ok: true, text: resultText, cost_usd_est: 0.1, usage: emptyUsage, num_turns: 1, duration_ms: 5 } as never);
  emit("r2", { type: "run.error", kind: "crash", message: `lỗi với ${secrets[0]}` });
  fire();
  sink.flushAll();

  // Contract check: no real stderr path in the worktree yet (providers only declare it), so exercise the redactor directly.
  const maskedStderr = redactor.text("stderr: " + secrets[1], "stderr");

  const reportPath = finalizeRunRedaction(tmp, "run-e2e", redactor);
  const redactionsJson = reportPath ? fs.readFileSync(reportPath, "utf8") : null;
  return { store, tmp, emitted, appendCalls, updateCalls, textInputs, redactor, secrets, fixtureLines, notes, maskedStderr, reportPath, redactionsJson };
}

describe.each([0, 150])("redact e2e windowMs %i", (windowMs) => {
  it("smoke: pipeline runs and stores events", () => {
    const p = runPipeline(windowMs);
    expect(p.appendCalls.length).toBeGreaterThan(0);
    expect(p.redactor.tally.total).toBeGreaterThanOrEqual(p.secrets.length);
  });

  it("writes both notes, the report and redactions.json; masks error, verdicts and stderr", () => {
    const p = runPipeline(windowMs);
    expect(fs.readdirSync(path.join(p.tmp, "notes")).sort()).toEqual(["planner.md", "reviewer.md"]);
    expect(fs.existsSync(path.join(p.tmp, "report.md"))).toBe(true);
    expect(p.redactionsJson).not.toBeNull();
    expect(JSON.parse(p.redactionsJson!).total).toBe(p.redactor.tally.total);
    expect(p.maskedStderr.startsWith("stderr: ")).toBe(true);
    expect(p.store.getRun("r2")!.error).toContain("crash");
    expect(p.store.getRun("r")!.verdicts).toHaveLength(1);
  });

  it("leaks no secret anywhere", () => {
    const p = runPipeline(windowMs);
    const readAll = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? readAll(path.join(dir, d.name)) : [fs.readFileSync(path.join(dir, d.name), "utf8")]));
    const run = p.store.getRun("r")!;
    const run2 = p.store.getRun("r2")!;
    const surfaces: Record<string, string> = {
      stored: JSON.stringify(p.appendCalls),
      emitted: p.emitted.join("\n"),
      updates: JSON.stringify(p.updateCalls),
      agents: JSON.stringify(run.agents),
      result_text: String(run.result_text ?? ""),
      error: String(run2.error ?? ""),
      verdicts: JSON.stringify(run.verdicts),
      files: readAll(p.tmp).join("\n"),
      stderr: p.maskedStderr,
    };
    for (const [name, text] of Object.entries(surfaces)) {
      for (const s of p.secrets) expect(text.includes(s), `${name} leaks a secret`).toBe(false);
    }
    // Windowed deltas are coalesced before masking, so the split token is only guaranteed masked at 150.
    const deltas = p.appendCalls.flatMap((c) => c[1] as NormalizedEvent[]).filter((e) => e.type === "text.delta");
    if (windowMs === 150) expect(deltas.map((e) => JSON.stringify(e)).join("").includes(p.secrets[2]!)).toBe(false);
  });

  it("keeps git SHAs, adds the notice before the terminal event, and tallies consistently", () => {
    const p = runPipeline(windowMs);
    const stored = JSON.stringify(p.appendCalls.filter((c) => c[0] === "r"));
    for (const label of ["git-sha-7", "git-sha-40"]) expect(stored).toContain(SAFE_SAMPLES.find((s) => s.label === label)!.text);
    const events = p.appendCalls.filter((c) => c[0] === "r").flatMap((c) => c[1] as NormalizedEvent[]);
    const noticeAt = events.findIndex((e) => e.type === "notice" && (e as { key?: string }).key === "secrets_redacted");
    const termAt = events.findIndex((e) => e.type === "run.result" || e.type === "run.error");
    expect(noticeAt).toBeGreaterThanOrEqual(0);
    expect(noticeAt).toBeLessThan(termAt);
    const { tally } = p.redactor;
    // Counting rule: every string handed to redactor.text (stream lines, event fields, notes, report, stderr)
    // counts each non-overlapping literal occurrence of each secret once. Reference count uses split(), not the redactor.
    // textInputs is recorded per window, so the expectation is computed per windowMs run.
    const expectedTotal = p.textInputs.reduce((sum, input) => sum + p.secrets.reduce((n, s) => n + input.split(s).length - 1, 0), 0);
    expect(expectedTotal).toBeGreaterThanOrEqual(p.secrets.length);
    expect(tally.total).toBe(expectedTotal);
    expect(Object.values(tally.byKind).reduce((a, b) => a + b, 0)).toBe(tally.total);
    expect(tally.positions.length).toBe(tally.total);
    expect(p.textInputs.length).toBeGreaterThan(0);
    const report = JSON.parse(p.redactionsJson!);
    expect(report.total).toBe(tally.total);
    expect(report.positions).toHaveLength(tally.total);
    for (const pos of report.positions) expect(Object.keys(pos).sort()).toEqual(["kind", "start", "where"]);
    for (const s of p.secrets) expect(p.redactionsJson!.includes(s)).toBe(false);
  });
});
