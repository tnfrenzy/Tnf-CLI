import { FRESHNESS_DEFAULTS, type FreshnessWatcherDeps } from "../git/branch-freshness-types.js";

type Options = Partial<typeof FRESHNESS_DEFAULTS> & { log?: (msg: string) => void };

interface Job {
  project: string;
  id: string;
  branch: string;
  repoPath: string;
  base: string;
  hadFreshness: boolean;
}

/** Periodically re-checks branch freshness of queue candidates; all I/O goes through injected deps. */
export class FreshnessWatcher {
  private readonly cfg: typeof FRESHNESS_DEFAULTS;
  private readonly log: (msg: string) => void;
  private readonly state = new Map<string, { lastCheckAt: number; lastBaseSha: string }>();
  private busy = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly deps: FreshnessWatcherDeps,
    opts: Options = {},
  ) {
    const { log, ...rest } = opts;
    this.cfg = { ...FRESHNESS_DEFAULTS, ...rest };
    this.log = log ?? (() => {});
  }

  async tick(): Promise<{ checked: number; skipped: number }> {
    if (this.busy) return { checked: 0, skipped: 0 };
    this.busy = true;
    try {
      let checked = 0;
      let skipped = 0;
      const jobs: Job[] = [];
      const processed: { project: string; baseSha: string }[] = [];
      for (const project of this.deps.projects()) {
        await Promise.resolve();
        const base = this.deps.resolveBase(project);
        if (!base) continue;
        const now = this.deps.now();
        const prev = this.state.get(project);
        if (prev && now - prev.lastCheckAt < this.cfg.minGapMs && prev.lastBaseSha === base.baseSha) {
          skipped++;
          continue;
        }
        processed.push({ project, baseSha: base.baseSha });
        for (const c of this.deps.candidates(project)) {
          const f = c.freshness;
          // A null branchSha never forces a re-check (otherwise it would re-check every tick).
          const stale =
            f === null ||
            f.baseSha !== base.baseSha ||
            (c.branchSha !== null && f.branchSha !== c.branchSha) ||
            now - f.checkedAt > this.cfg.maxAgeMs;
          if (stale) {
            jobs.push({ project, id: c.id, branch: c.branch, repoPath: base.repoPath, base: base.base, hadFreshness: f !== null });
          }
        }
      }

      // Candidates without freshness first (stable sort keeps project order otherwise).
      jobs.sort((a, b) => Number(a.hadFreshness) - Number(b.hadFreshness));
      const run = jobs.slice(0, this.cfg.maxPerTick);
      const truncated = new Set(jobs.slice(this.cfg.maxPerTick).map((j) => j.project));

      for (const j of run) {
        try {
          const f = this.deps.check({ repoPath: j.repoPath, base: j.base, branch: j.branch });
          this.deps.save(j.project, j.id, f);
        } catch (err) {
          this.log(`freshness check failed for ${j.project}/${j.id}: ${err instanceof Error ? err.message : String(err)}`);
        }
        checked++;
        await Promise.resolve();
      }

      const at = this.deps.now();
      for (const p of processed) {
        // Keep the old lastCheckAt when work was cut off so minGap does not delay the leftovers.
        const lastCheckAt = truncated.has(p.project) ? (this.state.get(p.project)?.lastCheckAt ?? Number.NEGATIVE_INFINITY) : at;
        this.state.set(p.project, { lastCheckAt, lastBaseSha: p.baseSha });
      }
      return { checked, skipped };
    } finally {
      this.busy = false;
    }
  }

  start(intervalMs: number = this.cfg.intervalMs): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, intervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
