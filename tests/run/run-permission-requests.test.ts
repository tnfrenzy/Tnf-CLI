import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { StoredEvent } from "../../src/core/run/events.js";
import { sanitizeGrants, type Grants } from "../../src/core/run/grants.js";
import { PermissionRequestError, RunPermissionRequests } from "../../src/core/run/run-permission-requests.js";

function setup(opts: { kind?: "coding" | "research"; status?: string; events: StoredEvent[] | ((target: string) => StoredEvent[]) }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-prr-"));
  const target = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-prr-dir-"));
  const calls = { setGrants: [] as Grants[], upsert: [] as { allowed_commands: string[] }[], kind: [] as string[], transition: [] as string[] };
  const events = typeof opts.events === "function" ? opts.events(target) : opts.events;
  const cmd = { id: "c1", runId: "r1", kind: opts.kind ?? "coding", status: opts.status ?? "lỗi" };
  const host = {
    config: { dataDir: dir, defaults: { coding: { disallowedTools: ["Bash(git push*)"], settingsFile: "" } } },
    store: {
      getRun: () => ({ id: "r1", project: "p" }),
      getEvents: () => events,
      getProject: () => ({ name: "p", repo_path: "D:/r", base_branch: "main", allowed_commands: ["Bash(npm *)"], created_at: 1 }),
      upsertProject: (x: { allowed_commands: string[] }) => void calls.upsert.push(x),
    },
    queue: {
      list: () => [cmd],
      setKind: (_p: string, _id: string, k: string) => void calls.kind.push(k),
      transition: (_p: string, id: string, to: string) => void calls.transition.push(`${id}:${to}`),
    },
    getGrants: () => ({ grants: sanitizeGrants({}), source: "builtin" as const }),
    flushEvents: () => undefined,
  };
  const prr = new RunPermissionRequests(host as never, (_p, g) => void calls.setGrants.push(g));
  return { prr, calls, target };
}

const ev = (event: StoredEvent["event"], seq: number): StoredEvent => ({ seq, run_id: "r1", ts: 1, event });
const denied = (cmd: string) => ev({ type: "permission.denied", agent_id: "a", tool: "Bash", reason: `Permission to use Bash with command ${cmd} has been denied.` }, 1);

describe("RunPermissionRequests", () => {
  it("collects a command request and approving it adds the rule and re-queues the failed command", () => {
    const { prr, calls } = setup({ events: [denied("cargo metadata --locked")] });
    const [req] = prr.collect("r1");
    expect(req).toMatchObject({ project: "p", commandId: "c1", kind: "command", value: "Bash(cargo *)" });
    expect(prr.list()).toHaveLength(1);
    const r = prr.approve(req!.id);
    expect(r.requeued).toBe(true);
    expect(calls.upsert[0]!.allowed_commands).toEqual(["Bash(npm *)", "Bash(cargo *)"]);
    expect(calls.transition).toEqual(["c1:đã duyệt"]);
    expect(prr.list()).toEqual([]);
    expect(() => prr.approve(req!.id)).toThrow(PermissionRequestError);
  });

  it("a research command that needs Bash becomes a coding command when approved", () => {
    const { prr, calls } = setup({ kind: "research", events: [denied("cargo metadata")] });
    const [req] = prr.collect("r1");
    expect(req!.kind).toBe("make-coding");
    prr.approve(req!.id);
    expect(calls.kind).toEqual(["coding"]);
    expect(calls.transition).toEqual(["c1:đã duyệt"]);
  });

  it("approving a directory request adds a read-only extra dir to the environment grants", () => {
    const { prr, calls, target } = setup({
      events: (target) => [
        ev({ type: "tool.use", agent_id: "a", tool_use_id: "t", tool: "Read", input_summary: "", input: { file_path: path.join(target, "a.txt") } }, 1),
        ev({ type: "permission.denied", agent_id: "a", tool: "Read", reason: "denied" }, 2),
      ],
    });
    const [req] = prr.collect("r1");
    expect(req!.kind).toBe("dir");
    prr.approve(req!.id);
    expect(calls.setGrants[0]!.extraDirs).toEqual([{ path: target.replace(/\\/g, "/"), write: false }]);
  });

  it("dismiss closes a request without changing anything, hard-denied commands make none", () => {
    const { prr, calls } = setup({ events: [denied("cargo build"), denied("git push origin main")] });
    const reqs = prr.collect("r1");
    expect(reqs).toHaveLength(1);
    prr.dismiss(reqs[0]!.id);
    expect(prr.list()).toEqual([]);
    expect(calls.upsert).toEqual([]);
  });
});
