import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const report = readFileSync("docs/reviews/diff-split-critic.md", "utf8");
const headings = report.split(/\r?\n/).filter((line) => line.startsWith("## "));

describe("diff split critic report", () => {
  for (const h of ["(a)", "(b)", "(c)", "(d)", "(e)"]) {
    it(`has section ${h}`, () => {
      expect(headings.some((line) => line.startsWith("## " + h))).toBe(true);
    });
  }
  it("has the integrate work list", () => {
    expect(headings.some((line) => line.startsWith("## Việc cho integrate"))).toBe(true);
  });
});
