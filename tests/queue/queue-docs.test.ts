import { sanitizeGrants } from "../../src/core/run/grants.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { QueueRuns } from "../../src/core/run/queue-runs.js";
import { buildReadFirstBlock, frameFileName, writeQueueDocs } from "../../src/core/queue/queue-docs.js";

const blueprint = { goal: "Mục tiêu X", architecture: "Kiến trúc Y", constraints: ["Ràng buộc Z"], interfaces: [{ name: "fnA()", owner: "a", description: "d" }] };

function setup(docsAsFiles: boolean | undefined, kind: "coding" | "research" = "coding") {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "qdocs-"));
  const cmd = { id: "a", project: "p", title: "t", body: "Làm việc A", batch: 1, position: 1, dependsOn: [], files: [], consumes: [], produces: ["fnA()"], acceptance: ["Test qua"], sourceRef: "20261204-1#skill-linter", kind, size: 2, status: "đã duyệt", verify: "npx vitest run a" };
  const launched: { prompt: string; readOnly?: { addDirs: string[]; allowedTools: string[] } }[] = [];
  const repoRoot = path.resolve(__dirname, "..", "..");
  const host = {
    config: { dataDir, repoRoot, defaults: { coding: { knownEnvFailures: [] } }, queue: { maxParallel: 3, hotspots: [], ...(docsAsFiles === undefined ? {} : { docsAsFiles }) } },
    active: new Map<string, unknown>(),
    codingActiveCount: () => 0,
    getGrants: () => ({ grants: sanitizeGrants({}), source: "builtin" as const }),
    store: { runLinks: () => [], getRun: () => null, getProject: () => ({ name: "p", repo_path: "D:/repo" }) },
    queue: { list: () => [cmd], get: () => cmd, getIdeaMeta: () => ({ blueprint }), transition: () => cmd },
    launch: async (input: { prompt: string; readOnly?: { addDirs: string[]; allowedTools: string[] } }) => {
      launched.push(input);
      return { id: "r1" };
    },
  };
  return { qr: new QueueRuns(host as never), launched, dataDir };
}

describe("shared frame and conventions live in files", () => {
  it("coding prompt keeps body + own contract and points at the two files; the files hold the shared text", async () => {
    const { qr, launched, dataDir } = setup(true);
    await qr.startQueuedCommand("p", "a", { unlockMode: "runAll" });
    const prompt = launched[0]!.prompt;
    expect(prompt).toContain("Làm việc A");
    expect(prompt).toContain("Hợp đồng của lệnh này (a)");
    expect(prompt).toContain("Đọc trước khi làm");
    expect(prompt).not.toContain("Mục tiêu X");
    expect(prompt).not.toContain("Quy ước chung của controller (không được sửa");
    const dir = path.join(dataDir, "queue-docs", "p");
    expect(fs.readFileSync(path.join(dir, "quy-uoc-chung.md"), "utf8")).toContain("Quy ước chung của controller");
    const frame = fs.readFileSync(path.join(dir, frameFileName("20261204-1#skill-linter")), "utf8");
    expect(frame).toContain("Mục tiêu X");
    expect(frame).toContain("fnA()");
    expect(frame).not.toContain("← lệnh này cung cấp");
    expect(prompt).toContain(path.join(dir, "quy-uoc-chung.md").replace(/\\/g, "/"));
  });

  it("is much shorter than the inline prompt", async () => {
    const inline = setup(false);
    await inline.qr.startQueuedCommand("p", "a", { unlockMode: "runAll" });
    const files = setup(true);
    await files.qr.startQueuedCommand("p", "a", { unlockMode: "runAll" });
    expect(inline.launched[0]!.prompt).toContain("Mục tiêu X");
    expect(inline.launched[0]!.prompt).toContain("Quy ước chung của controller");
    expect(files.launched[0]!.prompt.length).toBeLessThan(inline.launched[0]!.prompt.length);
  });

  it("flag absent or false keeps the old inline prompt", async () => {
    for (const flag of [undefined, false]) {
      const { qr, launched, dataDir } = setup(flag);
      await qr.startQueuedCommand("p", "a", { unlockMode: "runAll" });
      expect(launched[0]!.prompt).toContain("Khung chung của ý tưởng");
      expect(fs.existsSync(path.join(dataDir, "queue-docs"))).toBe(false);
    }
  });

  it("a research command gets the frame file only, and may read its folder", async () => {
    const { qr, launched, dataDir } = setup(true, "research");
    await qr.startQueuedCommand("p", "a", { unlockMode: "runAll" });
    const l = launched[0]!;
    const dir = path.join(dataDir, "queue-docs", "p");
    expect(l.prompt).toContain("Khung chung của ý tưởng");
    expect(l.prompt).not.toContain("Quy ước chung của controller (bắt buộc");
    expect(fs.existsSync(path.join(dir, "quy-uoc-chung.md"))).toBe(false);
    expect(l.readOnly!.addDirs).toContain(dir);
    expect(l.readOnly!.allowedTools.some((t) => t.startsWith("Read(") && t.includes("queue-docs"))).toBe(true);
  });
});

describe("writeQueueDocs", () => {
  it("skips empty docs and does not rewrite identical content", () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "qdocs-"));
    const a = writeQueueDocs({ dataDir, project: "p", sourceRef: "x#y", conventions: "", frame: "F" });
    expect(a.conventions).toBeNull();
    expect(buildReadFirstBlock({ ...a, frame: null })).toBe("");
    const t1 = fs.statSync(a.frame!).mtimeMs;
    writeQueueDocs({ dataDir, project: "p", sourceRef: "x#y", conventions: "", frame: "F" });
    expect(fs.statSync(a.frame!).mtimeMs).toBe(t1);
  });
});
