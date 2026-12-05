import { describe, expect, it } from "vitest";
import { WIDE, type DeskGroup } from "../../ui/src/office/layout";
import { isoLabelsFrom } from "../../ui/src/office/iso/scene";
import { dicts } from "../../ui/src/i18n";
import { mergeOffices, reduceOffice, emptyOffice, type OfficeAgent, type OfficeState } from "../../ui/src/office/model";
import { assignJobs, createStaff, ensureExtras, seededRng, tickStaff } from "../../ui/src/office/staff";
import type { StoredEvent } from "../../ui/src/types";

const labels = isoLabelsFrom(dicts.vi as unknown as Record<string, string>);
const agent = (id: string, group: DeskGroup, role: string, startedAt: number): OfficeAgent =>
  ({ id, role, parent_id: null, group, seat: 0, phase: "working", activity: "typing", bubble: null, tools: 0, tokens: 0, startedAt, ok: true }) as OfficeAgent;

describe("the coordinator keeps a person at its desk when runs merge and split", () => {
  it("the single coordinator changes id (1 run -> 2 runs -> 1 run): the coordinator person always holds the current id", () => {
    const list = createStaff(WIDE, 0, seededRng(1));
    const claimed = new Set<string>();
    const holder = () => list.find((s) => s.resident.id === "res-coordinator")!.job;
    const qa = agent("r1:qa", "qa", "qa", 5);

    assignJobs(list, [agent("r1:coordinator", "coordinator", "coordinator", 1), qa], claimed, 0, labels);
    expect(holder()).toBe("r1:coordinator");
    // a second run starts: both coordinators collapse into one character with a new id
    assignJobs(list, [agent("coordinator*", "coordinator", "coordinator", 1), qa], claimed, 1000, labels);
    expect(holder()).toBe("coordinator*");
    // the second run ends: the id goes BACK to a value that was claimed earlier
    assignJobs(list, [agent("r1:coordinator", "coordinator", "coordinator", 1), qa], claimed, 2000, labels);
    expect(holder()).toBe("r1:coordinator");
    // and no extra person is summoned for it
    ensureExtras(list, [agent("r1:coordinator", "coordinator", "coordinator", 1), qa], WIDE, 2000, labels);
    expect(list.filter((s) => s.extra && s.resident.group === "coordinator")).toHaveLength(0);
  });

  it("after the flip back the coordinator person walks to and sits at the coordinator desk", () => {
    const rng = seededRng(3);
    const list = createStaff(WIDE, 0, rng);
    const claimed = new Set<string>();
    const phases = [
      { until: 20_000, id: "r1:coordinator" },
      { until: 40_000, id: "coordinator*" },
      { until: 120_000, id: "r1:coordinator" },
    ];
    let now = 0;
    for (const ph of phases) {
      for (; now < ph.until; now += 500) {
        assignJobs(list, [agent(ph.id, "coordinator", "coordinator", 1)], claimed, now, labels);
        tickStaff(list, WIDE, now, rng, labels);
      }
    }
    const c = list.find((s) => s.resident.id === "res-coordinator")!;
    expect(c.job).toBe("r1:coordinator");
    expect(c.at.id).toBe(c.desk.id);
    expect(now).toBeGreaterThanOrEqual(c.arriveAt);
  });

  it("end to end with real office events: two runs, one ends, the coordinator stays held", () => {
    const ev = (run: string, seq: number, event: StoredEvent["event"]): StoredEvent => ({ run_id: run, seq, ts: seq * 1000, event }) as unknown as StoredEvent;
    let a: OfficeState = emptyOffice("r1");
    let b: OfficeState = emptyOffice("r2");
    a = reduceOffice(a, ev("r1", 1, { type: "run.started", run_id: "r1" } as never));
    const one = mergeOffices([{ state: a }]);
    b = reduceOffice(b, ev("r2", 2, { type: "run.started", run_id: "r2" } as never));
    const two = mergeOffices([{ state: a }, { state: b }]);
    b = reduceOffice(b, ev("r2", 3, { type: "run.result", ok: true, cost_usd_est: 0, num_turns: 1 } as never));
    const back = mergeOffices([{ state: a }]);
    const ids = [one, two, back].map((l) => l.find((x) => x.group === "coordinator" && x.phase === "working")!.id);
    expect(ids).toEqual(["r1:coordinator", "coordinator*", "r1:coordinator"]);

    const list = createStaff(WIDE, 0, seededRng(1));
    const claimed = new Set<string>();
    [one, two, back].forEach((agents, i) => assignJobs(list, agents, claimed, i * 1000, labels));
    expect(list.find((s) => s.resident.id === "res-coordinator")!.job).toBe("r1:coordinator");
  });
});
