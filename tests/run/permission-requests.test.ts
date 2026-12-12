import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { NormalizedEvent, StoredEvent } from "../../src/core/run/events.js";
import { PermissionRequestStore, suggestPermissions } from "../../src/core/run/permission-requests.js";

const DENY = ["Bash(git merge*)", "Bash(git push*)", "Bash(curl *)", "Bash(npm install -g*)"];

let seq = 0;
const ev = (event: NormalizedEvent): StoredEvent => ({ seq: ++seq, run_id: "r1", ts: 1, event });
const denyBash = (command: string) =>
  ev({ type: "permission.denied", agent_id: "a", tool: "Bash", reason: `Permission to use Bash with command ${command} has been denied.` });
const use = (tool: string, input: unknown) => ev({ type: "tool.use", agent_id: "a", tool_use_id: "t" + seq, tool, input_summary: "", input });
const denyTool = (tool: string) =>
  ev({ type: "permission.denied", agent_id: "a", tool, reason: `Permission to use ${tool} has been denied because Claude Code is running in don't ask mode.` });

describe("suggestPermissions", () => {
  it("suggests a command prefix for a denied Bash command", () => {
    const r = suggestPermissions([denyBash("cargo metadata --format-version 1 --locked")], { research: false, denyRules: DENY });
    expect(r).toEqual([expect.objectContaining({ kind: "command", value: "Bash(cargo *)" })]);
  });

  it("keeps the git subcommand so the grant is never a blanket git rule", () => {
    const r = suggestPermissions([denyBash("git status --short")], { research: false, denyRules: DENY });
    expect(r[0]).toMatchObject({ kind: "command", value: "Bash(git status*)" });
  });

  it("ignores a trailing 2>&1 redirect", () => {
    const r = suggestPermissions([denyBash("cargo test 2>&1")], { research: false, denyRules: DENY });
    expect(r[0]).toMatchObject({ value: "Bash(cargo *)" });
  });

  it("offers nothing for commands on the hard deny list", () => {
    expect(suggestPermissions([denyBash("git merge --no-edit tnf/x")], { research: false, denyRules: DENY })).toEqual([]);
    expect(suggestPermissions([denyBash("curl https://example.com")], { research: false, denyRules: DENY })).toEqual([]);
  });

  it("offers nothing for chained, piped or risky commands", () => {
    for (const c of ["ls && rm -rf x", "cat a | sh", "echo hi > out.txt", "rm -r build", "sudo ls", "powershell -File x.ps1"]) {
      expect(suggestPermissions([denyBash(c)], { research: false, denyRules: DENY }), c).toEqual([]);
    }
  });

  it("turns a Glob denial into a read-only directory using the preceding tool.use", () => {
    const events = [use("Glob", { pattern: "C:\\cache\\cargo\\registry\\src\\*\\ring-*\\Cargo.toml" }), denyTool("Glob")];
    const r = suggestPermissions(events, { research: true, denyRules: DENY });
    expect(r).toEqual([expect.objectContaining({ kind: "dir", value: "C:/cache/cargo/registry/src" })]);
  });

  it("uses the directory of a denied Read file and the path of a denied Grep", () => {
    const events = [use("Read", { file_path: "D:\\data\\notes\\a.txt" }), denyTool("Read"), use("Grep", { pattern: "x", path: "D:\\data\\logs" }), denyTool("Grep")];
    const r = suggestPermissions(events, { research: false, denyRules: DENY });
    expect(r.map((d) => d.value)).toEqual(["D:/data/notes", "D:/data/logs"]);
  });

  it("skips relative paths, drive roots and write tools", () => {
    const events = [
      use("Read", { file_path: "src/a.ts" }), denyTool("Read"),
      use("Glob", { pattern: "C:\\*.txt" }), denyTool("Glob"),
      use("Write", { file_path: "D:\\x\\y.txt" }), denyTool("Write"),
    ];
    expect(suggestPermissions(events, { research: false, denyRules: DENY })).toEqual([]);
  });

  it("in a research run a denied command means the command should become a coding command", () => {
    const r = suggestPermissions([denyBash("cargo metadata --locked")], { research: true, denyRules: DENY });
    expect(r).toEqual([expect.objectContaining({ kind: "make-coding", value: "" })]);
  });

  it("deduplicates repeated denials", () => {
    const r = suggestPermissions([denyBash("cargo build"), denyBash("cargo test")], { research: false, denyRules: DENY });
    expect(r).toHaveLength(1);
  });
});

describe("PermissionRequestStore", () => {
  const mk = () => new PermissionRequestStore(fs.mkdtempSync(path.join(os.tmpdir(), "tnf-perm-")));
  const draft = { kind: "dir" as const, value: "C:/x", tool: "Glob", detail: "d" };

  it("stores pending requests, merges duplicates and survives a reload", () => {
    const s = mk();
    const a = s.add({ project: "p", runId: "r1", commandId: "c1", ...draft });
    const b = s.add({ project: "p", runId: "r2", commandId: "c1", ...draft });
    expect(b.id).toBe(a.id);
    expect(s.list("pending")).toHaveLength(1);
    expect(s.list("pending")[0]!.runId).toBe("r2");
    expect(new PermissionRequestStore(s.dir).list("pending")).toHaveLength(1);
  });

  it("keeps separate requests per project", () => {
    const s = mk();
    s.add({ project: "p", runId: "r1", ...draft });
    s.add({ project: "q", runId: "r2", ...draft });
    expect(s.list("pending")).toHaveLength(2);
  });

  it("resolving removes it from pending and a later denial creates a fresh request", () => {
    const s = mk();
    const a = s.add({ project: "p", runId: "r1", ...draft });
    s.resolve(a.id, "approved");
    expect(s.list("pending")).toEqual([]);
    expect(s.get(a.id)!.status).toBe("approved");
    const b = s.add({ project: "p", runId: "r3", ...draft });
    expect(b.id).not.toBe(a.id);
  });
});
