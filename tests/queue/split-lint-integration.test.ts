import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { QueueStore } from "../../src/core/queue/queue-store.js";
import { splitIdea, type SplitManager } from "../../src/core/ideas/queue-split.js";

const fence = (o: unknown) => "```json\n" + JSON.stringify(o) + "\n```";
const c = (id: string, over: Record<string, unknown> = {}) => ({ id, title: id, body: `Làm ${id}`, files: [`src/${id}.ts`], dependsOn: [], verify: "npm test", size: 1, ...over });

describe("splitIdea with the mechanical lint on (3-run path)", () => {
  let root: string;
  let queue: QueueStore;
  let cfg: ControllerConfig;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-lint-"));
    queue = new QueueStore(root);
    cfg = { dataDir: root, queue: { splitter: { webSearch: false, maxWebCalls: 0, critic: true, autoIntegrate: false, singleRun: false, lint: true }, hotspots: [] } } as unknown as ControllerConfig;
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  const make = (results: string[]) => {
    const prompts: string[] = [];
    let n = 0;
    const manager: SplitManager = {
      startRun: async (input) => { prompts.push(input.prompt); return { id: `r${++n}` }; },
      waitFor: async () => ({ id: "x", status: "done", cost_usd_est: 0.1, result_text: results[Math.min(n, results.length) - 1] }),
    };
    return { prompts, deps: { manager, queue, config: cfg, getProject: () => ({ repo_path: root }) } };
  };

  it("a small clean split runs NO critic agent", async () => {
    const { deps, prompts } = make([fence({ commands: [c("a"), c("b", { dependsOn: ["a"] })] })]);
    const r = await splitIdea(deps, "p", "Xuất báo cáo", "manual");
    expect(prompts).toHaveLength(1);
    expect(r.commands.map((x) => x.id)).toEqual(["a", "b"]);
    expect(queue.getIdeaMeta("p", r.runId)!.warnings!.join(" ")).toMatch(/Bỏ qua phản biện bằng agent/);
  });

  it("a split with a mechanical problem goes straight to the re-split with the lint issues (still no critic run)", async () => {
    const bad = fence({ commands: [c("a", { files: ["src/x.ts"] }), c("b", { files: ["src/x.ts"] })] });
    const fixed = fence({ commands: [c("a", { files: ["src/x.ts"] }), c("b", { files: ["src/x.ts"], dependsOn: ["a"] })] });
    const { deps, prompts } = make([bad, fixed]);
    const r = await splitIdea(deps, "p", "Xuất báo cáo", "manual");
    expect(prompts).toHaveLength(2); // split + re-split, no critic
    expect(prompts[1]).toContain("LẦN CHIA LẠI duy nhất");
    expect(prompts[1]).toContain("file_conflict");
    expect(r.commands.find((x) => x.id === "b")!.dependsOn).toEqual(["a"]);
    expect(queue.getIdeaMeta("p", r.runId)!.resplit).toBe(true);
  });
});
