import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

for (const k of ["GIT_AUTHOR_NAME", "GIT_AUTHOR_EMAIL", "GIT_COMMITTER_NAME", "GIT_COMMITTER_EMAIL"]) delete process.env[k];

const scan = path.resolve("scripts/privacy-scan.mjs");
const publishScript = path.resolve("scripts/publish-snapshot.mjs");
const ID = ["-c", "user.name=dev", "-c", "user.email=dev@example.com"];
const FAKE_TOKEN = "tok_" + "z9".repeat(16);
const FAKE_HOST = "gateway.internal-demo.example";

let root: string;
let repo: string;
let appdata: string;

const git = (cwd: string, ...a: string[]) => {
  const r = spawnSync("git", a, { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${a.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
const cleanEnv = (extra: Record<string, string> = {}) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_(AUTHOR|COMMITTER)_|^TNF_CONNECTIONS_FILE$/.test(k))),
  LOCALAPPDATA: appdata,
  ...extra,
});
const runScan = (args: string[] = [], env: Record<string, string> = {}) => spawnSync(process.execPath, [scan, ...args], { cwd: repo, encoding: "utf8", env: cleanEnv(env) });

function commitAll(): void {
  git(repo, ...ID, "add", "-A");
  git(repo, ...ID, "commit", "-q", "-m", "c");
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-tower-"));
  repo = path.join(root, "proj");
  appdata = path.join(root, "appdata");
  fs.mkdirSync(repo);
  fs.mkdirSync(appdata);
  git(repo, "init", "-q", "-b", "main");
  fs.mkdirSync(path.join(repo, "scripts"));
  fs.mkdirSync(path.join(repo, "docs"));
  fs.writeFileSync(path.join(repo, "package.json"), JSON.stringify({ name: "demo", version: "0.1.0" }));
  fs.writeFileSync(path.join(repo, "a.txt"), "hello\n");
  fs.writeFileSync(path.join(repo, ".gitignore"), ".publish-config.json\n.privacy-denylist\n");
  fs.writeFileSync(path.join(repo, "scripts", "never-publish.json"), JSON.stringify({ paths: ["docs/TOWER.md"], namePatterns: ["(^|/)connections\\.json(\\..*)?$"] }));
  fs.writeFileSync(path.join(repo, "docs", "TOWER.md"), "mô tả nội bộ của Cổng API\n");
  fs.writeFileSync(path.join(repo, ".publish-config.json"), JSON.stringify({ author: { name: "pub", email: "pub@example.com" } }));
});

afterEach(() => {
  spawnSync("git", ["worktree", "prune"], { cwd: repo });
  fs.rmSync(root, { recursive: true, force: true });
});

describe("privacy scan: tower files", () => {
  it("working tree: tower files are skipped (not an error) and mentioned", () => {
    commitAll();
    const r = runScan();
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("docs/TOWER.md");
    expect(r.stdout).toContain("thuộc Cổng API");
  });

  it("--snapshot: a tower file or a connections.json is an error", () => {
    fs.mkdirSync(path.join(repo, "x"));
    fs.writeFileSync(path.join(repo, "x", "connections.json.bak"), "[]");
    commitAll();
    const r = runScan(["--snapshot"]);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("api-tower-file");
    expect(r.stdout).toContain("docs/TOWER.md");
    expect(r.stdout).toContain("x/connections.json.bak");
  });
});

describe("privacy scan: live connection values", () => {
  const conns = () => {
    const f = path.join(root, "connections.json");
    fs.writeFileSync(f, JSON.stringify([{ id: "c-1", name: "Tầng Thử Nghiệm", baseUrl: `https://${FAKE_HOST}/base`, path: "/api/x", token: FAKE_TOKEN, createdAt: 0 }]));
    return f;
  };

  it("flags the token, host and name in any tracked file, without printing the token", () => {
    fs.writeFileSync(path.join(repo, "notes.md"), `host ${FAKE_HOST}\ntoken ${FAKE_TOKEN}\ntầng thử nghiệm\n`);
    commitAll();
    const r = runScan([], { TNF_CONNECTIONS_FILE: conns() });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("api-tower-live");
    expect(r.stdout).toContain("[token]");
    expect(r.stdout).toContain("[host API]");
    expect(r.stdout).toContain("[tên tầng]");
    expect(r.stdout).not.toContain(FAKE_TOKEN);
    expect(r.stdout).not.toContain(FAKE_HOST);
  });

  it("is clean when the values do not appear", () => {
    commitAll();
    const r = runScan([], { TNF_CONNECTIONS_FILE: conns() });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("giá trị của các kết nối");
  });

  it("also reads connections.json under LOCALAPPDATA/TNF/Controller/data", () => {
    const dir = path.join(appdata, "TNF", "Controller", "data");
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(conns(), path.join(dir, "connections.json"));
    fs.writeFileSync(path.join(repo, "leak.txt"), FAKE_TOKEN);
    commitAll();
    expect(runScan().status).toBe(1);
  });
});

describe("publish-snapshot drops tower files", () => {
  it("the snapshot commit has no tower file, the scan passes, and the working tree keeps them", () => {
    fs.mkdirSync(path.join(repo, "cfg"));
    fs.writeFileSync(path.join(repo, "cfg", "connections.json"), "[]");
    commitAll();
    const r = spawnSync(process.execPath, [publishScript, "--repo", repo], { encoding: "utf8", env: cleanEnv() });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toContain("Đã loại 2 tệp của Cổng API");
    const snap = path.join(root, "proj-public-snapshot");
    const files = git(snap, "ls-files").split("\n");
    expect(files).toContain("a.txt");
    expect(files).not.toContain("docs/TOWER.md");
    expect(files).not.toContain("cfg/connections.json");
    expect(fs.existsSync(path.join(snap, "docs", "TOWER.md"))).toBe(false);
    expect(fs.existsSync(path.join(repo, "docs", "TOWER.md"))).toBe(true);
    expect(git(snap, "log", "--format=%s")).toContain("public snapshot");
  });

  it("refuses to publish when a live connection value is inside a tracked file", () => {
    const f = path.join(root, "connections.json");
    fs.writeFileSync(f, JSON.stringify([{ id: "c", name: "x", baseUrl: `https://${FAKE_HOST}`, path: "/p", token: FAKE_TOKEN, createdAt: 0 }]));
    fs.writeFileSync(path.join(repo, "oops.txt"), FAKE_TOKEN);
    commitAll();
    const r = spawnSync(process.execPath, [publishScript, "--repo", repo], { encoding: "utf8", env: cleanEnv({ TNF_CONNECTIONS_FILE: f }) });
    expect(r.status).toBe(1);
    expect(r.stdout + r.stderr).not.toContain(FAKE_TOKEN);
    expect(fs.existsSync(path.join(root, "proj-public-snapshot"))).toBe(false);
  });
});

describe("the real repo", () => {
  it("lists the contract doc and the platform mock as never-publish, and AGENTS.md states the rule", () => {
    const never = JSON.parse(fs.readFileSync("scripts/never-publish.json", "utf8")) as { paths: string[]; namePatterns: string[] };
    expect(never.paths).toContain("docs/API-NHAN-VIEN-AO.md");
    expect(never.paths).toContain("fixtures/mock-platform-api.mjs");
    expect(never.namePatterns.some((p) => new RegExp(p).test("data/connections.json"))).toBe(true);
    expect(fs.readFileSync("AGENTS.md", "utf8")).toContain("Không đưa thông tin của tòa Cổng API lên GitHub");
    expect(fs.readFileSync(".gitignore", "utf8")).toContain("connections.json");
  });
});
