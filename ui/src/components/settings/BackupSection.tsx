import { useEffect, useState } from "react";
import { api, ApiError } from "../../api";
import { nextConfirmStep, type ConfirmState } from "../../lib/confirm";
import { backupRows, canRestore, restoreErrorKey } from "../../settings/backupSection";
import { useT } from "../../i18n";
import type { BackupItem } from "../../types";

/** Settings block: create, list and restore backups, with two-step restore confirmation. */
export function BackupSection() {
  const { t, lang } = useT();
  const tr = (k: string) => (t as Record<string, string>)[k] ?? k;
  const [dir, setDir] = useState("");
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [pendingName, setPendingName] = useState<string | null>(null);
  const [step, setStep] = useState<ConfirmState>("idle");
  const [busy, setBusy] = useState(false);
  const [staged, setStaged] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const resetConfirm = () => {
    setStep((s) => nextConfirmStep(s, "cancel"));
    setPendingName(null);
  };

  const load = async () => {
    try {
      const res = await api.listBackups();
      setDir(res.dir);
      setBackups(res.backups);
    } catch {
      setErrorKey("backup.restoreFailed");
      resetConfirm();
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const doCreate = async () => {
    setBusy(true);
    setErrorKey(null);
    try {
      await api.createBackup();
      await load();
    } catch {
      setErrorKey("backup.restoreFailed");
      resetConfirm();
    } finally {
      setBusy(false);
    }
  };

  const onAsk = (name: string) => {
    setErrorKey(null);
    setStep((s) => nextConfirmStep(s, "ask"));
    setPendingName(name);
  };

  const doRestore = async (name: string) => {
    const next = nextConfirmStep(step, "confirm");
    if (next !== "execute") return;
    setStep(next);
    setBusy(true);
    try {
      await api.restoreBackup(name);
      setStaged(true);
      setStep((s) => nextConfirmStep(s, "done"));
      setPendingName(null);
    } catch (e) {
      setErrorKey(e instanceof ApiError ? restoreErrorKey(e.code ?? "") : "backup.restoreFailed");
      resetConfirm();
    } finally {
      setBusy(false);
    }
  };

  const rows = backupRows(backups, lang);

  return (
    <div className="backup-section" data-testid="backup-section">
      <div className="row">
        <b>{t["backup.title"]}</b>
      </div>
      <div className="muted">{t["backup.warningPrivate"]}</div>
      <div className="row">
        <button type="button" className="mini" disabled={busy} onClick={() => void doCreate()}>{t["backup.create"]}</button>
      </div>
      <div className="muted">{t["backup.dir"]}: {dir}</div>
      {errorKey && <div className="error">{tr(errorKey)}</div>}
      {staged && <div className="muted">{t["backup.restartRequired"]}</div>}
      {rows.length === 0 ? (
        <div className="muted">{t["backup.empty"]}</div>
      ) : (
        <table>
          <thead>
            <tr><th>{t["backup.colDate"]}</th><th>{t["backup.colSize"]}</th><th>{t["backup.colKind"]}</th><th /></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <td>{row.date}</td>
                <td>{row.size}</td>
                <td>{tr(row.kindKey)}</td>
                <td>
                  {pendingName === row.name && step === "confirm" ? (
                    <div className="row">
                      <span>{t["backup.confirmRestore"]}</span>
                      <button type="button" className="danger" disabled={busy} onClick={() => void doRestore(row.name)}>{t["backup.confirmYes"]}</button>
                      <button type="button" disabled={busy} onClick={resetConfirm}>{t["backup.cancel"]}</button>
                    </div>
                  ) : (
                    <button type="button" className="mini" disabled={!canRestore(row.item, busy)} onClick={() => onAsk(row.name)}>{t["backup.restore"]}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
