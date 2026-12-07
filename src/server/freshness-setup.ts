import { checkBranchFreshness } from "../core/git/branch-freshness.js";
import { FRESHNESS_DEFAULTS } from "../core/git/branch-freshness-types.js";
import { resolveRef } from "../core/git/git.js";
import { FreshnessWatcher } from "../core/queue/freshness-watcher.js";
import type { RunManager } from "../core/run/run-manager.js";

/** Builds the freshness watcher for queued "đã commit" branches; starts the timer only when intervalMs > 0. */
export function setupFreshnessWatcher(manager: RunManager, intervalMs: number): FreshnessWatcher {
  const store = manager.store;
  const watcher = new FreshnessWatcher(
    {
      now: () => Date.now(),
      projects: () => store.listProjects().filter((p) => !!p.repo_path).map((p) => p.name),
      resolveBase: (project) => {
        const rec = store.getProject(project);
        if (!rec?.repo_path) return null;
        const base = rec.base_branch || "main";
        const baseSha = resolveRef(rec.repo_path, base);
        return baseSha ? { repoPath: rec.repo_path, base, baseSha } : null;
      },
      candidates: (project) => {
        const repoPath = store.getProject(project)?.repo_path;
        if (!repoPath) return [];
        return manager.queue
          .list(project)
          .filter((c) => c.status === "đã commit" && !!c.branch)
          .map((c) => ({
            id: c.id,
            branch: c.branch as string,
            branchSha: resolveRef(repoPath, "refs/heads/" + c.branch),
            freshness: c.freshness ?? null,
          }));
      },
      check: checkBranchFreshness,
      save: (project, id, f) => manager.queue.setFreshness(project, id, f),
    },
    { ...FRESHNESS_DEFAULTS, log: (msg) => console.warn(msg) },
  );
  if (intervalMs > 0) watcher.start(intervalMs);
  return watcher;
}
