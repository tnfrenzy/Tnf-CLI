import type { UiSkillLintFinding, UiSkillLintReport } from "../types";

const KEY_PREFIX = "tnf.skillLint.dismissed.";

/** Khóa lưu danh sách cảnh báo đã bỏ qua cho một mục (kind + id). */
export function lintEntryKey(kind: string, id: string): string {
  return `${KEY_PREFIX}${kind}:${id}`;
}

/** Nạp danh sách id đã bỏ qua; JSON hỏng hoặc storage lỗi thì trả mảng rỗng. */
export function loadDismissed(storage: Pick<Storage, "getItem">, key: string): string[] {
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

/** Lưu danh sách id đã bỏ qua; lỗi storage bị nuốt. */
export function saveDismissed(storage: Pick<Storage, "setItem">, key: string, ids: string[]): void {
  try {
    storage.setItem(key, JSON.stringify([...new Set(ids)]));
  } catch {
    /* bỏ qua */
  }
}

/** Các WARN chưa bị bỏ qua. */
export function visibleWarnings(report: UiSkillLintReport, dismissed: string[]): UiSkillLintFinding[] {
  const skip = new Set(dismissed);
  return report.findings.filter((f) => f.level === "warn" && !skip.has(f.id));
}

/** Cần bấm "Vẫn lưu/Vẫn nhập" khi có report và còn WARN hiển thị. */
export function needsSaveConfirm(report: UiSkillLintReport | null, dismissed: string[]): boolean {
  return report !== null && visibleWarnings(report, dismissed).length > 0;
}
