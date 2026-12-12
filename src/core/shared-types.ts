/** Types shared by the server and the UI. No imports, so the UI project can read this file without Node types. */

/** A scheduled "resume after the subscription quota resets" appointment (kept in RAM only). */
export interface QuotaResumeRecord {
  runId: string;
  kind: "run" | "queue";
  project: string | null;
  status: "pending" | "fired" | "cancelled" | "error";
  /** ISO timestamp. */
  resumeAt: string;
  reason: string;
  /** Position in the chain of quota resumes (1 = first appointment). */
  attempt?: number;
  error?: string;
}

export interface PublicConnection {
  id: string;
  name: string;
  baseUrl: string;
  path: string;
  hasToken: boolean;
  createdAt: number;
}

export interface Employee {
  id: string;
  name: string;
  department: string | null;
  paused: boolean;
  /** false = the job has no queue to count yet ("chưa nối"). */
  queueKnown: boolean;
  counts: { pending: number; processing: number; failed: number; done: number } | null;
  waitingLock: boolean;
  lastFinishedAt: string | null;
  avgSeconds: number | null;
  failedRate: number | null;
}

export interface StaffSnapshot {
  generatedAt: string | null;
  employees: Employee[];
}

/** Detail of one employee (optional API extension: GET {path}/{id}/ket-qua): generic sections the app can draw. */
export type ResultSection =
  | { type: "cards"; title: string; items: { label: string; value: string }[] }
  | { type: "table"; title: string; columns: string[]; rows: string[][]; pageSize: number; filterable: boolean }
  | { type: "list"; title: string; items: string[] }
  | { type: "text"; title: string; text: string };

export interface EmployeeResult {
  id: string;
  title: string;
  generatedAt: string | null;
  source: string | null;
  sections: ResultSection[];
}

export type EmployeeResultResult = ({ ok: true; fetchedAt: number } & EmployeeResult) | { ok: false; error: string; status?: number };

export type StaffResult = ({ ok: true; fetchedAt: number } & StaffSnapshot) | { ok: false; error: string; status?: number };

export interface TemplateInfo {
  id: "web" | "api" | "api-axum" | "script" | "cli" | "lib" | "blank";
  title: string;
  summary: string;
  /** When to choose it (Vietnamese, shown in the form). */
  whenToUse: string;
}

/** A programming language a new environment can be scaffolded in; `installed` is filled by the server (GET /api/scaffold). */
export interface LanguageInfo {
  id: "node" | "typescript" | "python" | "csharp" | "go" | "rust" | "java" | "php" | "html";
  title: string;
  /** Templates this language can scaffold. */
  templates: TemplateInfo["id"][];
  /** Command that must exist on this machine to run the skeleton; null when nothing needs installing. */
  tool: string | null;
  installed?: boolean;
}

export interface TailscaleInfo {
  installed: boolean;
  running: boolean;
  /** This machine's tailnet name without the trailing dot, e.g. desktop-x.tail1234.ts.net. */
  dnsName: string | null;
}

export interface PhoneInfo extends TailscaleInfo {
  port: number;
  /** `https://<dnsName>` or null. */
  origin: string | null;
  /** `tailscale serve` already maps this app port. */
  serving: boolean;
  /** The origin is accepted by the server (Origin/Host checks). */
  allowed: boolean;
  /** Address to open on the phone, token included in the fragment (never sent to a server by the browser). */
  link: string | null;
}

export type CliProviderId = "claude";

export type ModelTier = "light" | "balanced" | "strong";

export interface CliModelChoice {
  id: string;
  label: string;
  tier?: ModelTier;
}

export interface CliAccountPublic {
  id: string;
  label: string;
  provider: CliProviderId;
  /** Isolated profile directory (e.g. CLAUDE_CONFIG_DIR); null = OS default profile. */
  configDir: string | null;
  binaryPath: string | null;
  defaultModel: string | null;
  enabled: boolean;
  isDefault: boolean;
  priority: number;
  createdAt: number;
}

export interface CliAccountRuntimeStatus {
  accountId: string;
  provider: CliProviderId;
  installed: boolean;
  binaryPath: string | null;
  version: string | null;
  loggedIn: boolean;
  authMethod: string;
  email?: string;
  subscriptionType?: string;
  orgName?: string;
  error?: string;
  checkedAt: number;
  models: CliModelChoice[];
  cooldownUntil: number | null;
}

/** Per-role account/model assignment for controller-orchestrated flows (Level B) and phased coding (Level D). */
export interface RoleAccountAssignment {
  accountId?: string | null;
  model?: string | null;
}

export type RoleAccountMap = Record<string, RoleAccountAssignment>;

export interface CliAccountsSettings {
  /** Automatically pick the next non-cooling-down enabled account when the chosen one hits its rate limit. */
  autoFailover?: boolean;
  /** Allow automatic failover across different CLI providers (e.g. another Claude account). Default false. */
  crossProviderFailover?: boolean;
}

// ---- Permission requests (grants a finished run was denied; shown in the notices card)
/** dir = add a read-only extra directory; command = add a Bash(...) prefix; make-coding = a research command that needs Bash. */
export type PermissionKind = "dir" | "command" | "make-coding";
export type PermissionStatus = "pending" | "approved" | "dismissed";

export interface PermissionDraft {
  kind: PermissionKind;
  /** dir: absolute path with "/"; command: the `Bash(...)` rule; make-coding: empty. */
  value: string;
  tool: string;
  /** Short human-readable evidence (the denied command or path). */
  detail: string;
}

export interface PermissionRequest extends PermissionDraft {
  id: string;
  project: string;
  runId: string;
  /** Queue command that ran, when known (retried after the grant). */
  commandId: string | null;
  status: PermissionStatus;
  createdAt: number;
  updatedAt: number;
}
