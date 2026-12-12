/**
 * Permission requests: when a run is denied a tool, work out the narrowest grant that would have allowed it and keep it
 * as a pending request the user can approve in the UI (bell). Pure suggestion logic + a small JSON-file store.
 * Hard-denied commands (config/deny-settings.json) and write access are never offered.
 */
import fs from "node:fs";
import path from "node:path";
import type { StoredEvent } from "./events.js";
import { validateExtraDir } from "./grants.js";
import { validateAllowedCommand } from "./permissions.js";
import type { PermissionDraft, PermissionKind, PermissionRequest, PermissionStatus } from "../shared-types.js";

export type { PermissionDraft, PermissionKind, PermissionRequest, PermissionStatus };

const FILE_TOOLS = new Set(["Read", "Glob", "Grep"]);
const RISKY_HEADS = new Set(["rm", "del", "rmdir", "rd", "erase", "format", "shutdown", "sudo", "su", "chmod", "chown", "reg", "taskkill", "kill", "remove-item", "mklink"]);
const DENIED_CMD_RE = /Bash with command ([\s\S]+?) has been denied/;
const GLOB_CHARS = /[*?[{]/;

function globToRegExp(glob: string): RegExp {
  return new RegExp("^" + glob.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
}

/** True when the command matches one of the `Bash(<glob>)` deny rules. */
function isHardDenied(command: string, denyRules: string[]): boolean {
  const c = command.trim();
  return denyRules.some((r) => {
    const m = /^Bash\((.+)\)$/.exec(r);
    return m ? globToRegExp(m[1]!).test(c) : false;
  });
}

function commandRule(raw: string, denyRules: string[]): string | null {
  const cmd = raw.trim().replace(/\s+2>&1\s*$/, "");
  if (!cmd || /[;|&`<>$\n]/.test(cmd)) return null;
  if (isHardDenied(cmd, denyRules)) return null;
  const tokens = cmd.split(/\s+/);
  const head = tokens[0]!;
  if (/[\\/]/.test(head) || RISKY_HEADS.has(head.toLowerCase())) return null;
  let rule: string;
  if (head === "git") {
    if (!tokens[1] || !/^[a-z][a-z-]*$/.test(tokens[1])) return null;
    rule = `Bash(git ${tokens[1]}*)`;
  } else rule = `Bash(${head} *)`;
  return validateAllowedCommand(rule) === null ? rule : null;
}

function dirOf(slashed: string): string {
  const i = slashed.lastIndexOf("/");
  return i > 0 ? slashed.slice(0, i) : "";
}

/** Directory a denied Read/Glob/Grep call was after, from the tool input; null when it cannot be told safely. */
function dirFromInput(tool: string, input: unknown): string | null {
  if (typeof input !== "object" || input === null) return null;
  const o = input as Record<string, unknown>;
  const str = (k: string): string => (typeof o[k] === "string" ? (o[k] as string).replace(/\\/g, "/") : "");
  let dir: string;
  if (tool === "Read") dir = dirOf(str("file_path"));
  else {
    const given = str("path") || str("pattern");
    const cut = given.search(GLOB_CHARS);
    if (cut < 0) dir = given;
    else {
      const head = given.slice(0, cut);
      dir = head.endsWith("/") ? head : dirOf(head);
    }
  }
  dir = dir.replace(/\/+$/, "");
  return dir && validateExtraDir(dir) === null ? dir : null;
}

/** Actionable grants for the denials found in a run's events (oldest first, one per distinct grant). */
export function suggestPermissions(events: StoredEvent[], opts: { research: boolean; denyRules: string[] }): PermissionDraft[] {
  const out: PermissionDraft[] = [];
  const seen = new Set<string>();
  const add = (d: PermissionDraft) => {
    const key = `${d.kind}|${d.value}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(d);
  };
  const lastUse = new Map<string, unknown>();
  for (const { event } of events) {
    if (event.type === "tool.use") {
      lastUse.set(event.tool, event.input);
      continue;
    }
    if (event.type !== "permission.denied") continue;
    if (event.tool === "Bash") {
      const cmd = DENIED_CMD_RE.exec(event.reason)?.[1];
      if (!cmd) continue;
      const rule = commandRule(cmd, opts.denyRules);
      if (!rule) continue;
      const detail = cmd.trim().slice(0, 200);
      // Research runs never get Bash: the fix is to run the command as a coding command, not to widen allowed_commands.
      add(opts.research ? { kind: "make-coding", value: "", tool: "Bash", detail } : { kind: "command", value: rule, tool: "Bash", detail });
    } else if (FILE_TOOLS.has(event.tool)) {
      const dir = dirFromInput(event.tool, lastUse.get(event.tool));
      if (dir) add({ kind: "dir", value: dir, tool: event.tool, detail: dir });
    }
  }
  return out;
}

interface StoreFile { version: 1; items: PermissionRequest[] }
const MAX_ITEMS = 200;

/** JSON file `<dir>/permission-requests.json`; read fresh each call so a restart or a second process sees the same list. */
export class PermissionRequestStore {
  constructor(readonly dir: string) {}

  private get file(): string {
    return path.join(this.dir, "permission-requests.json");
  }

  private load(): StoreFile {
    try {
      const p = JSON.parse(fs.readFileSync(this.file, "utf8")) as Partial<StoreFile>;
      return { version: 1, items: Array.isArray(p.items) ? p.items : [] };
    } catch {
      return { version: 1, items: [] };
    }
  }

  private save(data: StoreFile): void {
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, this.file);
  }

  /** Add a pending request; an identical pending one (same project, kind, value, command) is refreshed instead. */
  add(input: PermissionDraft & { project: string; runId: string; commandId?: string | null; now?: number }): PermissionRequest {
    const data = this.load();
    const now = input.now ?? Date.now();
    const commandId = input.commandId ?? null;
    const same = data.items.find(
      (i) => i.status === "pending" && i.project === input.project && i.kind === input.kind && i.value === input.value && i.commandId === commandId,
    );
    if (same) {
      same.runId = input.runId;
      same.detail = input.detail;
      same.updatedAt = now;
      this.save(data);
      return same;
    }
    const item: PermissionRequest = {
      id: `pr-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      project: input.project,
      runId: input.runId,
      commandId,
      kind: input.kind,
      value: input.value,
      tool: input.tool,
      detail: input.detail,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };
    data.items.push(item);
    // Keep the file small: drop the oldest resolved items first.
    while (data.items.length > MAX_ITEMS) {
      const i = data.items.findIndex((x) => x.status !== "pending");
      data.items.splice(i < 0 ? 0 : i, 1);
    }
    this.save(data);
    return item;
  }

  list(status?: PermissionStatus): PermissionRequest[] {
    const items = this.load().items;
    return status ? items.filter((i) => i.status === status) : items;
  }

  get(id: string): PermissionRequest | null {
    return this.load().items.find((i) => i.id === id) ?? null;
  }

  resolve(id: string, status: Exclude<PermissionStatus, "pending">, now = Date.now()): PermissionRequest | null {
    const data = this.load();
    const item = data.items.find((i) => i.id === id);
    if (!item) return null;
    item.status = status;
    item.updatedAt = now;
    this.save(data);
    return item;
  }
}
