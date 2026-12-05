import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { StreamParser } from "../../src/core/run/stream-parser.js";
import { SAFE_SAMPLES, SECRET_SAMPLES, buildStreamFixture, fakeToken } from "./redact-fixtures.js";

const KINDS = [
  "khoa-anthropic", "khoa-openai", "token-github", "khoa-aws", "token-slack", "khoa-google", "khoa-rieng",
  "jwt", "token-bearer", "chuoi-ket-noi", "token-stripe", "token-npm", "gan-bi-mat",
];

describe("redact fixtures", () => {
  it("fakeToken is deterministic and has the requested length", () => {
    expect(fakeToken("ab-", 20)).toBe(fakeToken("ab-", 20));
    expect(fakeToken("ab-", 20)).toHaveLength(23);
    expect(fakeToken("", 8, "01")).toMatch(/^[01]{8}$/);
  });

  it("covers every kind with a sample whose context contains the value", () => {
    for (const k of KINDS) expect(SECRET_SAMPLES.some((s) => s.kind === k), k).toBe(true);
    for (const s of SECRET_SAMPLES) expect(s.context).toContain(s.value);
  });

  it("safe samples cover the required shapes", () => {
    const labels = SAFE_SAMPLES.map((s) => s.label);
    for (const l of ["git-sha-7", "git-sha-40", "sha256-64", "uuid", "integrity-sha512", "base64-image", "tieng-viet", "duong-dan-windows", "duong-dan-posix"]) {
      expect(labels).toContain(l);
    }
  });

  it("is deterministic across calls", () => {
    expect(SECRET_SAMPLES).toEqual(SECRET_SAMPLES.map((s) => ({ ...s })));
    expect(buildStreamFixture()).toEqual(buildStreamFixture());
  });

  it("stream fixture lines are valid JSON the StreamParser reads, secrets present before redaction", () => {
    const { lines, secrets } = buildStreamFixture();
    const parser = new StreamParser("r1");
    const events = lines.flatMap((l) => {
      expect(() => JSON.parse(l)).not.toThrow();
      return parser.feedLine(l);
    });
    const types = events.map((e) => e.type);
    expect(types).toContain("run.started");
    expect(types).toContain("tool.use");
    expect(types).toContain("tool.result");
    expect(types).toContain("text.delta");
    expect(types).toContain("run.segment");
    expect(types).not.toContain("unknown");
    const all = lines.join("\n");
    expect(secrets).toHaveLength(4);
    // the split token never appears whole in any single delta line
    const deltas = lines.filter((l) => l.includes("text_delta"));
    expect(deltas).toHaveLength(2);
    for (const s of secrets) for (const d of deltas) expect(d).not.toContain(s);
    expect(secrets.filter((s) => all.includes(s))).toHaveLength(3);
  });

  it("source file contains no fake token written in one piece", () => {
    const src = readFileSync(new URL("./redact-fixtures.ts", import.meta.url), "utf8");
    for (const s of SECRET_SAMPLES) expect(src).not.toContain(s.value);
    for (const s of buildStreamFixture().secrets) expect(src).not.toContain(s);
  });
});
