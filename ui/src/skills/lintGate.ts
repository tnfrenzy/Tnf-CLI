import type { SkillLintRequest, UiSkillLintReport } from "../types";
import { lintEntryKey, needsSaveConfirm } from "./skillLint";

export type LintKind = "role" | "skill" | "prompt";

export interface RoleLintDraft {
  id: string;
  description: string;
  prompt: string;
  tools: string[];
}

export interface ItemLintDraft {
  name: string;
  content: string;
}

export function buildLintRequest(kind: "role", draft: RoleLintDraft, deep?: boolean): SkillLintRequest;
export function buildLintRequest(kind: "skill" | "prompt", draft: ItemLintDraft, deep?: boolean): SkillLintRequest;
export function buildLintRequest(kind: LintKind, draft: RoleLintDraft | ItemLintDraft, deep = false): SkillLintRequest {
  if (kind === "role") {
    const d = draft as RoleLintDraft;
    return { kind: "role", name: d.id, description: d.description, content: d.prompt, tools: d.tools, deep };
  }
  const d = draft as ItemLintDraft;
  return { kind, name: d.name, content: d.content, deep };
}

/** Khóa lint của mục đang soạn: kind là "role" hoặc type của mục. */
export function lintKeyFor(kind: string, id: string, name: string): string {
  return lintEntryKey(kind, id || name || "new");
}

/** Chạy lint; mọi lỗi (mạng, ApiError) trả null. */
export async function runLint(
  req: SkillLintRequest,
  lintFn: (req: SkillLintRequest) => Promise<{ report: UiSkillLintReport }>,
): Promise<UiSkillLintReport | null> {
  try {
    const r = await lintFn(req);
    return r.report ?? null;
  } catch {
    return null;
  }
}

/** Lần bấm hai: report đúng khóa hiện tại và còn WARN chưa bỏ qua thì cho lưu luôn. */
export function shouldSkipLint(
  report: UiSkillLintReport | null,
  reportKey: string | null,
  currentKey: string,
  dismissed: string[],
): boolean {
  return report !== null && reportKey === currentKey && needsSaveConfirm(report, dismissed);
}
