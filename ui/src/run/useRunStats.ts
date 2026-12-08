import { useEffect, useState } from "react";
import { api } from "../api";
import { computeRunStats, type RunStats } from "./runStats";

const EMPTY: RunStats = { runs: 0, agents: 0, byRole: [], byProject: {}, agentsByProject: {} };

/** One poll of every running run (all projects) for the scene chip; no polling while the window is hidden or `enabled` is false. */
export function useRunStats(enabled: boolean, intervalMs = 3000): RunStats {
  const [stats, setStats] = useState<RunStats>(EMPTY);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      api.listRuns({ status: "running", limit: 100 }).then((r) => { if (alive) setStats(computeRunStats(r.runs)); }).catch(() => undefined);
    };
    load();
    const id = setInterval(load, intervalMs);
    return () => { alive = false; clearInterval(id); };
  }, [enabled, intervalMs]);
  return stats;
}
