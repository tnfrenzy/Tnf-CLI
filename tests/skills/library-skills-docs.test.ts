import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..", "..");
const docPath = path.join(root, "docs", "library-skills.md");
const researchPath = path.join(root, "docs", "research", "library-skills-cli.md");
const doc = existsSync(docPath) ? readFileSync(docPath, "utf8") : "";
const research = existsSync(researchPath) ? readFileSync(researchPath, "utf8") : "";

const HEADINGS = [
  "Trạng thái",
  "Bật công tắc",
  "Cách hoạt động",
  "Mục prompt",
  "Giới hạn",
  "Thư mục tạm",
  "Quay về dán toàn văn",
  "Phiên bản CLI tối thiểu",
  "Nguồn và giấy phép",
];
const LABEL = "theo thiết kế; tùy nhánh đã gộp";

function sectionOf(text: string, name: string): string {
  const lines = text.split(/\r?\n/);
  const start = lines.indexOf(`## ${name}`);
  if (start < 0) return "";
  const out: string[] = [];
  for (let i = start + 1; i < lines.length && !lines[i]!.startsWith("## "); i++) out.push(lines[i]!);
  return out.join("\n");
}
const section = (name: string): string => sectionOf(doc, name);

describe("docs/library-skills.md", () => {
  it("has all nine main headings", () => {
    expect(doc).not.toBe("");
    for (const h of HEADINGS) {
      expect(new RegExp(`^## ${h}$`, "m").test(doc), h).toBe(true);
    }
  });

  it("status section states narrowed and names the real detection module", () => {
    const s = section("Trạng thái");
    for (const k of ["narrowed", "src/core/run/skill-dir-support.ts", "MIN_SKILL_DIR_VERSION", "decideSkillDirSupport"]) {
      expect(s, k).toContain(k);
    }
    expect(s).not.toContain("run-skill-dir");
  });

  it("design-only sections carry the label", () => {
    for (const h of ["Bật công tắc", "Cách hoạt động", "Thư mục tạm", "Quay về dán toàn văn"]) {
      expect(section(h), h).toContain(LABEL);
    }
  });

  it("switch section names the tuning key, config key and tab", () => {
    const s = section("Bật công tắc");
    for (const k of ["libraryOnDemandSkills", "librarySkillMode", "inline", "Điều chỉnh"]) expect(s, k).toContain(k);
  });

  it("limits section lists the caps", () => {
    const s = section("Giới hạn");
    for (const k of ["64 KB", "30", "128 KB", "MAX_LIBRARY_APPEND_BYTES"]) expect(s, k).toContain(k);
  });

  it("temp dir section names location and orphan sweep", () => {
    const s = section("Thư mục tạm");
    for (const k of ["run-skills", ".claude/skills", "mồ côi"]) expect(s, k).toContain(k);
  });

  it("fallback section names notice, planner and readOnly", () => {
    const s = section("Quay về dán toàn văn");
    for (const k of ["library_skill_fallback", "planLibraryAppend", "readOnly"]) expect(s, k).toContain(k);
  });

  it("minimum CLI version matches the research doc", () => {
    const first = sectionOf(research, "MIN_SKILL_DIR_VERSION").split("\n").map((l) => l.trim()).find((l) => l !== "") ?? "";
    const version = /\d+\.\d+\.\d+/.exec(first)?.[0];
    expect(version).toBeTruthy();
    const mine = /\d+\.\d+\.\d+/.exec(section("Phiên bản CLI tối thiểu"))?.[0];
    expect(mine).toBe(version);
  });

  it("source section cites the spec and license", () => {
    const s = section("Nguồn và giấy phép");
    for (const k of ["agentskills.io", "skills-ref", "Apache-2.0", "chưa kiểm chứng trong repo"]) expect(s, k).toContain(k);
  });

  it("has no user Windows paths or dangerous command strings", () => {
    expect(doc).not.toMatch(/[A-Za-z]:\\Users\\/);
    const banned = ["rm -" + "rf", "de" + "l /s", "Remove-Item -Recurse " + "-Force", "format " + "c:"];
    const lower = doc.toLowerCase();
    for (const b of banned) expect(lower, b).not.toContain(b.toLowerCase());
  });
});
