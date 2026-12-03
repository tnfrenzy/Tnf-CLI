import { describe, expect, it } from "vitest";
import { computeRunStats, rolesLine } from "../../ui/src/run/runStats";

const agent = (id: string, role: string, status: "running" | "finished") => ({ agent_id: id, role, parent_id: null, tool_use_id: null, status, usage: {} as never });

describe("computeRunStats", () => {
  it("two parallel runs in one project count as 2 commands, not 1", () => {
    const s = computeRunStats([
      { status: "running", project: "controller", agents: [] },
      { status: "running", project: "controller", agents: [] },
    ]);
    expect(s.runs).toBe(2);
    expect(s.byProject["controller"]).toBe(2);
  });
  it("counts a coordinator per run plus each running subagent, grouped by role", () => {
    const s = computeRunStats([
      { status: "running", project: "a", agents: [agent("1", "analyst", "running"), agent("2", "qa", "finished")] },
      { status: "running", project: "b", agents: [agent("3", "analyst", "running"), agent("4", "implementer", "running")] },
    ]);
    expect(s.runs).toBe(2);
    expect(s.agents).toBe(5); // 2 coordinators + 3 running subagents
    expect(rolesLine(s.byRole)).toBe("analyst ×2 · coordinator ×2 · implementer");
  });
  it("two runs on the SAME floor share one coordinator person (as the office draws them); another floor adds its own", () => {
    const s = computeRunStats([
      { status: "running", project: "p", agents: [agent("1", "implementer", "running")] },
      { status: "running", project: "p", agents: [agent("2", "implementer", "running")] },
      { status: "running", project: "q", agents: [] },
    ]);
    expect(s.runs).toBe(3);
    expect(s.agents).toBe(4); // coordinator(p) + 2 implementers + coordinator(q)
    expect(s.agentsByProject).toEqual({ p: 3, q: 1 });
    expect(s.byProject).toEqual({ p: 2, q: 1 });
    expect(rolesLine(s.byRole)).toBe("coordinator ×2 · implementer ×2");
  });
  it("ignores runs that are not running and treats an empty project as default", () => {
    const s = computeRunStats([
      { status: "done", project: "a", agents: [agent("1", "qa", "running")] },
      { status: "running", project: "", agents: [] },
    ]);
    expect(s.runs).toBe(1);
    expect(s.byProject["default"]).toBe(1);
  });
});
