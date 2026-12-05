import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { matchRunsById, selectRunningRunIds } from "../../ui/src/queue/stallRuns.js";
import { QueueCard, type QueueLabels } from "../../ui/src/components/queue/QueuePanel.js";
import { dicts, I18nContext } from "../../ui/src/i18n.js";

describe("selectRunningRunIds", () => {
  it("keeps only running commands", () => {
    const r = selectRunningRunIds([
      { status: "đang chạy", runId: "a" },
      { status: "đã duyệt", runId: "b" },
      { status: "lỗi", runId: "c" },
    ]);
    expect(r).toEqual(["a"]);
  });
  it("drops null runId", () => {
    expect(selectRunningRunIds([{ status: "đang chạy", runId: null }])).toEqual([]);
  });
  it("dedupes keeping order", () => {
    const r = selectRunningRunIds([
      { status: "đang chạy", runId: "b" },
      { status: "đang chạy", runId: "a" },
      { status: "đang chạy", runId: "b" },
    ]);
    expect(r).toEqual(["b", "a"]);
  });
  it("empty gives []", () => {
    expect(selectRunningRunIds([])).toEqual([]);
  });
});

describe("matchRunsById", () => {
  const runs = [{ id: "a" }, { id: "b" }, { id: "z" }] as never[];
  it("matches ids and drops others", () => {
    const m = matchRunsById(runs, ["a", "b"]);
    expect([...m.keys()]).toEqual(["a", "b"]);
    expect(m.get("a")).toBe(runs[0]);
  });
  it("empty ids gives empty map", () => {
    expect(matchRunsById(runs, []).size).toBe(0);
  });
});

describe("QueuePanel source", () => {
  const src = readFileSync("ui/src/components/queue/QueuePanel.tsx", "utf8");
  it("calls listRuns once with status running, no per-run getRun", () => {
    expect((src.match(/listRuns\(/g) ?? []).length).toBe(1);
    expect(src).toMatch(/listRuns\(\{\s*status:\s*['"]running['"]/);
    expect(src).toContain("selectRunningRunIds");
    expect(src).not.toMatch(/getRun\(/);
    expect(src).toMatch(/setInterval\(tick, 3000\)/);
  });
  it("passes a limit to listRuns so running runs are not truncated", () => {
    expect(src).toMatch(/const STALL_RUNNING_LIMIT = (\d+);/);
    const n = Number(/const STALL_RUNNING_LIMIT = (\d+);/.exec(src)![1]);
    expect(n).toBeGreaterThanOrEqual(100);
    expect(src).toMatch(/listRuns\(\{[^}]*limit:\s*STALL_RUNNING_LIMIT[^}]*\}\)/);
  });
});

const labels ={ status: {}, reasons: {}, estimate: "E", files: "F", dependsOn: "D", references: "R", warnings: "W", pushedReason: "P" } as unknown as QueueLabels;
const lock = { locked: false, reasons: [] };
const cmd = {
  id: "c1", project: "p", batch: 1, position: 1, title: "T", body: "b", bodyOriginal: "b", dependsOn: [], files: [],
  references: [], warnings: [], source: "manual", sourceRef: "", status: "đang chạy", runId: "r1", branch: null,
  estCostUsd: 0, createdAt: 0, updatedAt: 0, approvedAt: null, wave: 1, waveReasons: [], estimatedCostUsd: 0,
  locks: { edit: lock, approveRun: lock, skip: lock },
};
const view = { commands: [cmd], waveError: null, totalEstimatedCostUsd: 0, costNote: "", maxParallel: 2, codingRunning: 0 };
const renderCard = (run?: unknown) =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "vi", t: dicts.vi, setLang: () => {} } },
      createElement(QueueCard, { cmd: cmd as never, view: view as never, labels, selectedIds: [], acknowledged: {}, editing: false, draft: "", run: run as never }),
    ),
  );

describe("QueueCard stall badge", () => {
  it("shows compact badge for a stalled running run, none otherwise", () => {
    const run = { id: "r1", status: "running", stall: { reason: "idle", detail: "DETAIL_X", detected_at: Date.now() - 300000, dismissed_at: null } };
    const withRun = renderCard(run);
    expect(withRun).toContain(dicts.vi["stall.badge"]);
    expect(withRun).toContain("btn-sm");
    expect(withRun).not.toContain("DETAIL_X");
    expect(renderCard()).not.toContain(dicts.vi["stall.badge"]);
  });
});
