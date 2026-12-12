import { sanitizeGrants } from "../../src/core/run/grants.js";
import { describe, expect, it } from "vitest";
import { MAX_RESEARCH_FIXES, QueueRuns, RESEARCH_FAIL_MARK, RESEARCH_OK_MARK } from "../../src/core/run/queue-runs.js";

/** A research command whose reports come from a script: each launched run gets the next report. */
function setup(reports: string[]) {
  const cmd: Record<string, unknown> = { id: "an", title: "Đo", body: "Đo số liệu", status: "đang chạy", runId: "r0", branch: null, kind: "research", sourceRef: "i#x", dependsOn: [], files: [], consumes: [], produces: [], acceptance: [] };
  const runs = new Map<string, Record<string, unknown>>();
  reports.forEach((text, i) => runs.set(`r${i}`, { id: `r${i}`, status: "done", commits: [], result_text: text, cost_usd_est: 0, error: null }));
  const launched: { prompt: string; readOnly: unknown }[] = [];
  const transitions: { to: string; extra?: Record<string, unknown> }[] = [];
  const host = {
    config: { queue: {} },
    active: new Map<string, unknown>(),
    codingActiveCount: () => 0,
    getGrants: () => ({ grants: sanitizeGrants({}), source: "builtin" as const }),
    store: {
      runLinks: () => [],
      getRun: (id: string) => runs.get(id) ?? null,
      getProject: () => ({ name: "p", repo_path: "D:/repo" }),
    },
    queue: {
      list: () => [cmd],
      get: () => cmd,
      getIdeaMeta: () => null,
      transition: (_p: string, _id: string, to: string, extra?: Record<string, unknown>) => {
        transitions.push({ to, ...(extra ? { extra } : {}) });
        cmd["status"] = to;
        return cmd;
      },
      attachRun: (_p: string, _id: string, to: { runId: string }) => {
        cmd["runId"] = to.runId;
        return cmd;
      },
    },
    launch: async (input: { prompt: string; readOnly: unknown }) => {
      launched.push({ prompt: input.prompt, readOnly: input.readOnly });
      return { id: `r${launched.length}` };
    },
  };
  const qr = new QueueRuns(host as never);
  return { qr, cmd, launched, transitions };
}

const settle = () => new Promise((r) => setTimeout(r, 20));

describe("research report CHƯA ĐẠT gets fix rounds", () => {
  it("a CHƯA ĐẠT report starts a fix run that follows the same command, then ĐẠT closes it", async () => {
    const { qr, cmd, launched, transitions } = setup([`không đọc được\n${RESEARCH_FAIL_MARK}: thiếu số liệu`, `đã đo\n${RESEARCH_OK_MARK}`]);
    qr.syncQueueOnExit("r0", "p");
    await settle();
    expect(launched).toHaveLength(1);
    expect(launched[0]!.prompt).toContain("Vòng sửa 1/");
    expect(launched[0]!.prompt).toContain("thiếu số liệu");
    expect(launched[0]!.prompt).toContain("không đọc được");
    expect(launched[0]!.readOnly).toBeTruthy();
    expect(cmd["runId"]).toBe("r1");
    expect(transitions.map((t) => t.to)).toEqual(["đã commit", "đã gộp"]);
  });

  it("fails the command only after the fix rounds are used up", async () => {
    const reports = Array.from({ length: MAX_RESEARCH_FIXES + 1 }, (_, i) => `vòng ${i}\n${RESEARCH_FAIL_MARK}: vẫn thiếu quyền`);
    const { qr, launched, transitions } = setup(reports);
    qr.syncQueueOnExit("r0", "p");
    await settle();
    expect(launched).toHaveLength(MAX_RESEARCH_FIXES);
    expect(transitions).toHaveLength(1);
    expect(transitions[0]!.to).toBe("lỗi");
    expect(String(transitions[0]!.extra?.["failReason"])).toContain("vẫn thiếu quyền");
  });

  it("a report with no marker or with ĐẠT starts no fix round", async () => {
    for (const text of ["báo cáo cũ không có dòng trạng thái", `ok\n${RESEARCH_OK_MARK}`]) {
      const { qr, launched, transitions } = setup([text]);
      qr.syncQueueOnExit("r0", "p");
      await settle();
      expect(launched).toHaveLength(0);
      expect(transitions.map((t) => t.to)).toEqual(["đã commit", "đã gộp"]);
    }
  });

  it("when the fix run cannot start the command fails with the report's reason", async () => {
    const { qr, transitions } = setup([`x\n${RESEARCH_FAIL_MARK}: thiếu quyền đọc`]);
    (qr as unknown as { host: { launch: () => Promise<never> } }).host.launch = () => Promise.reject(new Error("hết chỗ"));
    qr.syncQueueOnExit("r0", "p");
    await settle();
    expect(transitions).toHaveLength(1);
    expect(transitions[0]!.to).toBe("lỗi");
    expect(String(transitions[0]!.extra?.["failReason"])).toMatch(/thiếu quyền đọc.*hết chỗ/);
  });
});
