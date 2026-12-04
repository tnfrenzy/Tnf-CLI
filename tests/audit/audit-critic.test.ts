import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyAuditVerdicts, buildAuditCriticPrompt, dropDismissed, parseAuditVerdicts, runAuditCritic } from "../../src/core/audit/audit-critic.js";
import { AuditStore } from "../../src/core/audit/audit-store.js";
import { renderReport } from "../../src/core/audit/audit-report.js";
import type { AuditFinding, AuditReport } from "../../src/core/audit/audit-types.js";
import type { ControllerConfig } from "../../src/core/app/config.js";

const fence = (o: unknown) => "```json\n" + JSON.stringify(o) + "\n```";
const finding = (id: string, files: string[], over: Partial<AuditFinding> = {}): AuditFinding => ({
  id, category: "duplicate", tier: "medium", confidence: "high", mode: "cleanup", title: `Trùng ${id}`, detail: "d", files, evidence: ["e1"], ...over,
});
const report = (findings: AuditFinding[]): AuditReport => ({
  id: "20261203-100000", project: "p", createdAt: Date.UTC(2026, 11, 3), repoPath: "x", modes: ["cleanup"],
  facts: { scripts: [], verify: null, docFiles: [], trackedFiles: 3, textFilesRead: 3, notes: [] }, findings, skipped: [],
});

describe("audit critic: pure parts", () => {
  it("the prompt lists every finding as untrusted data with files and evidence", () => {
    const p = buildAuditCriticPrompt(report([finding("duplicate-1", ["a.ts", "b.ts"])]));
    expect(p).toContain("<<<FINDINGS");
    expect(p).toContain("duplicate-1");
    expect(p).toContain("a.ts, b.ts");
    expect(p).toContain("không tin cậy");
  });

  it("parses verdicts, drops malformed entries and reports garbage", () => {
    const ok = parseAuditVerdicts("blah\n" + fence({ verdicts: [{ id: "x-1", verdict: "dismiss", reason: " có chủ ý " }, { id: "x-2", verdict: "maybe" }, { verdict: "keep" }, { id: "x-3", verdict: "keep", reason: "" }] }));
    expect(ok).toEqual({ ok: true, verdicts: [{ id: "x-1", verdict: "dismiss", reason: "có chủ ý" }, { id: "x-3", verdict: "keep", reason: "" }] });
    expect(parseAuditVerdicts("không có json").ok).toBe(false);
    expect(parseAuditVerdicts(fence({ nope: 1 })).ok).toBe(false);
  });

  it("removes only dismissals that come with a reason; unknown ids and keeps change nothing", () => {
    const r = report([finding("duplicate-1", ["a.ts"]), finding("duplicate-2", ["b.ts"]), finding("duplicate-3", ["c.ts"])]);
    const out = applyAuditVerdicts(r, [
      { id: "duplicate-1", verdict: "dismiss", reason: "bản sao chủ ý (presentation.ts:225)" },
      { id: "duplicate-2", verdict: "dismiss", reason: "" },
      { id: "nope-9", verdict: "dismiss", reason: "x" },
      { id: "duplicate-3", verdict: "keep", reason: "" },
    ]);
    expect(out.report.findings.map((f) => f.id)).toEqual(["duplicate-2", "duplicate-3"]);
    expect(out.dismissed).toHaveLength(1);
    expect(out.dismissed[0]!.key).toBe("duplicate|a.ts");
  });

  it("a remembered dismissal drops the same finding in the next scan even when its id changed", () => {
    const next = [finding("duplicate-7", ["a.ts"]), finding("duplicate-8", ["z.ts"])];
    const r = dropDismissed(next, { "duplicate|a.ts": { title: "t", reason: "r", at: 1 } });
    expect(r.kept.map((f) => f.id)).toEqual(["duplicate-8"]);
    expect(r.dropped).toBe(1);
  });

  it("the markdown report has a critic section with the removed items and their reasons", () => {
    const r = { ...report([finding("duplicate-2", ["b.ts"])]), critic: { ran: true, runId: "r1", dismissed: [{ id: "duplicate-1", title: "Trùng duplicate-1", reason: "bản sao chủ ý" }], alreadyDismissed: 2 } };
    const md = renderReport(r);
    expect(md).toContain("## Phản biện báo cáo");
    expect(md).toContain("loại 1");
    expect(md).toContain("bản sao chủ ý");
    expect(md).toContain("2 phát hiện đã bị loại ở các lần phản biện trước");
  });
});

describe("runAuditCritic + store", () => {
  let dir: string;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-audit-critic-")); });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cfg = {} as unknown as ControllerConfig;

  it("starts one read-only run (no write tools) and returns the verdicts", async () => {
    const inputs: Array<{ readOnly: { allowedTools: string[] } }> = [];
    const manager = {
      startRun: async (i: { readOnly: { allowedTools: string[] } }) => { inputs.push(i); return { id: "r1" }; },
      waitFor: async () => ({ status: "done", result_text: fence({ verdicts: [{ id: "duplicate-1", verdict: "dismiss", reason: "chủ ý" }] }), cost_usd_est: 0.2 }),
    };
    const r = await runAuditCritic({ config: cfg, manager: manager as never }, report([finding("duplicate-1", ["a.ts"])]), dir);
    expect(r.ok).toBe(true);
    expect(inputs).toHaveLength(1);
    for (const t of inputs[0]!.readOnly.allowedTools) expect(t).not.toMatch(/^(Bash|Edit|Write|Agent)/);
  });

  it("a failed or unreadable critic never throws: ok false with a note", async () => {
    const bad = { startRun: async () => ({ id: "r" }), waitFor: async () => ({ status: "done", result_text: "không có json" }) };
    const r = await runAuditCritic({ config: cfg, manager: bad as never }, report([finding("duplicate-1", ["a.ts"])]), dir);
    expect(r.ok).toBe(false);
    const boom = { startRun: async () => { throw new Error("hết hạn mức"); }, waitFor: async () => null };
    const r2 = await runAuditCritic({ config: cfg, manager: boom as never }, report([finding("duplicate-1", ["a.ts"])]), dir);
    expect(r2.ok === false && r2.note).toMatch(/hết hạn mức/);
  });

  it("the store remembers dismissals across instances", () => {
    new AuditStore(dir).addDismissed("p", [{ key: "duplicate|a.ts", title: "t", reason: "r", at: 5 }]);
    expect(Object.keys(new AuditStore(dir).getDismissed("p"))).toEqual(["duplicate|a.ts"]);
  });
});
