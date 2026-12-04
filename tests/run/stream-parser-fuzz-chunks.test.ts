import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { StreamParser } from "../../src/core/run/stream-parser.js";
import { FUZZ_RUNS, FUZZ_SEED, arbChunkCuts, arbEventScript, reassembleLines, splitIntoChunks } from "./stream-fuzz-arbitraries.js";

const params = { seed: FUZZ_SEED, numRuns: FUZZ_RUNS };

function parseLines(lines: string[]) {
  const p = new StreamParser("run-fuzz");
  return lines.flatMap((l) => p.feedLine(l));
}

const arbScriptWithCuts = arbEventScript().chain((s) => {
  const bytes = Buffer.from(s.lines.join("\n"), "utf8");
  return arbChunkCuts(bytes.length).map((cuts) => ({ s, bytes, cuts }));
});

describe("StreamParser with arbitrary utf-8 chunk cuts", () => {
  it("gives the same events regardless of chunk cuts and never yields U+FFFD", () => {
    fc.assert(
      fc.property(arbScriptWithCuts, ({ s, bytes, cuts }) => {
        const lines = reassembleLines(splitIntoChunks(bytes, cuts));
        const chunked = parseLines(lines);
        const whole = parseLines(s.lines);
        expect(chunked).toEqual(whole);
        expect(JSON.stringify(chunked)).not.toContain("�");
      }),
      params,
    );
  });

  it("processes a final line without trailing newline", () => {
    fc.assert(
      fc.property(arbEventScript(), (s) => {
        const withNl = reassembleLines([Buffer.from(s.lines.join("\n") + "\n", "utf8")]);
        const withoutNl = reassembleLines([Buffer.from(s.lines.join("\n"), "utf8")]);
        expect(withoutNl).toEqual(s.lines);
        const events = parseLines(withoutNl);
        expect(events.length).toBeGreaterThan(0);
        expect(events).toEqual(parseLines(withNl));
      }),
      params,
    );
  });

  it("a trailing whitespace-only line produces no extra event", () => {
    fc.assert(
      fc.property(arbEventScript(), (s) => {
        const base = parseLines(s.lines);
        const lines = reassembleLines([Buffer.from(s.lines.join("\n") + "\n   ", "utf8")]);
        expect(lines).toEqual(s.lines);
        expect(parseLines(lines).length).toBe(base.length);
        expect(parseLines([...s.lines, "   "]).length).toBe(base.length);
      }),
      params,
    );
  });

  it("CRLF line endings give the same events as LF", () => {
    fc.assert(
      fc.property(arbEventScript(), (s) => {
        const crlf = reassembleLines([Buffer.from(s.lines.join("\r\n"), "utf8")]);
        expect(parseLines(crlf)).toEqual(parseLines(s.lines));
      }),
      params,
    );
  });

  it("control case: per-chunk Buffer.toString corrupts a split emoji, StringDecoder does not", () => {
    const prefix = JSON.stringify({ type: "system", subtype: "notification", key: "k", text: "Tiếng Việt " }).slice(0, -2) + " ";
    const line = `${prefix}😀 xong"}`;
    expect(() => JSON.parse(line)).not.toThrow();
    const bytes = Buffer.from(line, "utf8");
    const cut = Buffer.byteLength(prefix) + 1;
    const chunks = splitIntoChunks(bytes, [cut]);
    expect(chunks.length).toBe(2);
    const naive = chunks.map((c) => c.toString("utf8")).join("");
    expect(naive).toContain("�");
    const lines = reassembleLines(chunks);
    expect(lines).toEqual([line]);
    expect(lines.join("")).not.toContain("�");
  });
});
