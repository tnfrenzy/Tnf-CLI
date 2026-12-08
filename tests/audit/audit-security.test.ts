// audit-ignore-file: this test builds fake secrets and risky snippets on purpose to test the scanner.
import { describe, expect, it } from "vitest";
import { findSecrets, gitignoreFindings, looksLikePlaceholder, riskyCodeFindings, secretFindings, securityFindings, sensitiveFileFindings } from "../../src/core/audit/audit-security.js";

const n = () => ({ value: 0 });
const T = (o: Record<string, string>) => new Map(Object.entries(o));
// Built at run time so this test file itself never contains a complete secret-looking literal.
const PK = ["-----BEGIN RSA ", "PRIVATE KEY-----"].join("");
const FAKE_KEY = "sk-ant-" + "a1b2c3d4e5f6g7h8i9j0".repeat(2);
const FAKE_GH = "ghp_" + "Q".repeat(36);

describe("findSecrets", () => {
  it("finds real-looking keys and never returns the value", () => {
    const hits = findSecrets(`const a = 1;\nconst k = "${FAKE_KEY}";\nconst g = "${FAKE_GH}";\n${PK}\n${"Q".repeat(64)}\n`);
    expect(hits.map((h) => h.line)).toEqual([2, 3, 4]);
    expect(JSON.stringify(hits)).not.toContain(FAKE_KEY);
    expect(JSON.stringify(hits)).not.toContain(FAKE_GH);
  });
  it("flags long literal assignments to secret-like names but not placeholders or env reads", () => {
    expect(findSecrets('password = "Zx9f3kQp7LmN2vB8wR"').length).toBe(1);
    expect(findSecrets('apiKey: "your_api_key_here_please"').length).toBe(0);
    expect(findSecrets("const token = process.env.API_TOKEN;").length).toBe(0);
    expect(findSecrets('const secret = "${SECRET_VALUE_FROM_ENV}"').length).toBe(0);
    expect(looksLikePlaceholder("changeme-changeme")).toBe(true);
    expect(looksLikePlaceholder("Zx9f3kQp7LmN2vB8wR")).toBe(false);
  });
  it("respects the audit-ignore line marker", () => {
    expect(findSecrets(`const k = "${FAKE_GH}"; // audit-ignore`).length).toBe(0);
  });
});

describe("secretFindings", () => {
  it("real code is confidence medium, test/fixture files confidence low; all high tier, no value in the report", () => {
    const f = secretFindings(T({ "src/a.ts": `const k = "${FAKE_KEY}";`, "tests/b.test.ts": `const k = "${FAKE_GH}";`, "package-lock.json": `"integrity": "${FAKE_GH}"` }), n());
    expect(f).toHaveLength(2);
    expect(f.every((x) => x.tier === "high" && x.mode === "security" && x.category === "secret")).toBe(true);
    expect(f.map((x) => x.confidence).sort()).toEqual(["low", "medium"]);
    expect(JSON.stringify(f)).not.toContain(FAKE_KEY);
    expect(JSON.stringify(f)).not.toContain(FAKE_GH);
    expect(f[0]!.evidence[0]).toMatch(/^src\/a\.ts:1 · /);
  });
  it("skips a file that carries the audit-ignore-file marker", () => {
    expect(secretFindings(T({ "src/scanner.ts": `// audit-ignore-file\nconst k = "${FAKE_KEY}";` }), n())).toEqual([]);
  });
});

describe("sensitiveFileFindings", () => {
  const files = [".env", ".env.local", ".env.example", "keys/server.pem", "id_ed25519", "creds/service-account.json", ".npmrc", "src/a.ts"].map((rel) => ({ rel, size: 1 }));
  it("flags env, keys and credentials but not examples, and .npmrc only with a token", () => {
    const f = sensitiveFileFindings(files, T({ ".npmrc": "registry=https://registry.npmjs.org/\n" }), n());
    expect(f).toHaveLength(1);
    expect(f[0]!.files.sort()).toEqual([".env", ".env.local", "creds/service-account.json", "id_ed25519", "keys/server.pem"]);
    expect(f[0]!.tier).toBe("medium");
    const withToken = sensitiveFileFindings(files, T({ ".npmrc": "//registry.npmjs.org/:_authToken=abc\n" }), n());
    expect(withToken[0]!.files).toContain(".npmrc");
  });
});

describe("riskyCodeFindings", () => {
  it("finds the risky patterns with file:line evidence, skipping tests, comments and ignore markers", () => {
    const code = [
      'import { execSync } from "node:child_process";',
      "const a = eval(userInput);",
      "// eval(this is only a comment)",
      "spawn(cmd, args, { shell: true });",
      "el.innerHTML = html;",
      "const x = eval(y); // audit-ignore",
      "https.request({ rejectUnauthorized: false });",
      'res.setHeader("Access-Control-Allow-Origin", "*");',
      "execSync(`git log ${branch}`);",
    ].join("\n");
    const f = riskyCodeFindings(T({ "src/a.ts": code, "tests/a.test.ts": "eval(x)", "src/safe.ts": "const ok = 1;" }), n());
    const titles = f.map((x) => x.title).join(" | ");
    expect(titles).toContain("eval");
    expect(titles).toContain("shell: true");
    expect(titles).toContain("innerHTML");
    expect(titles).toContain("TLS");
    expect(titles).toContain("CORS");
    expect(titles).toContain("exec");
    const ev = f.find((x) => x.title.includes("eval"))!;
    expect(ev.evidence).toEqual(["src/a.ts:2"]);
    expect(f.every((x) => x.tier === "medium" && x.mode === "security")).toBe(true);
    expect(f.flatMap((x) => x.files)).not.toContain("tests/a.test.ts");
  });
  it("finds Python and PowerShell patterns", () => {
    const f = riskyCodeFindings(T({ "app/x.py": "subprocess.run(cmd, shell=True)\nyaml.load(data)\nyaml.load(data, Loader=yaml.SafeLoader)", "s/a.ps1": "iex $cmd" }), n());
    const titles = f.map((x) => x.title).join(" | ");
    expect(titles).toContain("shell=True");
    expect(titles).toContain("yaml.load");
    expect(titles).toContain("Invoke-Expression");
    expect(f.find((x) => x.title.includes("yaml.load"))!.evidence).toEqual(["app/x.py:2"]);
  });
});

describe("gitignoreFindings", () => {
  const files = [{ rel: "package.json", size: 1 }];
  it("reports missing entries as low risk and nothing when all are present", () => {
    const missing = gitignoreFindings(files, T({ ".gitignore": "dist/\n" }), n());
    expect(missing[0]!.tier).toBe("low");
    expect(missing[0]!.evidence.join(" ")).toContain(".env");
    expect(gitignoreFindings(files, T({ ".gitignore": ".env\nnode_modules/\n*.pem\n*.key\n*.log\n" }), n())).toEqual([]);
  });
  it("a repo without .gitignore is reported", () => {
    expect(gitignoreFindings(files, T({}), n())[0]!.title).toContain("chưa có .gitignore");
  });
});

describe("securityFindings", () => {
  it("ids are unique across the scanners", () => {
    const f = securityFindings([{ rel: ".env", size: 1 }], T({ "src/a.ts": `eval(x);\nconst k = "${FAKE_GH}";`, ".gitignore": "x\n" }), n());
    expect(new Set(f.map((x) => x.id)).size).toBe(f.length);
    expect(f.length).toBeGreaterThanOrEqual(4);
  });
});

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scanRepo } from "../../src/core/audit/audit-scan.js";
import { planCommands, defaultTasks } from "../../src/core/audit/audit-plan.js";
import { renderReport } from "../../src/core/audit/audit-report.js";
import { checkBodySafety } from "../../src/core/queue/queue-plan.js";

describe("security mode end to end", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-sec-"));
  const w = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text, "utf8");
  };
  w("package.json", JSON.stringify({ scripts: { test: "vitest" } }));
  w("src/a.ts", `const k = "${FAKE_KEY}";\nel.innerHTML = x;\n`);
  w(".env", "SECRET=1\n");
  w(".gitignore", "dist/\n");
  const files = ["package.json", "src/a.ts", ".env", ".gitignore"];
  const report = scanRepo(root, { project: "t", modes: ["security"], files });
  const plan = planCommands(report, { reportMarkdown: renderReport(report) });
  const tier = (key: string) => plan.commands.find((c) => c.id.endsWith(`-${key}`))?.tier;

  it("finds each kind and every finding belongs to the security mode", () => {
    expect(report.findings.map((f) => f.category).sort()).toEqual(["gitignore-gap", "risky-code", "secret", "sensitive-file"]);
    expect(report.findings.every((f) => f.mode === "security")).toBe(true);
  });
  it("tiers: gitignore low, sensitive files and risky code medium, secrets high, overall review medium", () => {
    expect(tier("gitignore")).toBe("low");
    expect(tier("sensitive-files")).toBe("medium");
    expect(tier("risky-code")).toBe("medium");
    expect(tier("secrets")).toBe("high");
    expect(tier("security-review")).toBe("medium");
    expect(defaultTasks(["security"])).toEqual(["security-review", "report"]);
  });
  it("no command body or report contains the secret value, and all bodies pass the queue safety check", () => {
    for (const c of plan.commands) {
      expect(c.body, c.id).not.toContain(FAKE_KEY);
      expect(checkBodySafety(c.body).errors, c.id).toEqual([]);
    }
    expect(renderReport(report)).not.toContain(FAKE_KEY);
    expect(plan.commands.find((c) => c.id.endsWith("-secrets"))!.body).toContain("KHÔNG in");
  });
});

describe("false positives found by scanning this very repo", () => {
  it("exec() on a database handle is not a shell command; prose containing eval is not a call", () => {
    const f = riskyCodeFindings(T({ "src/db.ts": "this.db.exec(`CREATE INDEX ${name}`);", "src/msg.ts": "errors.push(`Cần từ 1 đến ${max} ca eval (hiện ${n}).`);" }), n());
    expect(f).toEqual([]);
  });
  it("a real call is still found (assignment, return, await)", () => {
    const f = riskyCodeFindings(T({ "src/x.ts": "const a = eval(s);\nreturn eval(s);\nfoo(eval (s));" }), n());
    expect(f[0]!.evidence).toEqual(["src/x.ts:1", "src/x.ts:2", "src/x.ts:3"]);
  });
  it(".gitignore is read like other text files so it is not reported as missing", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-sec2-"));
    fs.writeFileSync(path.join(d, ".gitignore"), ".env\nnode_modules/\n*.pem\n*.key\n*.log\n");
    fs.writeFileSync(path.join(d, "package.json"), "{}");
    const r = scanRepo(d, { project: "t", modes: ["security"], files: [".gitignore", "package.json"] });
    expect(r.findings).toEqual([]);
    fs.rmSync(d, { recursive: true, force: true });
  });
});

describe("the scanner's own source is not reported", () => {
  it("audit-security.ts (which lists the patterns) is skipped by its marker", () => {
    const own = fs.readFileSync("src/core/audit/audit-security.ts", "utf8");
    expect(riskyCodeFindings(new Map([["src/core/audit/audit-security.ts", own]]), { value: 0 })).toEqual([]);
    expect(secretFindings(new Map([["src/core/audit/audit-security.ts", own]]), { value: 0 })).toEqual([]);
  });
  it("this test file is skipped too (it builds fake secrets on purpose)", () => {
    const self = fs.readFileSync("tests/audit/audit-security.test.ts", "utf8");
    expect(secretFindings(new Map([["tests/audit/audit-security.test.ts", self]]), { value: 0 })).toEqual([]);
  });
});

describe("heuristics tuned after the first real audit", () => {
  it("innerHTML set to a fixed string is not reported, dynamic content still is", () => {
    const f = riskyCodeFindings(T({ "src/a.js": 'el.innerHTML = "";\nel.innerHTML = "<b>fixed</b>";\nel.innerHTML = `<i>${name}</i>`;\nel.innerHTML = html;' }), n());
    expect(f[0]!.evidence).toEqual(["src/a.js:3", "src/a.js:4"]);
  });
  it("a bare private-key marker is not a secret, one with a base64 body is", () => {
    const body = "A".repeat(64);
    expect(findSecrets("const re = /" + PK + "/;\nnext line").length).toBe(0);
    expect(findSecrets(`${PK}\n${body}\n`).length).toBe(1);
  });
  it("in tests a plain password assignment is ignored, but a real key format is still reported", () => {
    const f = secretFindings(T({ "tests/a.test.ts": `password = "Zx9f3kQp7LmN2vB8wR"\nconst k = "${FAKE_GH}";` }), n());
    expect(f).toHaveLength(1);
    expect(f[0]!.evidence).toEqual(["tests/a.test.ts:2 · token GitHub"]);
  });
});
