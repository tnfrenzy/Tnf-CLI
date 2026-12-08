import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { checkDbIntegrity, readDbSchemaVersion, snapshotDb } from "../../src/core/app/backup-snapshot.js";
import { DB_SCHEMA_VERSION } from "../../src/core/app/backup-types.js";
import { RunStore } from "../../src/core/run/run-store.js";

const dirs: string[] = [];
function tmp(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-snap-"));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function columns(dbPath: string, table: string): string[] {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    return (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((c) => c.name).sort();
  } finally {
    db.close();
  }
}

describe("backup-snapshot", () => {
  it("snapshots while RunStore is open: data present, version set, integrity ok", () => {
    const dir = tmp();
    const dbPath = path.join(dir, "controller.db");
    const store = new RunStore(dbPath);
    try {
      store.createRun({ id: "r1", status: "running", prompt: "hello", mode: "single", model: null, session_id: null, parent_run_id: null, project: "p", claude_version: null, run_dir: "x" });
      const out = path.join(dir, "snap.db");
      snapshotDb(dbPath, out);
      expect(readDbSchemaVersion(out)).toBe(DB_SCHEMA_VERSION);
      expect(checkDbIntegrity(out)).toMatchObject({ ok: true, message: "ok" });
      const snap = new RunStore(out);
      try {
        expect(snap.getRun("r1")?.prompt).toBe("hello");
      } finally {
        snap.close();
      }
      expect(() => snapshotDb(dbPath, out)).toThrow();
    } finally {
      store.close();
    }
  });

  it("checkDbIntegrity returns ok:false for a garbage file", () => {
    const f = path.join(tmp(), "junk.db");
    fs.writeFileSync(f, Buffer.alloc(4096, 0x41));
    expect(checkDbIntegrity(f).ok).toBe(false);
  });

  // If this fails: a column was added/removed in RunStore. Bump DB_SCHEMA_VERSION and update the snapshots below.
  it("column snapshot is tied to DB_SCHEMA_VERSION", () => {
    const dbPath = path.join(tmp(), "c.db");
    new RunStore(dbPath).close();
    const SNAPSHOTS: Record<number, { runs: string[]; projects: string[] }> = {
      1: {
        runs: ["account_id", "agents_json", "base_sha", "branch", "changed_files", "claude_version", "commits_json", "cost_usd_est", "created_at", "duration_ms", "error", "forked_from_run_id", "id", "kind", "limits_json", "merge_precheck_json", "mode", "model", "num_turns", "parent_run_id", "project", "prompt", "provider", "quota7_end", "quota7_start", "quota_end", "quota_start", "result_text", "run_dir", "session_id", "stall_json", "status", "updated_at", "usage_json", "verdicts_json", "worktree_path"],
        projects: ["account_id", "allowed_commands", "base_branch", "created_at", "grants", "name", "preview", "repo_path", "setup_command", "setup_files", "setup_timeout_sec"],
      },
    };
    expect(SNAPSHOTS[DB_SCHEMA_VERSION]).toBeDefined();
    expect({ runs: columns(dbPath, "runs"), projects: columns(dbPath, "projects") }).toEqual(SNAPSHOTS[DB_SCHEMA_VERSION]);
  });
});
