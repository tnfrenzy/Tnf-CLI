import { describe, expect, it } from "vitest";
import { contractName, lintSplit } from "../../src/core/ideas/idea-lint.js";
import { DEFAULT_VERIFY, type QueueCommand } from "../../src/core/queue/queue-plan.js";

const cmd = (id: string, over: Partial<QueueCommand> = {}): QueueCommand => ({
  id, title: id, body: `Làm ${id}`, files: [`src/${id}.ts`], dependsOn: [], verify: "npx vitest run tests/x.test.ts", size: 1, ...over,
});

describe("lintSplit (no AI)", () => {
  it("a clean split has no issues", () => {
    expect(lintSplit([cmd("a"), cmd("b", { dependsOn: ["a"] })])).toEqual([]);
  });

  it("file_conflict: two unordered commands on one file; ordered ones (even indirectly) are fine; research is ignored", () => {
    const shared = { files: ["src/shared.ts"] };
    expect(lintSplit([cmd("a", shared), cmd("b", shared)]).map((i) => [i.kind, i.commandId])).toEqual([["file_conflict", "b"]]);
    expect(lintSplit([cmd("a", shared), cmd("m", { dependsOn: ["a"] }), cmd("b", { ...shared, dependsOn: ["m"] })])).toEqual([]);
    expect(lintSplit([cmd("a", shared), cmd("b", { ...shared, kind: "research" })])).toEqual([]);
  });

  it("contract: a consumes name nothing provides; names match ignoring the signature", () => {
    expect(contractName("buildX(a: string): X")).toBe("buildx");
    const bad = lintSplit([cmd("a", { consumes: ["ghost()"] })]);
    expect(bad.map((i) => i.kind)).toEqual(["contract"]);
    const ok = lintSplit([cmd("a", { produces: ["buildX(a: string): X"] }), cmd("b", { dependsOn: ["a"], consumes: ["buildX"] })]);
    expect(ok).toEqual([]);
  });

  it("dependency: consuming what another command produces without depending on it", () => {
    const r = lintSplit([cmd("a", { produces: ["fmt"] }), cmd("b", { consumes: ["fmt"] })]);
    expect(r.map((i) => [i.kind, i.commandId])).toEqual([["dependency", "b"]]);
    const viaBlueprint = lintSplit([cmd("b", { consumes: ["fmt"] })], { goal: "g", constraints: [], architecture: "", interfaces: [{ owner: "a", name: "fmt(x): y", description: "d" }] });
    expect(viaBlueprint).toEqual([]); // owner "a" is not a command of this split, so nothing to depend on
  });

  it("no_verify: default sentence or a description instead of a command", () => {
    expect(lintSplit([cmd("a", { verify: DEFAULT_VERIFY })]).map((i) => i.kind)).toEqual(["no_verify"]);
    expect(lintSplit([cmd("a", { verify: "Chạy test và xem" })]).map((i) => i.kind)).toEqual(["no_verify"]);
  });

  it("too_big: more than 12 files", () => {
    const files = Array.from({ length: 13 }, (_, i) => `src/f${i}.ts`);
    expect(lintSplit([cmd("a", { files })]).map((i) => i.kind)).toEqual(["too_big"]);
  });
});
