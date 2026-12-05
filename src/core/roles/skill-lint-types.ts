// Kiểu và hằng số dùng chung cho linter skill/vai trong Thư viện.

export type SkillLintFinding = {
  /** Mã luật ổn định (ví dụ desc_too_short, tool_bash) để UI nhớ việc bỏ qua. */
  id: string;
  level: "pass" | "warn";
  source: "code" | "agent";
  field: "frontmatter" | "name" | "description" | "tools" | "content";
  message: string;
  hint: string;
  excerpt?: string;
};

export type SkillLintInput = {
  kind: "role" | "skill" | "prompt";
  name: string;
  description: string;
  content: string;
  tools: string[];
  rawText?: string;
};

export type SkillLintReport = {
  findings: SkillLintFinding[];
  warnCount: number;
  agent: "not_needed" | "skipped" | "done" | "failed";
  agentNote?: string;
};

export const SKILL_LINTER_ROLE_ID = "skill-linter";
export const SKILL_LINTER_TOOLS = ["Read", "Grep", "Glob"] as const;

/** Đếm WARN; agent = not_needed khi không có WARN, skipped khi có. Không sửa mảng đầu vào. */
export function summarizeFindings(findings: SkillLintFinding[]): SkillLintReport {
  const warnCount = findings.filter((f) => f.level === "warn").length;
  return { findings: [...findings], warnCount, agent: warnCount === 0 ? "not_needed" : "skipped" };
}
