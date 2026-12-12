import { useEffect, useMemo, useState } from "react";
import { api, openSocket } from "../api";
import { createRunFeed, type RunFeed } from "./runFeed";
import { emptyOffice, mergeOffices, reduceOffice, type OfficeAgent, type OfficeState } from "./model";
import type { StoredEvent } from "../types";

/** What the office needs to know about a run. */
export interface OfficeRunRef {
  id: string;
  project: string;
}

/**
 * Follows each run's event stream (WebSocket; REST polling only until the socket is synced) and merges the runs into one set of office agents.
 * `tagFor` names a run when several are shown at once. Sockets and timers live only while the component is mounted.
 */
export function useOfficeAgents(runs: readonly OfficeRunRef[], tagFor: (r: OfficeRunRef, many: boolean) => string | undefined): OfficeAgent[] {
  const [states, setStates] = useState<Record<string, OfficeState>>({});
  const ids = runs.map((r) => r.id).join("|");

  useEffect(() => {
    const feeds: RunFeed[] = [];
    for (const id of ids.split("|").filter(Boolean)) {
      setStates((s) => (s[id] ? s : { ...s, [id]: emptyOffice(id) }));
      feeds.push(
        createRunFeed({
          runId: id,
          open: openSocket,
          fetchEvents: api.events,
          onEvent: (stored: StoredEvent) => setStates((s) => ({ ...s, [id]: reduceOffice(s[id] ?? emptyOffice(id), stored) })),
        }),
      );
    }
    return () => {
      for (const feed of feeds) feed.stop();
    };
  }, [ids]);

  return useMemo(
    () =>
      mergeOffices(
        runs
          .filter((r) => states[r.id])
          .map((r) => {
            const tag = tagFor(r, runs.length > 1);
            return tag === undefined ? { state: states[r.id]! } : { state: states[r.id]!, tag };
          }),
      ),
    [runs, states, tagFor],
  );
}
