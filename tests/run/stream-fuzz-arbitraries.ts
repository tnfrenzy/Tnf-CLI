import { StringDecoder } from "node:string_decoder";
import fc from "fast-check";

// Fuzz generators for the claude stream-json protocol. Not a test file (no .test.ts suffix).
// expectTypes were checked against src/core/run/stream-parser.ts (no import from src on purpose).

function envSeed(): number {
  const raw = process.env["FUZZ_SEED"];
  if (raw !== undefined && /^-?\d+$/.test(raw)) {
    const n = Number(raw);
    if (Number.isInteger(n)) return n;
  }
  return 20261203;
}

function envRuns(): number {
  const raw = process.env["FUZZ_RUNS"];
  if (raw !== undefined && /^\d+$/.test(raw)) {
    const n = Number(raw);
    if (Number.isInteger(n) && n > 0) return n;
  }
  return 200;
}

export const FUZZ_SEED: number = envSeed();
export const FUZZ_RUNS: number = envRuns();

export interface LineCase {
  line: string;
  expectTypes: string[];
}
export interface ScriptCase {
  lines: string[];
  expectTypes: string[];
}

// Well-formed pool: ASCII (no uppercase, so no accidental "VERDICT:"), Vietnamese, whole emoji, tab, newline.
const SAFE_CHARS = [..."abcdefghijklmnopqrstuvwxyz0123456789 .,;:!?-_/()[]{}\"'\\"];
const VIET_CHARS = ["à", "á", "ả", "ã", "ạ", "ă", "ằ", "â", "ầ", "đ", "ê", "ế", "ệ", "ô", "ồ", "ơ", "ớ", "ư", "ừ", "ỹ", "Việt", "Tiếng"];
const EMOJI_CHARS = ["😀", "🚀", "👨‍👩‍👧", "🇻🇳", "✅"];
const POOL_NO_NL = [...SAFE_CHARS, ...VIET_CHARS, ...EMOJI_CHARS, "\t"];
const POOL_WITH_NL = [...POOL_NO_NL, "\n"];

function textOf(pool: string[], minLength: number, maxLength: number): fc.Arbitrary<string> {
  return fc.array(fc.constantFrom(...pool), { minLength, maxLength }).map((a) => a.join(""));
}
const arbText = (): fc.Arbitrary<string> => textOf(POOL_WITH_NL, 1, 12);
/** Text that starts with a letter-ish char so trim/startsWith checks are stable. */
const arbWord = (): fc.Arbitrary<string> => textOf(POOL_WITH_NL, 1, 10).map((s) => `w${s}`);

const arbUsageObj = (): fc.Arbitrary<Record<string, number>> =>
  fc.record({
    input_tokens: fc.integer({ min: 0, max: 5000 }),
    output_tokens: fc.integer({ min: 1, max: 5000 }),
    cache_read_input_tokens: fc.integer({ min: 0, max: 5000 }),
    cache_creation_input_tokens: fc.integer({ min: 0, max: 5000 }),
  });

const J = (v: unknown): string => JSON.stringify(v);

export function arbValidEventLine(): fc.Arbitrary<LineCase> {
  const fakeSession = "sess-fake-0001";
  const arbMsgId = fc.nat({ max: 100000 }).map((n) => `msg_fake_${n}`);
  const ok = (v: unknown, expectTypes: string[]): LineCase => ({ line: J(v), expectTypes });

  const init = fc
    .record({ model: fc.constantFrom("fake-model-a", "fake-model-b"), tools: fc.array(fc.constantFrom("Bash", "Read", "Agent", "Task"), { maxLength: 4 }) })
    .map((r) => ok({ type: "system", subtype: "init", session_id: fakeSession, model: r.model, claude_code_version: "0.0.0-fake", tools: r.tools }, ["run.started"]));
  const silent = fc
    .constantFrom("hook_started", "status", "thinking_tokens")
    .map((subtype) => ok({ type: "system", subtype, session_id: fakeSession }, []));
  const apiRetry = fc.record({ attempt: fc.nat({ max: 9 }), error: arbText() }).map((r) => ok({ type: "system", subtype: "api_retry", attempt: r.attempt, error: r.error }, ["api.retry"]));
  const notification = fc.record({ key: arbWord(), text: arbText() }).map((r) => ok({ type: "system", subtype: "notification", key: r.key, text: r.text }, ["notice"]));
  const vcs = fc.record({ branch: arbWord(), kind: fc.constantFrom("commit", "checkout") }).map((r) => ok({ type: "system", subtype: "vcs_state_changed", kind: r.kind, branch: r.branch, cwd: "C:/fake/worktree" }, ["vcs.commit"]));
  const textDelta = arbText().map((t) => ok({ type: "stream_event", parent_tool_use_id: null, event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } } }, ["text.delta"]));
  const thinkingDelta = arbText().map((t) => ok({ type: "stream_event", parent_tool_use_id: null, event: { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: t } } }, ["thinking.delta"]));
  const result = fc
    .record({ text: arbText(), idx: fc.nat({ max: 5 }), turns: fc.nat({ max: 20 }), dur: fc.nat({ max: 100000 }) })
    .map((r) => ok({ type: "result", subtype: "success", is_error: false, result: r.text, result_index: r.idx, num_turns: r.turns, duration_ms: r.dur }, ["run.segment"]));
  const rate = fc
    .record({ five: fc.double({ min: 0, max: 1, noNaN: true }), seven: fc.double({ min: 0, max: 1, noNaN: true }), reset: fc.integer({ min: 1_700_000_000, max: 1_900_000_000 }) })
    .map((r) =>
      ok(
        {
          type: "rate_limit_event",
          rate_limit_info: {
            status: "allowed",
            resetsAt: r.reset,
            rateLimitType: "five_hour",
            isUsingOverage: false,
            unifiedWindows: { five_hour: { utilization: r.five, resetsAt: r.reset }, seven_day: { utilization: r.seven, resetsAt: r.reset } },
          },
        },
        ["rate.limit"],
      ),
    );
  const assistantText = fc
    .record({ id: arbMsgId, text: arbText(), usage: fc.option(arbUsageObj(), { nil: undefined }) })
    .map((r) =>
      ok(
        { type: "assistant", parent_tool_use_id: null, message: { id: r.id, role: "assistant", content: [{ type: "text", text: r.text }], ...(r.usage ? { usage: r.usage } : {}) } },
        r.usage ? ["text.message", "usage.update"] : ["text.message"],
      ),
    );
  const userPlain = arbText().map((t) => ok({ type: "user", parent_tool_use_id: null, message: { role: "user", content: [{ type: "text", text: t }] } }, []));

  return fc.oneof(init, silent, apiRetry, notification, vcs, textDelta, thinkingDelta, result, rate, assistantText, userPlain);
}

interface Step {
  tool: "Agent" | "Task" | "Bash" | "Read";
  asyncLaunch: boolean;
  usage: Record<string, number> | undefined;
  text: string;
  extras: { started: boolean; progress: boolean; notify: "none" | "plain" | "verdict" };
}

export function arbEventScript(): fc.Arbitrary<ScriptCase> {
  const arbStep: fc.Arbitrary<Step> = fc.record({
    tool: fc.constantFrom("Agent", "Task", "Bash", "Read"),
    asyncLaunch: fc.boolean(),
    usage: fc.option(arbUsageObj(), { nil: undefined }),
    text: arbWord(),
    extras: fc.record({ started: fc.boolean(), progress: fc.boolean(), notify: fc.constantFrom("none", "plain", "verdict") }),
  });
  return fc.array(arbStep, { minLength: 1, maxLength: 4 }).map((steps) => {
    const lines: string[] = [];
    const types: string[] = [];
    const push = (v: unknown, t: string[]): void => {
      lines.push(J(v));
      types.push(...t);
    };
    push({ type: "system", subtype: "init", session_id: "sess-fake-0001", model: "fake-model-a", claude_code_version: "0.0.0-fake", tools: ["Bash", "Agent"] }, ["run.started"]);
    steps.forEach((s, i) => {
      const toolId = `toolu_fake_${i}`;
      const isAgent = s.tool === "Agent" || s.tool === "Task";
      const input =
        s.tool === "Bash" ? { command: "echo fake" } : s.tool === "Read" ? { file_path: "C:/fake/file.txt" } : { subagent_type: "worker", description: s.text, prompt: "fake prompt" };
      const aTypes = ["tool.use"];
      if (isAgent) aTypes.push("agent.started");
      if (s.usage) aTypes.push("usage.update");
      push(
        {
          type: "assistant",
          parent_tool_use_id: null,
          message: { id: `msg_fake_${i}`, role: "assistant", content: [{ type: "tool_use", id: toolId, name: s.tool, input }], ...(s.usage ? { usage: s.usage } : {}) },
        },
        aTypes,
      );
      const resultText = isAgent && s.asyncLaunch ? `Async agent launched ${s.text}` : `Done: ${s.text}`;
      const rTypes = ["tool.result"];
      if (isAgent && !s.asyncLaunch) rTypes.push("agent.finished");
      push({ type: "user", parent_tool_use_id: null, message: { role: "user", content: [{ type: "tool_result", tool_use_id: toolId, content: resultText }] } }, rTypes);
      if (!isAgent) return;
      if (s.extras.started) push({ type: "system", subtype: "task_started", task_id: `task_fake_${i}`, tool_use_id: toolId, subagent_type: "worker" }, []);
      if (s.extras.progress) push({ type: "system", subtype: "task_progress", tool_use_id: toolId, usage: { total_tokens: 10, tool_uses: 1, duration_ms: 5 }, last_tool_name: "Bash" }, ["agent.progress"]);
      if (s.extras.notify !== "none") {
        const verdict = s.extras.notify === "verdict";
        const summary = verdict ? `VERDICT: PASS - ${s.text}` : `Report: ${s.text}`;
        push({ type: "system", subtype: "task_notification", tool_use_id: toolId, status: "completed", summary }, verdict ? ["agent.finished", "agent.verdict"] : ["agent.finished"]);
      }
    });
    push({ type: "result", subtype: "success", is_error: false, result: "done", result_index: 0, num_turns: 1, duration_ms: 1 }, ["run.segment"]);
    return { lines, expectTypes: types };
  });
}

export function arbGarbageLine(): fc.Arbitrary<string> {
  return textOf(POOL_NO_NL, 1, 20).filter((s) => s.trim() !== "" && !s.includes("\n") && !s.includes("\r"));
}

export function arbTruncatedLine(): fc.Arbitrary<string> {
  return arbValidEventLine()
    .chain((v) => fc.integer({ min: 1, max: Math.max(1, v.line.length - 1) }).map((n) => v.line.slice(0, n)))
    .filter((s) => {
      if (s.length === 0 || s.trim() === "") return false;
      const last = s.charCodeAt(s.length - 1);
      if (last >= 0xd800 && last <= 0xdbff) return false; // do not split a surrogate pair
      try {
        JSON.parse(s);
        return false;
      } catch {
        return true;
      }
    });
}

export function arbOddRateLimitLine(): fc.Arbitrary<string> {
  const arbUtil = fc.oneof(fc.double({ min: -1000, max: -0.001, noNaN: true }), fc.constant("NaN"), fc.double({ min: 1.001, max: 1e6, noNaN: true }), fc.constant(Number.MAX_VALUE));
  const arbReset = fc.oneof(fc.constant("soon"), fc.integer({ min: -1_000_000, max: -1 }), fc.constant(Number.MAX_VALUE), fc.constant(1e300), fc.constant(0));
  const windows = fc
    .record({ u: arbUtil, r: arbReset })
    .map((w) => ({ type: "rate_limit_event", rate_limit_info: { status: "allowed", resetsAt: w.r, unifiedWindows: { five_hour: { utilization: w.u, resetsAt: w.r }, seven_day: { utilization: w.u, resetsAt: w.r } } } }));
  const missingInfo = fc.constantFrom<unknown>({ type: "rate_limit_event" }, { type: "rate_limit_event", rate_limit_info: null }, { type: "rate_limit_event", rate_limit_info: "oops" });
  const arrayWindows = fc.constantFrom<unknown>(
    { type: "rate_limit_event", rate_limit_info: { status: "allowed", unifiedWindows: [] } },
    { type: "rate_limit_event", rate_limit_info: { unifiedWindows: [{ utilization: 0.5 }] } },
  );
  return fc.oneof(windows, missingInfo, arrayWindows).map((v) => J(v));
}

export function arbChunkCuts(byteLength: number): fc.Arbitrary<number[]> {
  const max = Math.max(0, Math.floor(byteLength));
  return fc.array(fc.oneof(fc.integer({ min: 0, max }), fc.constantFrom(0, max)), { maxLength: 10 });
}

export function splitIntoChunks(bytes: Buffer, cuts: number[]): Buffer[] {
  const len = bytes.length;
  const clean = cuts.filter((c) => Number.isFinite(c)).map((c) => Math.min(len, Math.max(0, Math.round(c))));
  const points = [...new Set([0, ...clean, len])].sort((a, b) => a - b);
  const chunks: Buffer[] = [];
  for (let i = 0; i + 1 < points.length; i++) chunks.push(bytes.subarray(points[i]!, points[i + 1]!));
  return chunks;
}

/** Mirrors ClaudeRunner.onStdout/onClose (claude-runner.ts 197-216): split on "\n" (no trim), flush tail only if non-blank. */
export function reassembleLines(chunks: Buffer[]): string[] {
  const decoder = new StringDecoder("utf8");
  const lines: string[] = [];
  let buffer = "";
  for (const chunk of chunks) {
    buffer += decoder.write(chunk);
    let idx: number;
    while ((idx = buffer.indexOf("\n")) >= 0) {
      lines.push(buffer.slice(0, idx));
      buffer = buffer.slice(idx + 1);
    }
  }
  buffer += decoder.end();
  if (buffer.trim()) lines.push(buffer);
  return lines;
}
