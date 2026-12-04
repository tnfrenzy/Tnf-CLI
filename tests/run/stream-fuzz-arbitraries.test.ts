import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { StreamParser } from "../../src/core/run/stream-parser.js";
import {
  FUZZ_RUNS,
  FUZZ_SEED,
  arbChunkCuts,
  arbEventScript,
  arbGarbageLine,
  arbOddRateLimitLine,
  arbTruncatedLine,
  arbValidEventLine,
  reassembleLines,
  splitIntoChunks,
} from "./stream-fuzz-arbitraries.js";

const params = { seed: FUZZ_SEED, numRuns: FUZZ_RUNS };

describe("stream fuzz arbitraries", () => {
  it("FUZZ_SEED defaults to 20261203 when env is unset", () => {
    if (process.env["FUZZ_SEED"] === undefined) expect(FUZZ_SEED).toBe(20261203);
    else expect(Number.isInteger(FUZZ_SEED)).toBe(true);
  });

  it("arbValidEventLine lines are JSON objects and parser emits expected types", () => {
    fc.assert(
      fc.property(arbValidEventLine(), (c) => {
        const v: unknown = JSON.parse(c.line);
        expect(typeof v).toBe("object");
        expect(v).not.toBeNull();
        expect(Array.isArray(v)).toBe(false);
        const events = new StreamParser("run-fake").feedLine(c.line);
        expect(events.map((e) => e.type)).toEqual(c.expectTypes);
      }),
      params,
    );
  });

  it("arbEventScript expectTypes match the parser", () => {
    fc.assert(
      fc.property(arbEventScript(), (s) => {
        const p = new StreamParser("run-fake");
        const types = s.lines.flatMap((l) => p.feedLine(l).map((e) => e.type));
        expect(types).toEqual(s.expectTypes);
      }),
      params,
    );
  });

  it("arbTruncatedLine is not valid JSON", () => {
    fc.assert(
      fc.property(arbTruncatedLine(), (s) => {
        expect(() => JSON.parse(s)).toThrow();
      }),
      params,
    );
  });

  it("parser never throws on garbage, truncated or odd rate-limit lines", () => {
    for (const arb of [arbGarbageLine(), arbTruncatedLine(), arbOddRateLimitLine()]) {
      fc.assert(
        fc.property(arb, (s) => {
          const out = new StreamParser("run-fake").feedLine(s);
          expect(Array.isArray(out)).toBe(true);
        }),
        params,
      );
    }
  });

  it("reassembleLines(splitIntoChunks(...)) equals split('\\n') for any cuts, incl. mid-character", () => {
    const text = fc.array(fc.constantFrom("a", "é", "Việt", "😀", "👨‍👩‍👧", "\t", "\n", "\n", "{}"), { maxLength: 30 }).map((a) => a.join(""));
    fc.assert(
      fc.property(
        text.chain((s) => arbChunkCuts(Buffer.byteLength(s)).map((cuts) => ({ s, cuts }))),
        ({ s, cuts }) => {
          const expected = s.split("\n");
          const last = expected[expected.length - 1];
          if (last !== undefined && last.trim() === "") expected.pop();
          expect(reassembleLines(splitIntoChunks(Buffer.from(s), cuts))).toEqual(expected);
        },
      ),
      params,
    );
  });

  it("cuts inside a multi-byte character still reassemble", () => {
    const s = "x😀y\nViệt\n";
    const b = Buffer.from(s);
    const cuts = [2, 3, 4, 8, 9];
    expect(reassembleLines(splitIntoChunks(b, cuts))).toEqual(["x😀y", "Việt"]);
  });

  it("every single cut and every pair of cuts reassembles 'Tiếng Việt 😀\\tx\\ny'", () => {
    const s = "Tiếng Việt 😀\tx\ny";
    const b = Buffer.from(s);
    const expected = ["Tiếng Việt 😀\tx", "y"];
    for (let i = 0; i <= b.length; i++) {
      expect(reassembleLines(splitIntoChunks(b, [i]))).toEqual(expected);
      for (let j = i; j <= b.length; j++) {
        expect(reassembleLines(splitIntoChunks(b, [i, j]))).toEqual(expected);
      }
    }
  });

  it("splitIntoChunks tolerates negative, out-of-range, duplicate, unsorted and non-integer cuts", () => {
    const s = "Tiếng 😀\nViệt\n";
    const b = Buffer.from(s);
    const cases: number[][] = [
      [-5, -1],
      [b.length + 10, 9999],
      [3, 3, 3],
      [9, 2, 5, 2],
      [Number.NaN],
      [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
      [2.5, 3.7, 0.2],
      [-1, 4, Number.NaN, 4, 1e9, 6.5, Number.POSITIVE_INFINITY],
    ];
    for (const cuts of cases) {
      const chunks = splitIntoChunks(b, cuts);
      expect(Buffer.concat(chunks).equals(b)).toBe(true);
      expect(reassembleLines(chunks)).toEqual(["Tiếng 😀", "Việt"]);
    }
  });
});
