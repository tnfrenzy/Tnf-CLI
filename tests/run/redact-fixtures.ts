/**
 * Test-only fixtures for the secret redactor. No secret-looking literal lives in this file: every fake token is
 * assembled at run time from a split prefix plus deterministic generated characters (no randomness).
 */

const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const UPPER_DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const HEX = "0123456789abcdef";
const B64 = ALNUM + "+/";

/** Deterministic fake token: `prefix` followed by `length` characters drawn from `alphabet` by a fixed formula. */
export function fakeToken(prefix: string, length: number, alphabet: string = ALNUM): string {
  let seed = 0;
  for (const ch of prefix) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[(seed + i * 7 + ((i * i) % 11)) % alphabet.length];
  return prefix + out;
}

const cat = (...parts: string[]): string => parts.join("");

const anthropic = cat(fakeToken(cat("sk-", "ant-", "api03-"), 93, ALNUM + "_-"), "AA");
const openai = cat("sk-", "proj-", fakeToken("", 60), "T3Blbk", "FJ", fakeToken("o", 60));
const github = fakeToken(cat("gh", "p_"), 36);
const aws = fakeToken(cat("AK", "IA"), 16, UPPER_DIGITS);
const slack = cat("xo", "xb-", fakeToken("", 12, "0123456789"), "-", fakeToken("", 12, "0123456789"), "-", fakeToken("", 24));
const google = fakeToken(cat("AI", "za"), 35, ALNUM + "_-");
const privateKey = cat("-----BEGIN ", "PRIVATE KEY-----\n", fakeToken("", 64, B64), "\n", fakeToken("k", 64, B64), "\n-----END ", "PRIVATE KEY-----");
const jwt = cat(fakeToken("ey", 30), "J.", fakeToken("ey", 40), "J.", fakeToken("", 43));
const bearer = fakeToken("", 40);
const dbPassword = fakeToken("", 16);
const connString = cat("post", "gres://app_user:", dbPassword, "@db.example.com:5432/app");
const stripe = fakeToken(cat("sk_", "live_"), 24);
const npm = fakeToken(cat("np", "m_"), 36);
const genericSecret = fakeToken("", 24);

export const SECRET_SAMPLES: ReadonlyArray<{ kind: string; value: string; context: string }> = [
  { kind: "khoa-anthropic", value: anthropic, context: `$ echo $ANTHROPIC_API_KEY\n${anthropic}\n` },
  { kind: "khoa-openai", value: openai, context: `OPENAI_API_KEY=${openai}` },
  { kind: "token-github", value: github, context: `Báo cáo: đã dùng token ${github} để đẩy nhánh.` },
  { kind: "khoa-aws", value: aws, context: `aws_access_key_id = ${aws}` },
  { kind: "token-slack", value: slack, context: `SLACK_BOT_TOKEN=${slack}` },
  { kind: "khoa-google", value: google, context: `$ curl "https://maps.example.com/api?key=${google}"` },
  { kind: "khoa-rieng", value: privateKey, context: `$ cat id_key\n${privateKey}\n` },
  { kind: "jwt", value: jwt, context: `Phiên đăng nhập: ${jwt} hết hạn sau 1 giờ.` },
  { kind: "token-bearer", value: bearer, context: `$ curl -H "Authorization: Bearer ${bearer}" https://api.example.com/v1/me` },
  { kind: "chuoi-ket-noi", value: dbPassword, context: `DATABASE_URL=${connString}` },
  { kind: "token-stripe", value: stripe, context: `STRIPE_KEY=${stripe}` },
  { kind: "token-npm", value: npm, context: `//registry.npmjs.org/:_authToken=${npm}` },
  { kind: "gan-bi-mat", value: genericSecret, context: `API_SECRET="${genericSecret}"` },
];

const GIT_SHA40 = fakeToken("", 40, HEX);

export const SAFE_SAMPLES: ReadonlyArray<{ label: string; text: string }> = [
  { label: "git-sha-7", text: `commit ${GIT_SHA40.slice(0, 7)} docs(release): cập nhật` },
  { label: "git-sha-40", text: `HEAD is now at ${GIT_SHA40}` },
  { label: "sha256-64", text: `sha256: ${fakeToken("", 64, HEX)}` },
  { label: "uuid", text: "run 3f2b8c1e-9a4d-4e7b-8c55-1d2e3f4a5b6c đã xong" },
  { label: "integrity-sha512", text: `"integrity": "${cat("sha", "512-")}${fakeToken("", 86, B64)}=="` },
  { label: "base64-image", text: `<img src="data:image/png;base64,${fakeToken("iVBOR", 195, B64)}==">` },
  { label: "tieng-viet", text: "Tất cả kiểm thử đã qua, không có lỗi nào còn lại trong nhánh này." },
  { label: "duong-dan-windows", text: "C:\\Users\\tnfre\\AppData\\Local\\TNF\\Controller\\workspace\\worktrees\\controller\\run-1\\src\\core\\run\\redact.ts" },
  { label: "duong-dan-posix", text: "/home/runner/work/controller/controller/src/core/run/stream-parser.ts" },
];

/** stream-json lines the StreamParser understands, plus every secret value that must vanish from the output. */
export function buildStreamFixture(): { lines: string[]; secrets: string[]; extra: string } {
  const extra = `proj-${fakeToken("", 24)}`;
  const bashSecret = anthropic;
  const envSecret = openai;
  const splitSecret = github;
  const finalSecret = stripe;
  const cut = 14;
  const lines = [
    { type: "system", subtype: "init", session_id: "sess-fixture", model: "claude-sonnet-5-5", claude_code_version: "2.1.301", tools: ["Bash", "Read"] },
    { type: "assistant", message: { id: "m1", content: [{ type: "tool_use", id: "tu-bash", name: "Bash", input: { command: "printenv ANTHROPIC_API_KEY" } }] } },
    { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "tu-bash", content: `${bashSecret}\n` }] } },
    { type: "assistant", message: { id: "m2", content: [{ type: "tool_use", id: "tu-read", name: "Read", input: { file_path: ".env" } }] } },
    { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "tu-read", content: `OPENAI_API_KEY=${envSecret}\nMODE=dev\n` }] } },
    { type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: `Token là ${splitSecret.slice(0, cut)}` } } },
    { type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: `${splitSecret.slice(cut)} và xong.` } } },
    { type: "result", subtype: "success", result: `Xong. Khóa thanh toán: ${finalSecret}`, num_turns: 3, duration_ms: 1200, result_index: 0 },
  ].map((o) => JSON.stringify(o));
  return { lines, secrets: [bashSecret, envSecret, splitSecret, finalSecret], extra };
}
