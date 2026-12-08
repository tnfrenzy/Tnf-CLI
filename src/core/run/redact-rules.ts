/**
 * Secret-detection rules for the run redactor, derived from the gitleaks default config.
 *
 * Source:    https://github.com/gitleaks/gitleaks (config/gitleaks.toml)
 * License:   MIT
 * Copyright (c) 2019 Zachary Rice
 *
 * Patterns were translated from Go (RE2) syntax to JavaScript RegExp: a leading `(?i)` became the `i` flag, `\x60`
 * became a backtick, and the trailing delimiter group `(?:[`'"\s;]|\\[nr]|$)` became a lookahead so the match (and
 * capture group) stops before the delimiter. Every regex carries the `g` flag. Nested quantifiers are forbidden
 * (ReDoS safety), and `keywords` are lowercase substrings used as a cheap pre-filter, as in gitleaks.
 *
 * Rule ids (19): anthropic-api-key, openai-api-key, github-pat, github-fine-grained-pat, github-oauth,
 * github-app-token, github-refresh-token, aws-access-token, slack-bot-token, slack-app-token, slack-user-token,
 * gcp-api-key, private-key, jwt, stripe-access-token, npm-access-token, bearer-token, connection-string,
 * generic-secret-assignment.
 *
 * Copied from gitleaks (read from the upstream file on 2026-12-04), apart from the translation above:
 * anthropic-api-key, github-pat, github-fine-grained-pat, github-oauth, aws-access-token, slack-bot-token,
 * slack-app-token, gcp-api-key, stripe-access-token, npm-access-token.
 *
 * REWRITTEN, not verbatim copies:
 * - openai-api-key: relaxed to `{20,100}` runs around T3BlbkFJ (deliberate deviation; the fixture has 60/61 chars,
 *   upstream requires 58 or 74). The upper bound is required: an unbounded `{20,}` ran across back-to-back
 *   `sk-proj-` prefixes and backtracked quadratically (190k chars took seconds).
 * - private-key: also accepts a truncated block (no END marker, runs to end of input).
 * - jwt: upstream shape, trailing padding `={0,2}` dropped.
 * - slack-user-token: upstream `(?:-[0-9]{10,13}){3}` unrolled to avoid a quantified group.
 * - github-app-token, github-refresh-token: written after the gitleaks github-pat pattern (not fetched verbatim).
 * - bearer-token, connection-string, generic-secret-assignment: written for this project (gitleaks generic-api-key
 *   is too broad and uses constructs we forbid); they need a Bearer/URL/assignment context, never a bare string.
 */

export const GITLEAKS_SOURCE =
  "https://github.com/gitleaks/gitleaks (config/gitleaks.toml), license MIT, fetched 2026-12-04";

export interface RedactRule {
  id: string;
  kind: string;
  /** Always has the `g` flag. */
  re: RegExp;
  /** Capture group holding the value to mask; the whole match when omitted. */
  group?: number;
  /** Lowercase pre-filter substrings. */
  keywords: string[];
  tier: "fast" | "generic";
}

const END = "(?=[`'\"\\s;]|\\\\[nr]|$)";

export const REDACT_RULES: ReadonlyArray<RedactRule> = [
  {
    id: "anthropic-api-key",
    kind: "khoa-anthropic",
    re: new RegExp(`\\b(sk-ant-api03-[a-zA-Z0-9_\\-]{93}AA)${END}`, "g"),
    group: 1,
    keywords: ["sk-ant-api03"],
    tier: "fast",
  },
  {
    // Deliberate deviation from gitleaks: relaxed lengths (see header).
    id: "openai-api-key",
    kind: "khoa-openai",
    re: /sk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{20,100}T3BlbkFJ[A-Za-z0-9_-]{20,100}/g,
    keywords: ["t3blbkfj"],
    tier: "fast",
  },
  {
    id: "github-pat",
    kind: "token-github",
    re: /ghp_[0-9a-zA-Z]{36}/g,
    keywords: ["ghp_"],
    tier: "fast",
  },
  {
    id: "github-fine-grained-pat",
    kind: "token-github",
    re: /github_pat_\w{82}/g,
    keywords: ["github_pat_"],
    tier: "fast",
  },
  {
    id: "github-oauth",
    kind: "token-github",
    re: /gho_[0-9a-zA-Z]{36}/g,
    keywords: ["gho_"],
    tier: "fast",
  },
  {
    id: "github-app-token",
    kind: "token-github",
    re: /gh[su]_[0-9a-zA-Z]{36}/g,
    keywords: ["ghs_", "ghu_"],
    tier: "fast",
  },
  {
    id: "github-refresh-token",
    kind: "token-github",
    re: /ghr_[0-9a-zA-Z]{36}/g,
    keywords: ["ghr_"],
    tier: "fast",
  },
  {
    id: "aws-access-token",
    kind: "khoa-aws",
    re: /\b((?:A3T[A-Z0-9]|AKIA|ASIA|ABIA|ACCA)[A-Z2-7]{16})\b/g,
    group: 1,
    keywords: ["a3t", "akia", "asia", "abia", "acca"],
    tier: "fast",
  },
  {
    id: "slack-bot-token",
    kind: "token-slack",
    re: /xoxb-[0-9]{10,13}-[0-9]{10,13}[a-zA-Z0-9-]*/g,
    keywords: ["xoxb"],
    tier: "fast",
  },
  {
    id: "slack-app-token",
    kind: "token-slack",
    re: /xapp-\d-[A-Z0-9]+-\d+-[a-z0-9]+/gi,
    keywords: ["xapp"],
    tier: "fast",
  },
  {
    id: "slack-user-token",
    kind: "token-slack",
    re: /xox[pe]-[0-9]{10,13}-[0-9]{10,13}-[0-9]{10,13}-[A-Za-z0-9-]{28,34}/g,
    keywords: ["xoxp", "xoxe"],
    tier: "fast",
  },
  {
    id: "gcp-api-key",
    kind: "khoa-google",
    re: new RegExp(`\\b(AIza[\\w-]{35})${END}`, "g"),
    group: 1,
    keywords: ["aiza"],
    tier: "fast",
  },
  {
    id: "private-key",
    kind: "khoa-rieng",
    re: /-----BEGIN[ A-Z0-9_-]{0,100}PRIVATE KEY(?: BLOCK)?-----[\s\S-]{64,}?(?:KEY(?: BLOCK)?-----|$)/gi,
    keywords: ["-----begin"],
    tier: "fast",
  },
  {
    id: "jwt",
    kind: "jwt",
    re: new RegExp(`\\b(ey[a-zA-Z0-9]{17,}\\.ey[a-zA-Z0-9/\\\\_-]{17,}\\.[a-zA-Z0-9/\\\\_-]{10,})${END}`, "g"),
    group: 1,
    keywords: ["ey"],
    tier: "fast",
  },
  {
    id: "stripe-access-token",
    kind: "token-stripe",
    re: new RegExp(`\\b((?:sk|rk)_(?:test|live|prod)_[a-zA-Z0-9]{10,99})${END}`, "g"),
    group: 1,
    keywords: ["sk_test", "sk_live", "sk_prod", "rk_test", "rk_live", "rk_prod"],
    tier: "fast",
  },
  {
    id: "npm-access-token",
    kind: "token-npm",
    re: new RegExp(`\\b(npm_[a-z0-9]{36})${END}`, "gi"),
    group: 1,
    keywords: ["npm_"],
    tier: "fast",
  },
  {
    id: "bearer-token",
    kind: "token-bearer",
    re: /\bBearer\s+([A-Za-z0-9._~+/=-]{32,})/gi,
    group: 1,
    keywords: ["bearer"],
    tier: "generic",
  },
  {
    id: "connection-string",
    kind: "chuoi-ket-noi",
    re: /\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:/@]+:([^\s@/]{8,})@/gi,
    group: 1,
    keywords: ["://"],
    tier: "generic",
  },
  {
    id: "generic-secret-assignment",
    kind: "gan-bi-mat",
    re: /(?:api[_-]?key|secret|token|passw(?:or)?d)[\w.-]{0,20}["']?\s*[:=]\s*["']([^\s"']{16,})["']/gi,
    group: 1,
    keywords: ["api", "secret", "token", "passw"],
    tier: "generic",
  },
];
