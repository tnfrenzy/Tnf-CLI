import { useCallback, useState } from "react";
import { api } from "../api";
import type { SkillLintRequest, UiSkillLintReport } from "../types";
import { runLint, shouldSkipLint } from "./lintGate";
import { loadDismissed, needsSaveConfirm, saveDismissed } from "./skillLint";

function readDismissed(key: string): string[] {
  try {
    return loadDismissed(localStorage, key);
  } catch {
    return [];
  }
}

function writeDismissed(key: string, ids: string[]): void {
  try {
    saveDismissed(localStorage, key, ids);
  } catch {
    /* bỏ qua */
  }
}

export function useSkillLint() {
  const [report, setReport] = useState<UiSkillLintReport | null>(null);
  const [reportKey, setReportKey] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  /** Trả true nếu phải chặn lưu (đang hiện WARN cần xác nhận). */
  const gate = useCallback(
    async (req: SkillLintRequest, key: string): Promise<boolean> => {
      if (shouldSkipLint(report, reportKey, key, dismissed)) return false;
      setBusy(true);
      try {
        const r = await runLint({ ...req, deep: false }, api.lintLibraryEntry);
        if (r === null) return false;
        const d = readDismissed(key);
        setDismissed(d);
        setReport(r);
        setReportKey(key);
        return needsSaveConfirm(r, d);
      } finally {
        setBusy(false);
      }
    },
    [report, reportKey, dismissed],
  );

  const deep = useCallback(async (req: SkillLintRequest, key: string): Promise<void> => {
    setBusy(true);
    try {
      const r = await runLint({ ...req, deep: true }, api.lintLibraryEntry);
      if (r === null) return;
      setDismissed(readDismissed(key));
      setReport(r);
      setReportKey(key);
    } finally {
      setBusy(false);
    }
  }, []);

  const toggleDismiss = useCallback(
    (id: string) => {
      if (reportKey === null) return;
      const next = dismissed.includes(id) ? dismissed.filter((x) => x !== id) : [...dismissed, id];
      setDismissed(next);
      writeDismissed(reportKey, next);
    },
    [reportKey, dismissed],
  );

  const clear = useCallback(() => {
    setReport(null);
    setReportKey(null);
    setDismissed([]);
  }, []);

  const confirmPending = useCallback(
    (currentKey: string) => shouldSkipLint(report, reportKey, currentKey, dismissed),
    [report, reportKey, dismissed],
  );

  return { gate, deep, toggleDismiss, clear, confirmPending, busy, report, reportKey, dismissed };
}
