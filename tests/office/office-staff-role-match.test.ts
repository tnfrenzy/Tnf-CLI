import { describe, expect, it } from "vitest";
import { WIDE, type DeskGroup } from "../../ui/src/office/layout";
import { isoLabelsFrom } from "../../ui/src/office/iso/scene";
import { dicts } from "../../ui/src/i18n";
import type { OfficeAgent } from "../../ui/src/office/model";
import { assignJobs, createStaff, seededRng } from "../../ui/src/office/staff";

const labels = isoLabelsFrom(dicts.vi as unknown as Record<string, string>);
const agent = (id: string, group: DeskGroup, role: string, startedAt: number, phase: "working" | "left" = "working"): OfficeAgent =>
  ({ id, role, parent_id: null, group, seat: 0, phase, activity: "typing", bubble: null, tools: 0, tokens: 0, startedAt, ok: true }) as OfficeAgent;

describe("assignJobs prefers the person whose role is the agent's role", () => {
  it("planner, critic, then the planner is called AGAIN: the planner person sits again (not the analyst who shares the room)", () => {
    const list = createStaff(WIDE, 0, seededRng(1));
    const claimed = new Set<string>();
    const who = (id: string) => list.find((s) => s.job === id)?.resident.id;
    // first call: analyst and planner both work
    let agents = [agent("a1", "analyst", "analyst", 1), agent("p1", "analyst", "planner", 2)];
    assignJobs(list, agents, claimed, 0, labels);
    expect([who("a1"), who("p1")]).toEqual(["res-analyst", "res-planner"]);
    // both finish; the critic works for a while
    agents = [agent("a1", "analyst", "analyst", 1, "left"), agent("p1", "analyst", "planner", 2, "left"), agent("c1", "critic", "critic", 3)];
    assignJobs(list, agents, claimed, 1000, labels);
    expect(who("c1")).toBe("res-critic");
    expect(list.find((s) => s.resident.id === "res-planner")!.job).toBeNull();
    // the planner is called a second time: it must go to res-planner even though res-analyst is free and listed first
    agents = [...agents, agent("p2", "analyst", "planner", 4)];
    assignJobs(list, agents, claimed, 2000, labels);
    expect(who("p2")).toBe("res-planner");
    expect(list.find((s) => s.resident.id === "res-analyst")!.job).toBeNull();
  });

  it("falls back to any free person of the group when nobody has that role (research roles)", () => {
    const list = createStaff(WIDE, 0, seededRng(1));
    assignJobs(list, [agent("s1", "analyst", "searcher", 1)], new Set(), 0, labels);
    expect(list.find((s) => s.job === "s1")?.resident.group).toBe("analyst");
  });
});
