import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const docPath = path.resolve(__dirname, "..", "..", "docs", "research", "library-skills-cli.md");
const doc = existsSync(docPath) ? readFileSync(docPath, "utf8") : "";

const HEADINGS = ["MIN_SKILL_DIR_VERSION", "Add-dir flag", "Skill permission rule", "Setting sources", "Conclusion"];

function section(name: string): string {
  const lines = doc.split(/\r?\n/);
  const start = lines.indexOf(`## ${name}`);
  if (start < 0) return "";
  const out: string[] = [];
  for (let i = start + 1; i < lines.length && !lines[i]!.startsWith("## "); i++) out.push(lines[i]!);
  return out.join("\n");
}

describe("docs/research/library-skills-cli.md", () => {
  it("exists", () => {
    expect(existsSync(docPath)).toBe(true);
  });

  it("has all five required headings", () => {
    for (const h of HEADINGS) {
      expect(new RegExp(`^## ${h}$`, "m").test(doc), h).toBe(true);
    }
  });

  it("MIN_SKILL_DIR_VERSION first non-empty line is a.b.c or none", () => {
    const first = section("MIN_SKILL_DIR_VERSION").split("\n").map((l) => l.trim()).find((l) => l !== "") ?? "";
    expect(/^\d+\.\d+\.\d+$/.test(first) || first === "none").toBe(true);
  });

  it("Conclusion starts with supported or narrowed, narrowed mentions the short paste", () => {
    const body = section("Conclusion");
    const first = body.split("\n").map((l) => l.trim()).find((l) => l !== "") ?? "";
    expect(["supported", "narrowed"]).toContain(first);
    if (first === "narrowed") expect(body).toContain("bản dán rút gọn");
  });

  it("cites an official docs URL", () => {
    expect(doc).toMatch(/https:\/\/code\.claude\.com\/docs/);
  });

  it("Skill permission rule section uses the <slug> placeholder", () => {
    expect(section("Skill permission rule")).toContain("<slug>");
  });
});
