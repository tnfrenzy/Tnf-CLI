import { sanitizeGrants } from "../../src/core/run/grants.js";
import os from "node:os";
import { describe, expect, it } from "vitest";
import { QueueRuns } from "../../src/core/run/queue-runs.js";

const mk = (over: Record<string, unknown>) => ({ title: "t", body: "b", batch: 1, position: 1, project: "p", dependsOn: [], files: [], consumes: [], produces: [], acceptance: [], sourceRef: "i#x", kind: "coding", size: 1, ...over });

function setup(depStatus: string) {
  const wt = os.tmpdir();
  const dep = mk({ id: "dep", status: depStatus, runId: "rd", branch: "tnf/x" });
  const research = mk({ id: "crit", status: "đã duyệt", kind: "research", dependsOn: ["dep"] });
  const all = [dep, research];
  const launched: { prompt: string; readOnly: { addDirs: string[]; allowedTools: string[] } }[] = [];
  const host = {
    config: { queue: { maxParallel: 3, hotspots: [] } },
    active: new Map<string, unknown>(),
    codingActiveCount: () => 0,
    getGrants: () => ({ grants: sanitizeGrants({}), source: "builtin" as const }),
    store: {
      runLinks: () => [],
      getRun: (id: string) => (id === "rd" ? { id: "rd", worktree_path: wt } : { id, status: "running" }),
      getProject: () => ({ name: "p", repo_path: "D:/repo" }),
    },
    queue: {
      list: () => all,
      get: (_p: string, id: string) => all.find((c) => c.id === id),
      getIdeaMeta: () => null,
      transition: () => research,
    },
    launch: async (input: { prompt: string; readOnly: { addDirs: string[]; allowedTools: string[] } }) => {
      launched.push(input);
      return { id: "r1" };
    },
  };
  return { qr: new QueueRuns(host as never), launched, wt };
}

describe("research command sees unmerged dependency code", () => {
  it("a committed dependency's worktree is readable and named in the prompt", async () => {
    const { qr, launched, wt } = setup("đã commit");
    await qr.startQueuedCommand("p", "crit", { unlockMode: "runAll" });
    const l = launched[0]!;
    expect(l.readOnly.addDirs).toEqual(["D:/repo", wt]);
    expect(l.readOnly.allowedTools.some((t) => t.startsWith("Read(") && t.includes(wt.replace(/\\/g, "/")))).toBe(true);
    expect(l.prompt).toContain(wt);
  });

  it("a merged dependency adds nothing (its code is on the main repo)", async () => {
    const { qr, launched } = setup("đã gộp");
    await qr.startQueuedCommand("p", "crit", { unlockMode: "runAll" });
    expect(launched[0]!.readOnly.addDirs).toEqual(["D:/repo"]);
    expect(launched[0]!.prompt).not.toContain("chưa gộp vào repo chính");
  });
});
