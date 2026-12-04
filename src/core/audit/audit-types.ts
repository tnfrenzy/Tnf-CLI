/** Types of the repo audit ("Rà Repo"): findings from the mechanical scanners, the report and the plan of queue commands. Pure data. */

export type AuditCategory = "junk" | "duplicate" | "unreferenced" | "unused-dep" | "unused-import" | "doc-path" | "doc-script" | "restructure" | "secret" | "sensitive-file" | "risky-code" | "gitignore-gap";

/** low: safe, verifiable edits (may be applied automatically); medium: needs a human OK; high: plan only. */
export type RiskTier = "low" | "medium" | "high";
export type Confidence = "high" | "medium" | "low";

/** The four groups of work the user can pick in the audit window. */
export type AuditMode = "fix" | "cleanup" | "restructure" | "docs" | "security";
export const AUDIT_MODES: readonly AuditMode[] = ["fix", "cleanup", "restructure", "docs", "security"];

export interface AuditFinding {
  /** Stable inside one report: `<category>-<n>`. */
  id: string;
  category: AuditCategory;
  tier: RiskTier;
  confidence: Confidence;
  mode: AuditMode;
  title: string;
  /** What was found and how to verify it. */
  detail: string;
  files: string[];
  /** Short proofs (file:line or a reference count) the user can check. */
  evidence: string[];
}

export interface RepoFacts {
  scripts: string[];
  /** Command the worktree run uses to check its work (typecheck/test) or null when the repo has none. */
  verify: string | null;
  docFiles: string[];
  trackedFiles: number;
  textFilesRead: number;
  /** Conventions worth knowing (used for the memory suggestions only). */
  notes: string[];
}

/** What the final report records about the critic agent that reviewed the scan (see audit-critic.ts). */
export interface AuditCriticInfo {
  ran: boolean;
  runId?: string;
  costUsd?: number;
  /** Findings the critic removed from this report (also remembered so the next scans skip them). */
  dismissed: Array<{ id: string; title: string; reason: string }>;
  /** Findings dropped before the critic ran because an earlier critic already dismissed them. */
  alreadyDismissed: number;
  /** Why the critic did not run or could not be read (the report then keeps every finding). */
  note?: string;
}

export interface AuditReport {
  id: string;
  project: string;
  createdAt: number;
  repoPath: string;
  modes: AuditMode[];
  facts: RepoFacts;
  findings: AuditFinding[];
  /** Things the scan could not do (too many files, no git...). */
  skipped: string[];
  /** Findings hidden by ignore rules (`.audit-ignore` in the repo plus the list the app keeps). */
  ignored?: number;
  /** Result of the critic agent that reviews the findings before the final report. */
  critic?: AuditCriticInfo;
}

/** Planned work item (one queue command) derived from findings or from a mode. */
export interface PlannedCommand {
  id: string;
  title: string;
  body: string;
  tier: RiskTier;
  mode: AuditMode;
  verify?: string;
  files: string[];
  /** Findings this command handles (empty for mode-wide commands). */
  findingIds: string[];
}

export interface AuditPlan {
  commands: PlannedCommand[];
}
