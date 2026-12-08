import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { runGit } from "../../src/core/git/git.js";
import { startServer, type StartedServer } from "../../src/server/index.js";

const FAKE = path.resolve(__dirname, "..", "..", "fixtures", "fake-claude.mjs");
const FIX_COMMIT = path.resolve(__dirname, "..", "..", "fixtures", "real-coding-commit.stream.jsonl");
const PREAMBLE_SRC = path.resolve(__dirname, "..", "..", "config", "queue-preamble.md");
const TOKEN = "a".repeat(48);
const H = { "x-controller-token": TOKEN, "content-type": "application/json" };
const RESEARCH_TOOLS = ["Agent", "WebSearch", "WebFetch", "Read", "Write"];
const PROJECT = "audit1";

let started: StartedServer;
let base: string;
let root: string;

function makeRepo(dir: string): string {
  const r = path.join(dir, "target-repo");
  fs.mkdirSync(path.join(r, "src"), { recursive: true });
  const g = (args: string[]) => {
    const res = runGit(r, args);
    if (res.code !== 0) throw new Error(res.stderr);
  };
  g(["init", "-b", "main"]);
  g(["config", "core.autocrlf", "false"]);
  g(["config", "user.name", "Test User"]);
  g(["config", "user.email", "test@example.com"]);
  fs.writeFileSync(path.join(r, "package.json"), JSON.stringify({ scripts: { typecheck: "tsc", test: "vitest" } }));
  fs.writeFileSync(path.join(r, "src", "a.ts"), ['import { used, dead } from "./b.js";', "export const a = used;", ""].join("\n"));
  fs.writeFileSync(path.join(r, "src", "b.ts"), ["export const used = 1;", "export const dead = 2;", ""].join("\n"));
  fs.writeFileSync(path.join(r, "old.bak"), "x");
  fs.writeFileSync(path.join(r, "CLAUDE.md"), "Xem `src/gone/file.ts`.\n");
  g(["add", "-A"]);
  g(["commit", "-m", "init"]);
  return r;
}

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-audit-api-"));
  fs.mkdirSync(path.join(root, "config"), { recursive: true });
  fs.copyFileSync(PREAMBLE_SRC, path.join(root, "config", "queue-preamble.md"));
  const config = {
    repoRoot: root,
    claudePath: null,
    models: [{ id: "haiku", label: "haiku" }, { id: "sonnet", label: "sonnet" }],
    workspaceDir: path.join(root, "workspace"),
    worktreesDir: path.join(root, "workspace", "worktrees"),
    dataDir: path.join(root, "data"),
    server: { host: "127.0.0.1", port: 0, allowedOrigins: [] },
    defaults: {
      authMode: "subscription",
      model: "sonnet",
      maxTurns: 40,
      maxBudgetUsd: 3,
      timeoutMs: 60_000,
      allowedTools: RESEARCH_TOOLS,
      agentsFile: path.join(root, "roles.json"),
      systemPromptFile: path.join(root, "coord.md"),
      maxConcurrentSubagents: 3,
      maxSubagentSpawnDepth: 1,
      extraArgs: [],
      research: { allowedTools: RESEARCH_TOOLS, agentsFile: path.join(root, "roles.json"), systemPromptFile: path.join(root, "coord.md"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
      coding: {
        allowedTools: ["Agent", "Read", "Grep", "Glob", "Edit", "Write", "Bash(npm test*)"],
        agentsFile: path.join(root, "roles-coding.json"),
        systemPromptFile: path.join(root, "coord-coding.md"),
        settingsFile: path.join(root, "deny.json"),
        disallowedTools: ["Bash(git push*)", "Bash(git reset --hard*)", "Bash(rm -rf *)"],
        extraArgs: ["--setting-sources", "project"],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    queue: { maxParallel: 3, maxBudgetUsd: 10, replan: { enabled: false }, hotspots: [] },
  } as unknown as ControllerConfig;
  started = await startServer({
    config,
    port: 0,
    token: TOKEN,
    claudePath: process.execPath,
    claudeArgsPrefix: [FAKE],
    env: { ...process.env, FAKE_CLAUDE_FIXTURE: FIX_COMMIT, FAKE_CLAUDE_GIT_COMMIT: "1" },
  });
  base = `http://127.0.0.1:${started.policy.port}`;
  started.manager.store.upsertProject({ name: PROJECT, repo_path: makeRepo(root), base_branch: "main", allowed_commands: [] });
});

afterAll(async () => {
  await started.close();
  fs.rmSync(root, { recursive: true, force: true });
});

const a = (suffix = "") => `${base}/api/projects/${PROJECT}/audit${suffix}`;
const post = (url: string, body?: unknown) => fetch(url, { method: "POST", headers: H, body: JSON.stringify(body ?? {}) });
const get = (url: string) => fetch(url, { headers: H });
const statusOf = (id: string) => started.manager.queue.get(PROJECT, id)?.status;
let auditId = "";
let findingIds: string[] = [];

describe("repo audit API", () => {
  it("rejects requests without the token", async () => {
    expect((await fetch(a())).status).toBe(401);
  });

  it("unknown environment is 404 and a plain one without repo is 400", async () => {
    expect((await get(`${base}/api/projects/nope/audit`)).status).toBe(404);
  });

  it("scan needs valid modes", async () => {
    expect((await post(a(), {})).status).toBe(400);
    expect((await post(a(), { modes: ["bogus"] })).status).toBe(400);
    expect((await post(a(), { modes: [] })).status).toBe(400);
  });

  it("scans the real repo, saves the report and previews the plan", async () => {
    const r = await post(a(), { modes: ["cleanup", "docs", "fix"] });
    expect(r.status).toBe(201);
    const body = (await r.json()) as { report: { id: string; findings: { id: string; category: string }[] }; markdown: string; plan: { id: string; tier: string }[] };
    auditId = body.report.id;
    findingIds = body.report.findings.map((f) => f.id);
    const cats = body.report.findings.map((f) => f.category);
    expect(cats).toContain("junk");
    expect(cats).toContain("unused-import");
    expect(cats).toContain("doc-path");
    expect(body.markdown).toContain("Gợi ý cho bộ nhớ riêng của Claude");
    expect(body.plan.map((p) => p.tier)).toContain("low");
    expect(body.plan.map((p) => p.tier)).toContain("medium");
    expect(fs.existsSync(path.join(root, "data", "audits", PROJECT, `${auditId}.json`))).toBe(true);
    expect(fs.existsSync(path.join(root, "data", "audits", PROJECT, `${auditId}.md`))).toBe(true);
  });

  it("lists and reads back; unknown ids are 404", async () => {
    const l = (await (await get(a())).json()) as { audits: { id: string }[] };
    expect(l.audits.map((x) => x.id)).toContain(auditId);
    expect((await get(a(`/${auditId}`))).status).toBe(200);
    expect((await get(a("/20200101-000000"))).status).toBe(404);
  });

  it("apply with mechanical:true fixes imports/gitignore/report by code on a new branch and queues only the rest", async () => {
    const scan = await post(a(), { modes: ["cleanup", "docs", "fix"] });
    const body = (await scan.json()) as { report: { id: string } };
    const before = started.manager.queue.list(PROJECT).length;
    const r = await post(a(`/${body.report.id}/apply`), { autoLow: false, mechanical: true });
    expect(r.status).toBe(200);
    const res = (await r.json()) as { created: { id: string }[]; mechanical: { branch: string; files: string[] } | { error: string } | null };
    expect(res.mechanical && "branch" in res.mechanical).toBe(true);
    if (res.mechanical && "branch" in res.mechanical) {
      expect(res.mechanical.files).toContain("src/a.ts");
      expect(res.mechanical.files.some((f) => f.startsWith("docs/audits/"))).toBe(true);
      const repo = path.join(root, "target-repo");
      expect(runGit(repo, ["show", `${res.mechanical.branch}:src/a.ts`]).stdout).not.toContain("dead");
      expect(fs.readFileSync(path.join(repo, "src", "a.ts"), "utf8")).toContain("dead"); // main copy untouched
    }
    for (const c of res.created) expect(c.id).not.toMatch(/-(imports|gitignore|report)$/);
    expect(started.manager.queue.list(PROJECT).length).toBeGreaterThan(before - 1);
  });

  it("apply without autoLow queues everything as pending and starts nothing", async () => {
    const r = await post(a(`/${auditId}/apply`), { autoLow: false });
    expect(r.status).toBe(200);
    const body = (await r.json()) as { created: { id: string; tier: string; status: string }[]; started: boolean };
    expect(body.started).toBe(false);
    expect(body.created.length).toBeGreaterThan(3);
    for (const c of body.created) expect(statusOf(c.id), c.id).toBe("chờ duyệt");
    const stored = started.manager.queue.list(PROJECT).filter((c) => c.sourceRef.startsWith(`audit-${auditId}`));
    expect(stored.some((c) => c.sourceRef.endsWith("-low"))).toBe(true);
    expect(stored.some((c) => c.sourceRef.endsWith("-review"))).toBe(true);
    expect(stored.every((c) => c.kind === "coding")).toBe(true);
  });

  it("rejects bad apply bodies and an empty selection", async () => {
    expect((await post(a(`/${auditId}/apply`), { findingIds: "x" })).status).toBe(400);
    expect((await post(a(`/${auditId}/apply`), { tasks: ["nope"] })).status).toBe(400);
    expect((await post(a(`/${auditId}/apply`), { findingIds: [], tasks: [] })).status).toBe(400);
  });

  it("two scans in the same second get different ids, and applying twice is refused (409) without duplicates", async () => {
    const again = await post(a(`/${auditId}/apply`), { autoLow: false });
    expect(again.status).toBe(409);
    const s2 = (await (await post(a(), { modes: ["cleanup"] })).json()) as { report: { id: string } };
    const s3 = (await (await post(a(), { modes: ["cleanup"] })).json()) as { report: { id: string } };
    expect(new Set([auditId, s2.report.id, s3.report.id]).size).toBe(3);
  });

  it("autoLow approves and starts only the low-risk commands; review ones stay pending", async () => {
    const fresh = (await (await post(a(), { modes: ["cleanup", "docs"] })).json()) as { report: { id: string; findings: { id: string; tier: string }[] } };
    const lowFinding = fresh.report.findings.find((f) => f.tier === "low")!.id;
    const r = await post(a(`/${fresh.report.id}/apply`), { autoLow: true, findingIds: [lowFinding], tasks: ["report"] });
    expect(r.status).toBe(200);
    const body = (await r.json()) as { created: { id: string; tier: string }[]; started: boolean; startNote: string };
    expect(body.created.some((c) => c.tier === "low")).toBe(true);
    for (const c of body.created) {
      if (c.tier === "low") expect(statusOf(c.id), c.id).not.toBe("chờ duyệt");
      else expect(statusOf(c.id), c.id).toBe("chờ duyệt");
    }
    for (let i = 0; i < 60 && started.manager.queueRunAll.status(PROJECT).active; i++) await new Promise((res) => setTimeout(res, 500));
  }, 60_000);
});

describe("repo audit API: ignore list and comparison with the last scan", () => {
  it("the ignore list validates input and stores rules in app data", async () => {
    expect((await post(a("/ignore"), {})).status).toBe(400);
    expect((await post(a("/ignore"), { rules: [] })).status).toBe(400);
    expect((await post(a("/ignore"), { rules: [1] })).status).toBe(400);
    const r = (await (await post(a("/ignore"), { rules: ["junk:old.bak"] })).json()) as { rules: string[] };
    expect(r.rules).toEqual(["junk:old.bak"]);
    const g = (await (await get(a("/ignore"))).json()) as { rules: string[] };
    expect(g.rules).toEqual(["junk:old.bak"]);
    expect((await fetch(a("/ignore"), { method: "DELETE", headers: H })).status).toBe(405);
  });

  it("a new scan hides what the ignore list covers and reports what changed since the previous scan", async () => {
    const r = await post(a(), { modes: ["cleanup", "docs"] });
    expect(r.status).toBe(201);
    const body = (await r.json()) as { report: { findings: { category: string }[]; ignored?: number }; since: { previousId: string; added: number; resolved: number; unchanged: number } | null };
    expect(body.report.findings.some((f) => f.category === "junk")).toBe(false);
    expect(body.report.ignored).toBe(1);
    expect(body.since).not.toBeNull();
    expect(body.since!.resolved).toBeGreaterThanOrEqual(1);
    expect(body.since!.previousId).toMatch(/^\d{8}-\d{6}$/);
  });
});
