import { describe, expect, it } from "vitest";
import { GITLEAKS_SOURCE, REDACT_RULES, type RedactRule } from "../../src/core/run/redact-rules";
import { fakeToken, SAFE_SAMPLES, SECRET_SAMPLES } from "./redact-fixtures";

/** Run a rule over text with lastIndex reset first; return the masked value (capture group or whole match). */
function firstMatch(rule: RedactRule, text: string): string | null {
  rule.re.lastIndex = 0;
  const m = rule.re.exec(text);
  rule.re.lastIndex = 0;
  if (!m) return null;
  return (rule.group !== undefined ? m[rule.group] : m[0]) ?? null;
}

/** True when the regex source has a group containing a quantifier that is itself quantified. */
function hasNestedQuantifier(source: string): boolean {
  const stack: boolean[] = []; // per open group: has an inner quantifier
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === "\\") {
      i++;
      continue;
    }
    if (inClass) {
      if (ch === "]") inClass = false;
      continue;
    }
    if (ch === "[") inClass = true;
    else if (ch === "(") stack.push(false);
    else if (ch === ")") {
      const inner = stack.pop() ?? false;
      const next = source[i + 1];
      const quantified = next === "*" || next === "+" || next === "{" || next === "?";
      if (inner && quantified && next !== "?") return true;
      if (stack.length > 0 && (inner || quantified)) stack[stack.length - 1] = true;
    } else if ((ch === "*" || ch === "+" || ch === "{") && stack.length > 0) {
      stack[stack.length - 1] = true;
    }
  }
  return false;
}

const DIGITS = "0123456789";
const EXTRA_CASES: Array<[string, string]> = [
  ["github-oauth", fakeToken("gh" + "o_", 36)],
  ["github-app-token", fakeToken("gh" + "s_", 36)],
  ["github-refresh-token", fakeToken("gh" + "r_", 36)],
  ["github-fine-grained-pat", fakeToken("github" + "_pat_", 82)],
  ["slack-app-token", "xa" + "pp-1-A012B3C4-" + fakeToken("", 10, DIGITS) + "-abc123def456"],
  ["slack-user-token", "xo" + "xp-" + [11, 11, 11].map((n) => fakeToken("", n, DIGITS)).join("-") + "-" + fakeToken("", 30)],
];

/** Contexts (lowercase) in which the keywords of a rule can legitimately occur: same-kind samples and its own synthetic token. */
function keywordContexts(rule: RedactRule): string[] {
  const out = SECRET_SAMPLES.filter((s) => s.kind === rule.kind).map((s) => s.context.toLowerCase());
  for (const [id, token] of EXTRA_CASES) if (id === rule.id) out.push(token.toLowerCase());
  return out;
}

describe("REDACT_RULES", () => {
  it("cites the gitleaks source", () => {
    expect(GITLEAKS_SOURCE).toContain("gitleaks");
    expect(GITLEAKS_SOURCE).toContain("MIT");
  });

  it("has unique ids", () => {
    const ids = REDACT_RULES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every regex the g flag", () => {
    for (const r of REDACT_RULES) expect(r.re.flags, r.id).toContain("g");
  });

  it("uses lowercase, non-empty keywords", () => {
    for (const r of REDACT_RULES) {
      expect(r.keywords.length, r.id).toBeGreaterThan(0);
      for (const k of r.keywords) expect(k, r.id).toBe(k.toLowerCase());
    }
  });

  it("has at least one keyword per rule that occurs in a sample context of the same kind", () => {
    for (const r of REDACT_RULES) {
      const contexts = keywordContexts(r);
      expect(contexts.length, r.id).toBeGreaterThan(0);
      const ok = r.keywords.some((k) => contexts.some((c) => c.includes(k)));
      expect(ok, `${r.id} keywords ${r.keywords.join(",")}`).toBe(true);
    }
  });

  it("assigns tier by kind", () => {
    const generic = new Set(["token-bearer", "chuoi-ket-noi", "gan-bi-mat"]);
    for (const r of REDACT_RULES) expect(r.tier, r.id).toBe(generic.has(r.kind) ? "generic" : "fast");
  });

  it("has no nested quantifiers in any regex source", () => {
    for (const r of REDACT_RULES) expect(hasNestedQuantifier(r.re.source), r.id).toBe(false);
  });

  it("detects nested quantifiers in the static checker itself", () => {
    expect(hasNestedQuantifier("(a+)+")).toBe(true);
    expect(hasNestedQuantifier("(?:a|b*){2,}")).toBe(true);
    expect(hasNestedQuantifier("(?:-[0-9]{10}){3}")).toBe(true);
    expect(hasNestedQuantifier("(?:KEY)?-----")).toBe(false);
    expect(hasNestedQuantifier("a+(?:b|c)")).toBe(false);
  });

  it("matches the sample of each kind with at least one rule of that kind", () => {
    for (const s of SECRET_SAMPLES) {
      const rules = REDACT_RULES.filter((r) => r.kind === s.kind);
      expect(rules.length, s.kind).toBeGreaterThan(0);
      const hit = rules.some((r) => {
        const v = firstMatch(r, s.context);
        return v !== null && (v === s.value || v.includes(s.value) || s.value.includes(v));
      });
      expect(hit, s.kind).toBe(true);
    }
  });

  it("only uses kinds that have a secret sample", () => {
    const kinds = new Set(SECRET_SAMPLES.map((s) => s.kind));
    for (const r of REDACT_RULES) expect(kinds.has(r.kind), r.id).toBe(true);
  });

  it("matches synthetic tokens for the extra github and slack rules", () => {
    for (const [id, token] of EXTRA_CASES) {
      const rule = REDACT_RULES.find((r) => r.id === id);
      expect(rule, id).toBeDefined();
      expect(firstMatch(rule as RedactRule, `x ${token} y`), id).toBe(token);
    }
  });

  it("matches no rule against any safe sample", () => {
    for (const s of SAFE_SAMPLES) {
      for (const r of REDACT_RULES) expect(firstMatch(r, s.text), `${r.id} on ${s.label}`).toBeNull();
    }
  });

  it("finishes every rule quickly on a 10000-character run of token characters", () => {
    const long = fakeToken("", 10000);
    for (const r of REDACT_RULES) {
      const t0 = Date.now();
      r.re.lastIndex = 0;
      r.re.exec(long);
      r.re.lastIndex = 0;
      expect(Date.now() - t0, r.id).toBeLessThan(500);
    }
  });

  it("finishes every rule quickly on long adversarial repeated prefixes", () => {
    const inputs = [
      ("-----BEGIN " + "PRIVATE KEY-----").repeat(300),
      "Bearer ".repeat(1500),
      "ey" + "a".repeat(9000),
      "http://a:".repeat(1000),
      "api_key=".repeat(1500),
    ];
    for (const text of inputs) {
      for (const r of REDACT_RULES) {
        const t0 = Date.now();
        r.re.lastIndex = 0;
        r.re.exec(text);
        r.re.lastIndex = 0;
        expect(Date.now() - t0, r.id).toBeLessThan(1000);
      }
    }
  });
});
