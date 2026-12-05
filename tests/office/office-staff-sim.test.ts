import { describe, expect, it } from "vitest";
import { WIDE, type DeskGroup } from "../../ui/src/office/layout";
import { isoLabelsFrom } from "../../ui/src/office/iso/scene";
import { dicts } from "../../ui/src/i18n";
import type { OfficeAgent } from "../../ui/src/office/model";
import { assignJobs, createStaff, ensureExtras, releaseExtras, seededRng, staffView, tickStaff } from "../../ui/src/office/staff";

const labels = isoLabelsFrom(dicts.vi as unknown as Record<string, string>);
const agent = (id: string, group: DeskGroup, startedAt: number): OfficeAgent =>
  ({ id, role: group, parent_id: null, group, seat: 0, phase: "working", activity: "idle", bubble: null, tools: 0, tokens: 0, startedAt, ok: true }) as OfficeAgent;

function simulate(groups: DeskGroup[], seconds = 90) {
  const list = createStaff(WIDE, 0, seededRng(1));
  const agents = groups.map((g, i) => agent(`a${i}`, g, i + 1));
  const claimed = new Set<string>();
  const rng = seededRng(2);
  let now = 0;
  for (; now <= seconds * 1000; now += 250) {
    assignJobs(list, agents, claimed, now, labels);
    ensureExtras(list, agents, WIDE, now, labels);
    releaseExtras(list, WIDE, now);
    tickStaff(list, WIDE, now, rng, labels);
  }
  const views = list.map((s) => ({ s, v: staffView(s, now, agents.find((a) => a.id === s.job) ?? null, labels, "x") }));
  return { list, agents, views };
}

describe("office staff simulation", () => {
  it("every agent has its own person even with 10 agents of the same role", () => {
    const { agents, list } = simulate(Array(10).fill("implementer") as DeskGroup[]);
    for (const a of agents) expect(list.some((s) => s.job === a.id), a.id).toBe(true);
  });

  it("every person seated at a desk for a job shows the working cue", () => {
    const { views } = simulate(["implementer", "implementer", "critic", "analyst"]);
    const atDesk = views.filter(({ s, v }) => s.job && v.phase === "seated" && s.at.kind === "desk");
    expect(atDesk.length).toBeGreaterThan(0);
    for (const { v } of atDesk) expect(v.working).toBe(true);
  });
});

describe("waiting spots for many extras", () => {
  it("10 agents of one role never stack on the same spot", () => {
    const { list } = simulate(Array(10).fill("subagent") as DeskGroup[], 120);
    const standing = list.filter((s) => s.extra && s.desk.pose === "stand").map((s) => s.desk.pos);
    for (let i = 0; i < standing.length; i++)
      for (let j = i + 1; j < standing.length; j++) expect(Math.hypot(standing[i]!.x - standing[j]!.x, standing[i]!.y - standing[j]!.y), `${i}/${j}`).toBeGreaterThan(8);
  });
});
