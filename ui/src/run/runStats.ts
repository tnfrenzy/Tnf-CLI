import type { RunRecord } from "../types";

/** What the scene chip shows: how many commands (runs) are running and which agents are working in them. */
export interface RunStats {
  /** Running runs (commands), all projects. */
  runs: number;
  /**
   * Agents working now, counted like the office draws them: each floor (project) with a running command has ONE coordinator
   * (parallel runs of a floor share one coordinator person), plus every running subagent.
   */
  agents: number;
  /** Working agents grouped by role, most numerous first. */
  byRole: { role: string; n: number }[];
  /** Running runs per project name ("default" for runs with no project). */
  byProject: Record<string, number>;
  /** Working agents per project (the same rule as `agents`), so one floor's office can be compared with its chip. */
  agentsByProject: Record<string, number>;
}

export const COORDINATOR_ROLE = "coordinator";

/** Pure: derive the stats from the list of runs (only runs with status "running" count). */
export function computeRunStats(runs: readonly Pick<RunRecord, "status" | "project" | "agents">[]): RunStats {
  const roles = new Map<string, number>();
  const byProject: Record<string, number> = {};
  const agentsByProject: Record<string, number> = {};
  let nRuns = 0;
  let nAgents = 0;
  const add = (project: string, role: string) => {
    roles.set(role, (roles.get(role) ?? 0) + 1);
    agentsByProject[project] = (agentsByProject[project] ?? 0) + 1;
    nAgents++;
  };
  for (const r of runs) {
    if (r.status !== "running") continue;
    nRuns++;
    const p = r.project || "default";
    // One coordinator person per floor, however many commands run there (the office merges them).
    if (!(p in byProject)) add(p, COORDINATOR_ROLE);
    byProject[p] = (byProject[p] ?? 0) + 1;
    for (const a of r.agents ?? []) if (a.status === "running" && a.agent_id !== COORDINATOR_ROLE) add(p, a.role || "agent");
  }
  const byRole = [...roles.entries()].map(([role, n]) => ({ role, n })).sort((a, b) => b.n - a.n || a.role.localeCompare(b.role));
  return { runs: nRuns, agents: nAgents, byRole, byProject, agentsByProject };
}

/** "analyst ×2 · implementer · qa" */
export function rolesLine(byRole: readonly { role: string; n: number }[]): string {
  return byRole.map((x) => (x.n > 1 ? `${x.role} ×${x.n}` : x.role)).join(" · ");
}
