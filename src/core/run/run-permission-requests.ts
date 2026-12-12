import fs from "node:fs";
import { PermissionRequestStore, suggestPermissions, type PermissionRequest } from "./permission-requests.js";
import { validateAllowedCommand } from "./permissions.js";
import type { Grants } from "./grants.js";
import type { RunHost } from "./run-host.js";

type Host = Pick<RunHost, "config" | "store" | "queue" | "getGrants" | "flushEvents">;

export class PermissionRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/**
 * Turns the permission denials of a finished run into pending requests (the UI bell) and applies an approved one:
 * the grant goes into the environment, then a failed queue command is put back to "đã duyệt" so it runs again.
 */
export class RunPermissionRequests {
  readonly store: PermissionRequestStore;

  constructor(
    private readonly host: Host,
    private readonly setGrants: (project: string, grants: Grants) => unknown,
  ) {
    this.store = new PermissionRequestStore(host.config.dataDir ?? "");
  }

  /** Bash rules that can never be granted: the deny-settings file plus the coding disallowed list. */
  private denyRules(): string[] {
    const coding = this.host.config.defaults.coding;
    const rules = (coding.disallowedTools ?? []).filter((t) => t.startsWith("Bash("));
    try {
      const j = JSON.parse(fs.readFileSync(coding.settingsFile ?? "", "utf8")) as { permissions?: { deny?: unknown } };
      const deny = j.permissions?.deny;
      if (Array.isArray(deny)) rules.push(...deny.filter((d): d is string => typeof d === "string"));
    } catch {
      /* no deny file: only the built-in list applies */
    }
    return rules;
  }

  /** Called when a run ends. Never throws: it must not affect the run. */
  collect(runId: string): PermissionRequest[] {
    try {
      this.host.flushEvents(runId);
      const run = this.host.store.getRun(runId);
      if (!run) return [];
      const cmd = this.host.queue.list(run.project).find((c) => c.runId === runId);
      const drafts = suggestPermissions(this.host.store.getEvents(runId), { research: cmd?.kind === "research", denyRules: this.denyRules() });
      return drafts
        .filter((d) => d.kind !== "make-coding" || cmd)
        .map((d) => this.store.add({ ...d, project: run.project, runId, commandId: cmd?.id ?? null }));
    } catch {
      return [];
    }
  }

  list(): PermissionRequest[] {
    return this.store.list("pending");
  }

  dismiss(id: string): PermissionRequest {
    const r = this.store.resolve(id, "dismissed");
    if (!r) throw new PermissionRequestError("Không tìm thấy yêu cầu cấp quyền.", 404);
    return r;
  }

  /** Apply the grant, mark the request approved and re-queue its failed command. Returns the request and whether a command was re-queued. */
  approve(id: string): { request: PermissionRequest; requeued: boolean } {
    const req = this.store.get(id);
    if (!req) throw new PermissionRequestError("Không tìm thấy yêu cầu cấp quyền.", 404);
    if (req.status !== "pending") throw new PermissionRequestError("Yêu cầu này đã được xử lý.", 409);
    try {
      this.apply(req);
    } catch (e) {
      if (e instanceof PermissionRequestError) throw e;
      throw new PermissionRequestError(e instanceof Error ? e.message : String(e), 400);
    }
    let requeued = false;
    if (req.commandId) {
      const cmd = this.host.queue.list(req.project).find((c) => c.id === req.commandId);
      if (cmd?.status === "lỗi") {
        this.host.queue.transition(req.project, cmd.id, "đã duyệt");
        requeued = true;
      }
    }
    return { request: this.store.resolve(id, "approved")!, requeued };
  }

  private apply(req: PermissionRequest): void {
    if (req.kind === "dir") {
      const g = this.host.getGrants(req.project).grants;
      if (g.extraDirs.some((d) => d.path.replace(/\\/g, "/") === req.value)) return;
      this.setGrants(req.project, { ...g, extraDirs: [...g.extraDirs, { path: req.value, write: false }] });
    } else if (req.kind === "command") {
      const bad = validateAllowedCommand(req.value);
      if (bad) throw new PermissionRequestError(bad, 400);
      const p = this.host.store.getProject(req.project);
      if (!p) throw new PermissionRequestError("Không tìm thấy môi trường.", 404);
      if (p.allowed_commands.includes(req.value)) return;
      const { created_at: _created, ...rest } = p;
      this.host.store.upsertProject({ ...rest, allowed_commands: [...p.allowed_commands, req.value] });
    } else {
      if (!req.commandId) throw new PermissionRequestError("Yêu cầu không gắn với lệnh nào trong hàng đợi.", 400);
      this.host.queue.setKind(req.project, req.commandId, "coding");
    }
  }
}
