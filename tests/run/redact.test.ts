import { describe, expect, it } from "vitest";
import { REDACTED_LABEL_RE, isLikelyHash, redactLabel, redactText, splitSafeTail } from "../../src/core/run/redact.js";
import { SAFE_SAMPLES, SECRET_SAMPLES, fakeToken } from "./redact-fixtures.js";

const GH = fakeToken("gh" + "p_", 36);
const GENERIC_LINE = `API_SECRET="${fakeToken("", 24)}"`;

const HEX = "0123456789abcdef";

describe("helpers", () => {
  it("redactLabel and REDACTED_LABEL_RE", () => {
    expect(redactLabel("jwt")).toBe("[ĐÃ CHE:jwt]");
    expect("a [ĐÃ CHE:khoa-aws] b".match(REDACTED_LABEL_RE)).toEqual(["[ĐÃ CHE:khoa-aws]"]);
  });

  it("isLikelyHash", () => {
    for (const n of [7, 40, 64]) expect(isLikelyHash(fakeToken("", n, HEX))).toBe(true);
    expect(isLikelyHash(`sha256:${fakeToken("", 64, HEX)}`)).toBe(true);
    expect(isLikelyHash(fakeToken("sk-", 40))).toBe(false);
    expect(isLikelyHash("deadbeefzz")).toBe(false);
  });

  it("splitSafeTail", () => {
    expect(splitSafeTail("xong sk-abc")).toEqual({ emit: "xong ", hold: "sk-abc" });
    expect(splitSafeTail("xong ")).toEqual({ emit: "xong ", hold: "" });
    expect(splitSafeTail("")).toEqual({ emit: "", hold: "" });
    const long = "a".repeat(1000);
    const r = splitSafeTail(long);
    expect(r.hold.length).toBe(256);
    expect(r.emit + r.hold).toBe(long);
    for (const t of ["", "x", "ab cd=", "k=v\n", long + " tail.x"]) {
      const s = splitSafeTail(t);
      expect(s.emit + s.hold).toBe(t);
    }
  });
});

describe("redactText", () => {
  it("masks every secret sample with its kind", () => {
    for (const s of SECRET_SAMPLES) {
      const r = redactText(s.context);
      expect(r.text, s.kind).toContain(redactLabel(s.kind));
      expect(r.text, s.kind).not.toContain(s.value);
      expect(r.budgetExceeded).toBe(false);
    }
  });

  it("keeps safe samples unchanged", () => {
    for (const s of SAFE_SAMPLES) {
      const r = redactText(s.text);
      expect(r.text, s.label).toBe(s.text);
      expect(r.hits, s.label).toEqual([]);
    }
  });

  it("is idempotent", () => {
    for (const s of SECRET_SAMPLES) {
      const once = redactText(s.context).text;
      const twice = redactText(once);
      expect(twice.text).toBe(once);
      expect(twice.hits).toEqual([]);
    }
  });

  it("stops generic rules when the budget is exceeded but fast rules still run", () => {
    let t = 0;
    const now = (): number => (t += 100);
    const text = `${GENERIC_LINE}\ntoken ${GH}`;
    const r = redactText(text, { now });
    expect(r.budgetExceeded).toBe(true);
    expect(r.text).toContain(redactLabel("token-github"));
    expect(r.text).not.toContain(GH);
    expect(r.text).toContain(fakeToken("", 24));
    const ok = redactText(text);
    expect(ok.budgetExceeded).toBe(false);
    expect(ok.text).toContain(redactLabel("gan-bi-mat"));
  });

  it("restarts the budget on every call", () => {
    let t = 0;
    const now = (): number => (t += 100);
    const text = `${GENERIC_LINE}`;
    expect(redactText(text, { now }).budgetExceeded).toBe(true);
    expect(redactText(text).budgetExceeded).toBe(false);
    expect(redactText(text, { now }).budgetExceeded).toBe(true);
  });

  it("masks extraValues of length >= 8 including slash variants", () => {
    const win = "D:\\work\\proj-demo";
    const text = `a ${win} b D:/work/proj-demo c short12 d`;
    const r = redactText(text, { extraValues: [win, "short12"] });
    expect(r.text).toBe(`a ${redactLabel("gia-tri-env")} b ${redactLabel("gia-tri-env")} c short12 d`);
    expect(r.hits.map((h) => h.kind)).toEqual(["gia-tri-env", "gia-tri-env"]);
  });

  it("finds a secret across a window boundary exactly once", () => {
    for (const pos of [1010, 600]) {
      const pad = "- ".repeat(pos / 2);
      const text = `${pad}${GH} ${"- ".repeat(1500)}`;
      const r = redactText(text, { maxScanChars: 1024 });
      expect(r.hits).toEqual([{ kind: "token-github", start: pos, length: GH.length }]);
      expect(r.text).not.toContain(GH);
    }
  });

  it("keeps $& and $' sequences intact", () => {
    const text = `cost $& and $' and $1 ${GH} end $&`;
    const r = redactText(text);
    expect(r.text).toBe(`cost $& and $' and $1 ${redactLabel("token-github")} end $&`);
  });
});
