import { useT } from "../../i18n";
import type { UiSkillLintReport } from "../../types";

export function SkillLintTable(props: {
  report: UiSkillLintReport;
  dismissed: string[];
  onToggleDismiss: (id: string) => void;
  onDeep?: () => void;
  busy?: boolean;
}) {
  const { t } = useT();
  const { report, dismissed, onToggleDismiss, onDeep, busy } = props;
  const skip = new Set(dismissed);
  const warns = report.findings.filter((f) => f.level === "warn");
  const dismissedCount = warns.filter((f) => skip.has(f.id)).length;
  const agentText = {
    not_needed: t.sl_agent_not_needed,
    skipped: t.sl_agent_skipped,
    done: t.sl_agent_done,
    failed: t.sl_agent_failed,
  }[report.agent];
  return (
    <div className="skill-lint">
      <h4>{t.sl_title}</h4>
      {warns.length === 0 && <p>{t.sl_all_pass}</p>}
      <table>
        <thead>
          <tr>
            <th>{t.sl_col_level}</th>
            <th>{t.sl_col_field}</th>
            <th>{t.sl_col_message}</th>
            <th>{t.sl_col_hint}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {report.findings.map((f, i) => {
            const off = f.level === "warn" && skip.has(f.id);
            return (
              <tr key={`${f.id}-${i}`} style={off ? { opacity: 0.45 } : undefined}>
                <td>{f.level === "warn" ? t.sl_warn : t.sl_pass}</td>
                <td>{f.field}</td>
                <td>
                  {f.message}
                  {f.excerpt ? (
                    <>
                      {" "}
                      <code>{f.excerpt}</code>
                    </>
                  ) : null}
                  <small> ({f.source === "agent" ? t.sl_source_agent : t.sl_source_code})</small>
                </td>
                <td>{f.hint}</td>
                <td>
                  {f.level === "warn" && (
                    <label>
                      <input type="checkbox" checked={off} onChange={() => onToggleDismiss(f.id)} />{" "}
                      {off ? t.sl_undismiss : t.sl_dismiss}
                    </label>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {dismissedCount > 0 && <p>{t.sl_dismissed_count.replace("{n}", String(dismissedCount))}</p>}
      <p>
        {busy ? t.sl_checking : agentText}
        {report.agentNote ? ` ${report.agentNote}` : ""}
      </p>
      {report.agent === "skipped" && onDeep && (
        <button type="button" disabled={busy} onClick={onDeep}>
          {t.sl_deep_button}
        </button>
      )}
      <p>
        <small>{t.sl_untrusted_note}</small>
      </p>
    </div>
  );
}
