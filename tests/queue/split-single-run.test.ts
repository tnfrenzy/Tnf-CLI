import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { QueueStore } from "../../src/core/queue/queue-store.js";
import { splitIdea, singleRunBlock, type SplitManager } from "../../src/core/ideas/queue-split.js";

const fence = (o: unknown) => "```json\n" + JSON.stringify(o) + "\n```";
const split = { commands: [{ id: "a", title: "a", body: "Làm a", files: ["src/a.ts"], dependsOn: [], verify: "npm test", size: 1 }] };

describe("splitIdea: critic on, singleRun on = ONE run (critic is a read-only subagent)", () => {
  let root: string;
  let queue: QueueStore;
  let cfg: ControllerConfig;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-single-"));
    queue = new QueueStore(root);
    cfg = { dataDir: root, queue: { splitter: { webSearch: false, maxWebCalls: 0, critic: true, autoIntegrate: false, singleRun: true }, hotspots: [] } } as unknown as ControllerConfig;
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  const make = (agents: Array<{ role?: string; reply?: string }>) => {
    const inputs: Array<{ prompt: string; maxBudgetUsd?: number; readOnly: { agents?: Record<string, { tools: string[] }> } }> = [];
    const manager: SplitManager = {
      startRun: async (input) => { inputs.push(input as never); return { id: "r1" }; },
      waitFor: async () => ({ id: "r1", status: "done", cost_usd_est: 0.5, result_text: fence(split), agents }),
    };
    return { inputs, deps: { manager, queue, config: cfg, getProject: () => ({ repo_path: root }) } };
  };

  it("starts exactly one run, gives it the read-only critic subagent and stores the critic's issues", async () => {
    const issues = fence({ ok: false, issues: [{ kind: "no_verify", commandId: "a", note: "verify không chạy được" }] });
    const { deps, inputs } = make([{ role: "idea-critic", reply: issues }]);
    const stages: string[] = [];
    const r = await splitIdea(deps, "p", "Xuất báo cáo", "manual", { onStage: (s) => stages.push(s) });
    expect(inputs).toHaveLength(1);
    expect(stages).toEqual(["split"]);
    const critic = inputs[0]!.readOnly.agents!["idea-critic"]!;
    expect(critic.tools).toEqual(["Read", "Grep", "Glob"]);
    expect(inputs[0]!.prompt).toContain(singleRunBlock());
    expect(r.commands.map((c) => c.id)).toEqual(["a"]);
    const meta = queue.getIdeaMeta("p", r.runId)!;
    expect(meta.resplit).toBe(true);
    expect(meta.criticIssues).toHaveLength(1);
  });

  it("critic said ok: no issues and no re-split recorded", async () => {
    const { deps } = make([{ role: "idea-critic", reply: fence({ ok: true, issues: [] }) }]);
    const r = await splitIdea(deps, "p", "Xuất báo cáo", "manual");
    const meta = queue.getIdeaMeta("p", r.runId);
    expect(meta?.criticIssues).toBeUndefined();
    expect(meta?.resplit).toBeUndefined();
  });

  it("the model skipped the critic: the split is kept and a warning says so", async () => {
    const { deps } = make([]);
    const r = await splitIdea(deps, "p", "Xuất báo cáo", "manual");
    expect(r.commands).toHaveLength(1);
    expect(queue.getIdeaMeta("p", r.runId)!.warnings!.join(" ")).toMatch(/Phản biện không được gọi/);
  });

  it("singleRun off keeps the old three-run path", async () => {
    cfg.queue.splitter.singleRun = false;
    const { deps, inputs } = make([]);
    await splitIdea(deps, "p", "Xuất báo cáo", "manual").catch(() => undefined);
    expect(inputs[0]!.readOnly.agents).toBeUndefined();
  });
});
