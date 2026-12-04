import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { clusterDupGroups, clusterEvidence, clusterTitle, dupKind, kb, kindOfPath, pickKeep, strategyFor } from "../../src/core/audit/audit-duplicates.js";
import { scanRepo } from "../../src/core/audit/audit-scan.js";
import { planCommands } from "../../src/core/audit/audit-plan.js";
import { checkBodySafety } from "../../src/core/queue/queue-plan.js";

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe("kinds and the copy to keep", () => {
  it("classifies by folder and extension", () => {
    expect(kindOfPath("ui/public/vendor/pannellum/pannellum.js")).toBe("vendor");
    expect(kindOfPath("fixtures/workshop3d/ok/a.stream.jsonl")).toBe("fixture");
    expect(kindOfPath("x/y/a.stream.jsonl")).toBe("fixture");
    expect(kindOfPath("installer/tnf.ico")).toBe("asset");
    expect(kindOfPath("config/deny-settings.json")).toBe("config");
    expect(kindOfPath("src/a.ts")).toBe("code");
    expect(kindOfPath("notes.bin")).toBe("other");
    expect(dupKind(["a/x.json", "b/y.json", "fixtures/z.json"])).toBe("config");
  });
  it("keeps the copy outside tests/fixtures/spike, then the shortest path", () => {
    expect(pickKeep(["tests/fixtures/a.stl", "fixtures/viewer/part.stl"])).toBe("fixtures/viewer/part.stl");
    expect(pickKeep(["config/spike/deny.json", "config/deny.json"])).toBe("config/deny.json");
    expect(pickKeep(["b/long/path/x.js", "a/x.js"])).toBe("a/x.js");
  });
  it("formats sizes", () => {
    expect(kb(1024)).toBe("1.0 KB");
    expect(kb(2.5 * 1024 * 1024)).toBe("2.5 MB");
  });
});

describe("clusterDupGroups", () => {
  const groups = [
    { size: 2000, rels: ["fixtures/w/ok/a.jsonl", "fixtures/w/fix/a.jsonl"] },
    { size: 1000, rels: ["fixtures/w/ok/b.jsonl", "fixtures/w/fix/b.jsonl"] },
    { size: 60000, rels: ["ui/vendor/p.js", "tools/vendor/p.js"] },
  ];
  const clusters = clusterDupGroups(groups);

  it("puts groups that sit in the same pair of folders into one cluster, biggest waste first", () => {
    expect(clusters).toHaveLength(2);
    expect(clusters[0]!.wasted).toBe(60000);
    expect(clusters[0]!.kind).toBe("vendor");
    expect(clusters[1]!.groups).toHaveLength(2);
    expect(clusters[1]!.wasted).toBe(3000);
    expect(clusters[1]!.dirs).toEqual(["fixtures/w/fix", "fixtures/w/ok"]);
  });
  it("titles say what and how much; single groups name the file", () => {
    expect(clusterTitle(clusters[1]!)).toBe("2 tệp trùng giữa fixtures/w/fix ↔ fixtures/w/ok (thừa 2.9 KB)");
    expect(clusterTitle(clusters[0]!)).toBe("Tệp trùng p.js (2 bản, thừa 58.6 KB)");
  });
  it("evidence names the copy to keep and the total waste", () => {
    const ev = clusterEvidence(clusters[1]!);
    expect(ev[0]).toContain("giữ fixtures/w/ok/a.jsonl · trùng fixtures/w/fix/a.jsonl");
    expect(ev[ev.length - 1]).toBe("Tổng dung lượng thừa: 2.9 KB");
  });
  it("every kind has a strategy that mentions how to merge", () => {
    for (const k of ["vendor", "fixture", "asset", "config", "code", "other"] as const) expect(strategyFor(k).length).toBeGreaterThan(40);
    expect(strategyFor("vendor")).toContain("sao chép lúc build");
    expect(strategyFor("fixture")).toContain("thư mục dùng chung");
  });
});

describe("scanRepo duplicates end to end", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-dup-"));
  dirs.push(root);
  const w = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text, "utf8");
  };
  const A = "alpha line\n".repeat(60);
  const B = "beta line\n".repeat(80);
  const C = "gamma line\n".repeat(50);
  w("fixtures/s/ok/a.jsonl", A);
  w("fixtures/s/fix/a.jsonl", A);
  w("fixtures/s/ok/b.jsonl", B);
  w("fixtures/s/fix/b.jsonl", B);
  w("ui/vendor/lib.js", C);
  w("tools/vendor/lib.js", C);
  w("package.json", JSON.stringify({ scripts: { test: "v" } }));
  const files = ["fixtures/s/ok/a.jsonl", "fixtures/s/fix/a.jsonl", "fixtures/s/ok/b.jsonl", "fixtures/s/fix/b.jsonl", "ui/vendor/lib.js", "tools/vendor/lib.js", "package.json"];
  const report = scanRepo(root, { project: "t", modes: ["cleanup"], files });
  const dups = report.findings.filter((f) => f.category === "duplicate");

  it("reports one finding per folder cluster instead of one per hash group", () => {
    expect(dups).toHaveLength(2);
    expect(dups.map((f) => f.title).join(" | ")).toContain("2 tệp trùng giữa fixtures/s/fix ↔ fixtures/s/ok");
    expect(dups.every((f) => f.tier === "medium" && f.confidence === "high")).toBe(true);
    expect(dups[0]!.detail).toContain("Dung lượng thừa nếu gộp");
  });
  it("makes one command per cluster, each safe to queue, with the merge steps and the verify command", () => {
    const plan = planCommands(report, { tasks: [] });
    const cmds = plan.commands.filter((c) => /-dup-\d+$/.test(c.id));
    expect(cmds).toHaveLength(2);
    for (const c of cmds) {
      expect(checkBodySafety(c.body).errors, c.id).toEqual([]);
      expect(c.tier).toBe("medium");
      expect(c.body).toContain("MỌI tham chiếu");
      expect(c.verify).toBe("npm test");
      expect(c.findingIds).toHaveLength(1);
    }
  });
});
