import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueueCard, type QueueLabels } from "../../ui/src/components/queue/QueuePanel";
import type { BranchFreshness, DescribedCommand, QueueView } from "../../ui/src/types";

const labels = { status: {}, reasons: {} } as unknown as QueueLabels;
const lock = { locked: false, reasons: [] };
const fresh = (status: BranchFreshness["status"]): BranchFreshness => ({
  status, behind: 3, ahead: 1, conflictFiles: [], baseSha: "a", branchSha: "b", mergeTreeSupported: true, checkedAt: 1,
});
function cmd(over: Partial<DescribedCommand>): DescribedCommand {
  return {
    id: "c1", project: "p", batch: 1, position: 1, title: "T", body: "b", bodyOriginal: "b", dependsOn: [], files: [],
    references: [], warnings: [], source: "manual", sourceRef: "", status: "chờ duyệt", runId: null, branch: null,
    estCostUsd: 0, createdAt: 0, updatedAt: 0, approvedAt: null, wave: 1, waveReasons: [], estimatedCostUsd: 0,
    locks: { edit: lock, approveRun: lock, skip: lock }, ...over,
  } as DescribedCommand;
}
const view = { commands: [], maxParallel: 2, codingRunning: 0 } as unknown as QueueView;
const render = (c: DescribedCommand) =>
  renderToStaticMarkup(
    createElement(QueueCard, {
      cmd: c, view, labels, selectedIds: [], acknowledged: {}, editing: false, draft: "",
      onUpdateBranch: () => undefined, onRecheckFreshness: () => undefined,
    }),
  );

describe("QueueCard freshness badge", () => {
  it("shows badge and update button for committed stale command", () => {
    const html = render(cmd({ status: "đã commit", freshness: fresh("stale") }));
    expect(html).toContain("branch-freshness");
    expect(html).toContain("Cập nhật nhánh từ main");
  });
  it("shows conflict without update button", () => {
    const f = { ...fresh("conflict"), conflictFiles: ["a.ts"] };
    const html = render(cmd({ status: "đã commit", freshness: f }));
    expect(html).toContain("branch-freshness");
    expect(html).not.toContain("Cập nhật nhánh từ main");
  });
  it("hides badge for pending command", () => {
    expect(render(cmd({ freshness: fresh("stale") }))).not.toContain("branch-freshness");
  });
});
