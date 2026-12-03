import { useEffect, useMemo, useState } from "react";
import { api, type AuditApplyResult, type AuditPlanRow, type AuditResponse, type AuditSummaryRow } from "../../api";
import { useT, type Dict } from "../../i18n";
import { Modal } from "../common/Modal";
import { AUDIT_MODES, type AuditFinding, type AuditMode, type RiskTier } from "../../../../src/core/audit/audit-types";
import { TASK_KEYS, defaultTasks, type TaskKey } from "../../../../src/core/audit/audit-plan";

const MODE_KEY: Record<AuditMode, { title: keyof Dict; desc: keyof Dict }> = {
  fix: { title: "audit_mode_fix", desc: "audit_mode_fix_desc" },
  cleanup: { title: "audit_mode_cleanup", desc: "audit_mode_cleanup_desc" },
  restructure: { title: "audit_mode_restructure", desc: "audit_mode_restructure_desc" },
  docs: { title: "audit_mode_docs", desc: "audit_mode_docs_desc" },
  security: { title: "audit_mode_security", desc: "audit_mode_security_desc" },
};
const TIER_KEY: Record<RiskTier, { title: keyof Dict; note: keyof Dict }> = {
  low: { title: "audit_tier_low", note: "audit_tier_low_note" },
  medium: { title: "audit_tier_medium", note: "audit_tier_medium_note" },
  high: { title: "audit_tier_high", note: "audit_tier_high_note" },
};
const TIER_COLOR: Record<RiskTier, string> = { low: "#4fd18b", medium: "#ffb15c", high: "#ff5c5c" };
const TASK_KEY: Record<TaskKey, keyof Dict> = {
  "docs-sync": "audit_task_docs_sync",
  "fix-bugs": "audit_task_fix_bugs",
  "restructure-plan": "audit_task_restructure_plan",
  "security-review": "audit_task_security_review",
  report: "audit_task_report",
};
const TASK_MODE: Record<Exclude<TaskKey, "report">, AuditMode> = { "docs-sync": "docs", "fix-bugs": "fix", "restructure-plan": "restructure", "security-review": "security" };
const CONF_KEY = { high: "audit_conf_high", medium: "audit_conf_medium", low: "audit_conf_low" } as const;
const AUTO_LOW_KEY = "tnf.audit.autoLow";

const sub = (s: string, vars: Record<string, number | string>): string => Object.entries(vars).reduce((acc, [k, v]) => acc.replace(`{${k}}`, String(v)), s);

function loadAutoLow(): boolean {
  try {
    return localStorage.getItem(AUTO_LOW_KEY) !== "0";
  } catch {
    return true;
  }
}
function saveAutoLow(v: boolean): void {
  try {
    localStorage.setItem(AUTO_LOW_KEY, v ? "1" : "0");
  } catch {
    /* storage blocked: the choice just is not remembered */
  }
}

/** Pure: plan summary "2 low, 3 review" for the preview line. */
export function countByTier(plan: readonly AuditPlanRow[]): Record<"low" | "review", number> {
  return { low: plan.filter((p) => p.tier === "low").length, review: plan.filter((p) => p.tier !== "low").length };
}

function FindingRow({ f, on, toggle, onIgnore }: { f: AuditFinding; on: boolean; toggle: () => void; onIgnore: () => void }) {
  const { t } = useT();
  return (
    <details className="audit-finding" style={{ borderBottom: "1px solid var(--border)", padding: "4px 0" }}>
      <summary style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
        <input type="checkbox" checked={on} onChange={toggle} onClick={(e) => e.stopPropagation()} aria-label={f.title} />
        <span style={{ flex: 1 }}>{f.title}</span>
        <span className="fine">{t.audit_conf}: {t[CONF_KEY[f.confidence]]}</span>
      </summary>
      <div className="fine" style={{ margin: "6px 0 6px 26px", display: "flex", flexDirection: "column", gap: 4 }}>
        <div>{f.detail}</div>
        {f.evidence.length ? <div><b>{t.audit_evidence}:</b> {f.evidence.slice(0, 8).join("; ")}</div> : null}
        {f.files.length ? <div className="mono"><b>{t.audit_files}:</b> {f.files.slice(0, 8).join(", ")}{f.files.length > 8 ? ` (+${f.files.length - 8})` : ""}</div> : null}
        {f.files.length ? <div><button type="button" onClick={onIgnore} title={t.audit_ignore_tip}>{t.audit_ignore}</button></div> : null}
      </div>
    </details>
  );
}

/** "Rà Repo": pick what to audit, scan, review findings, then turn them into Queue commands (low risk can start by itself). */
export function RepoAuditModal({ project, onClose, onOpenQueue }: { project: string; onClose: () => void; onOpenQueue: () => void }) {
  const { t } = useT();
  const [modes, setModes] = useState<Set<AuditMode>>(() => new Set(AUDIT_MODES));
  const [data, setData] = useState<AuditResponse | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [tasks, setTasks] = useState<Set<TaskKey>>(new Set());
  const [autoLow, setAutoLow] = useState<boolean>(loadAutoLow);
  const [mechanical, setMechanical] = useState<boolean>(true);
  const [history, setHistory] = useState<AuditSummaryRow[]>([]);
  const [plan, setPlan] = useState<{ rows: AuditPlanRow[]; queued: number } | null>(null);
  const [busy, setBusy] = useState<"scan" | "apply" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<AuditApplyResult | null>(null);
  const [showMd, setShowMd] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api.auditList(project).then((r) => alive && setHistory(r.audits)).catch(() => undefined);
    return () => { alive = false; };
  }, [project, result]);

  const show = (r: AuditResponse) => {
    setData(r);
    setSelected(new Set(r.report.findings.map((f) => f.id)));
    setTasks(new Set(defaultTasks(r.report.modes)));
    setResult(null);
    setShowMd(false);
  };

  const scan = () => {
    setBusy("scan");
    setErr(null);
    api.auditScan(project, AUDIT_MODES.filter((m) => modes.has(m)))
      .then(show)
      .catch((e: Error) => setErr(e.message))
      .finally(() => setBusy(null));
  };
  const open = (id: string) => {
    setBusy("scan");
    setErr(null);
    api.auditGet(project, id).then(show).catch((e: Error) => setErr(e.message)).finally(() => setBusy(null));
  };

  const reportId = data?.report.id ?? null;
  const selKey = useMemo(() => `${[...selected].sort().join(",")}|${[...tasks].sort().join(",")}`, [selected, tasks]);
  useEffect(() => {
    if (!reportId) return;
    let alive = true;
    const timer = setTimeout(() => {
      api.auditPreview(project, reportId, { findingIds: [...selected], tasks: [...tasks] })
        .then((r) => alive && setPlan({ rows: r.plan, queued: r.alreadyQueued }))
        .catch(() => alive && setPlan({ rows: [], queued: 0 }));
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
    // selKey captures both sets; the sets themselves are replaced on every change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, reportId, selKey, result]);

  const apply = () => {
    if (!data) return;
    setBusy("apply");
    setErr(null);
    api.auditApply(project, data.report.id, { findingIds: [...selected], tasks: [...tasks], autoLow, mechanical })
      .then(setResult)
      .catch((e: Error) => setErr(e.message))
      .finally(() => setBusy(null));
  };

  // Remember "not a problem" for the files of one finding: later scans no longer report it (the list lives in app data).
  const ignore = (f: AuditFinding) => {
    api.auditIgnore(project, f.files.slice(0, 20).map((file) => `${f.category}:${file}`))
      .then(() => {
        setData((d) => (d ? { ...d, report: { ...d.report, findings: d.report.findings.filter((x) => x.id !== f.id) } } : d));
        setSelected((s) => { const n = new Set(s); n.delete(f.id); return n; });
        setNote(t.audit_ignore_done);
      })
      .catch((e: Error) => setErr(e.message));
  };

  const toggle = <T,>(set: Set<T>, v: T, put: (s: Set<T>) => void) => {
    const n = new Set(set);
    if (n.has(v)) n.delete(v);
    else n.add(v);
    put(n);
  };
  const findings = data?.report.findings ?? [];
  const tiers: RiskTier[] = ["low", "medium", "high"];
  const counts = plan ? countByTier(plan.rows) : { low: 0, review: 0 };
  const available = data ? TASK_KEYS.filter((k) => k === "report" || data.report.modes.includes(TASK_MODE[k])) : [];

  return (
    <Modal size="large" title={t.audit_title} sub={project} onClose={onClose}>
      <div className="repo-audit" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <p className="fine" style={{ margin: 0 }}>{t.audit_intro}</p>

        <section>
          <h4 style={{ margin: "0 0 6px" }}>{t.audit_pick}</h4>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 8 }}>
            {AUDIT_MODES.map((m) => (
              <label key={m} style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", display: "flex", gap: 8, cursor: "pointer" }}>
                <input type="checkbox" checked={modes.has(m)} onChange={() => toggle(modes, m, setModes)} />
                <span><b>{t[MODE_KEY[m].title]}</b><br /><span className="fine">{t[MODE_KEY[m].desc]}</span></span>
              </label>
            ))}
          </div>
          <div className="row" style={{ gap: 8, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
            <button type="button" className="primary" disabled={busy !== null || modes.size === 0} onClick={scan}>{busy === "scan" ? t.audit_scanning : t.audit_scan}</button>
            {history.length ? (
              <select value="" onChange={(e) => e.target.value && open(e.target.value)} aria-label={t.audit_history}>
                <option value="">{t.audit_history_pick}</option>
                {history.map((h) => <option key={h.id} value={h.id}>{h.id} · {h.findings}</option>)}
              </select>
            ) : null}
          </div>
        </section>

        {err ? <div className="error" role="alert">{err}</div> : null}

        {data ? (
          <>
            <div className="fine">{sub(t.audit_summary, { files: data.report.facts.trackedFiles, n: findings.length })}</div>
            {data.since ? <div className="fine">{sub(t.audit_since, { id: data.since.previousId, added: data.since.added, resolved: data.since.resolved, same: data.since.unchanged })}</div> : null}
            {data.report.ignored ? <div className="fine">{sub(t.audit_ignored_n, { n: data.report.ignored })}</div> : null}
            {data.report.critic?.ran && data.report.critic.dismissed.length === 0 ? <div className="fine" role="status">{sub(t.audit_critic_summary, { n: data.report.critic.dismissed.length })}</div> : null}
            {data.report.critic && !data.report.critic.ran && data.report.critic.note && data.report.critic.note !== "" && findings.length > 0 ? <div className="fine" role="status">{sub(t.audit_critic_failed, { note: data.report.critic.note })}</div> : null}
            {data.report.critic?.alreadyDismissed ? <div className="fine">{sub(t.audit_critic_prior, { n: data.report.critic.alreadyDismissed })}</div> : null}
            {data.report.critic?.dismissed.length ? (
              <details className="fine"><summary>{sub(t.audit_critic_summary, { n: data.report.critic.dismissed.length })}</summary>
                <ul>{data.report.critic.dismissed.map((d) => <li key={d.id}>{sub(t.audit_critic_item, { title: d.title, reason: d.reason })}</li>)}</ul>
              </details>
            ) : null}
            {note ? <div className="fine" role="status">{note}</div> : null}
            {data.report.skipped.length ? <div className="fine">{data.report.skipped.join(" ")}</div> : null}
            {findings.length === 0 ? <div className="muted">{t.audit_no_findings}</div> : (
              <div className="row" style={{ gap: 8 }}>
                <button type="button" onClick={() => setSelected(new Set(findings.map((f) => f.id)))}>{t.audit_select_all}</button>
                <button type="button" onClick={() => setSelected(new Set())}>{t.audit_select_none}</button>
              </div>
            )}
            {tiers.map((tier) => {
              const list = findings.filter((f) => f.tier === tier);
              if (!list.length) return null;
              return (
                <section key={tier}>
                  <h4 style={{ margin: "0 0 4px", color: TIER_COLOR[tier] }}>{t[TIER_KEY[tier].title]} <span className="fine">· {t[TIER_KEY[tier].note]} · {list.length}</span></h4>
                  {list.map((f) => <FindingRow key={f.id} f={f} on={selected.has(f.id)} toggle={() => toggle(selected, f.id, setSelected)} onIgnore={() => ignore(f)} />)}
                </section>
              );
            })}

            <section>
              <h4 style={{ margin: "0 0 4px" }}>{t.audit_tasks}</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {available.map((k) => (
                  <label key={k} style={{ display: "flex", gap: 8 }}>
                    <input type="checkbox" checked={tasks.has(k)} onChange={() => toggle(tasks, k, setTasks)} />
                    <span>{t[TASK_KEY[k]]}</span>
                  </label>
                ))}
              </div>
            </section>

            {data.memory.length ? (
              <section>
                <h4 style={{ margin: "0 0 4px" }}>{t.audit_memory}</h4>
                <ul className="fine" style={{ margin: 0, paddingLeft: 18 }}>{data.memory.map((m, i) => <li key={i}>{m}</li>)}</ul>
              </section>
            ) : null}

            <section style={{ borderTop: "1px solid var(--border)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ display: "flex", gap: 8 }}>
                <input type="checkbox" checked={autoLow} onChange={(e) => { setAutoLow(e.target.checked); saveAutoLow(e.target.checked); }} />
                <span>{t.audit_auto_low}</span>
              </label>
              {!autoLow ? <div className="fine">{t.audit_auto_low_off}</div> : null}
              <label style={{ display: "flex", gap: 8 }}>
                <input type="checkbox" checked={mechanical} onChange={(e) => setMechanical(e.target.checked)} />
                <span>{t.audit_mechanical}</span>
              </label>
              <div><b>{t.audit_plan}:</b>{" "}
                {plan && plan.rows.length ? (
                  <span>
                    <span style={{ color: TIER_COLOR.low }}>{t.audit_tier_low}: {sub(t.audit_plan_cmd, { n: counts.low })}</span>{" · "}
                    <span style={{ color: TIER_COLOR.medium }}>{t.audit_tier_medium}/{t.audit_tier_high}: {sub(t.audit_plan_cmd, { n: counts.review })}</span>
                  </span>
                ) : <span className="muted">{t.audit_plan_none}</span>}
              </div>
              {plan && plan.rows.length ? <ul className="fine" style={{ margin: 0, paddingLeft: 18 }}>{plan.rows.map((p) => <li key={p.id}><span style={{ color: TIER_COLOR[p.tier as RiskTier] ?? "inherit" }}>●</span> {p.title}</li>)}</ul> : null}
              {plan && plan.queued > 0 ? <div className="fine">{sub(t.audit_already, { n: plan.queued })}</div> : null}
              <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <button type="button" className="primary" disabled={busy !== null || !plan || plan.rows.length === 0 || plan.rows.length === plan.queued} onClick={apply}>{busy === "apply" ? t.audit_applying : t.audit_apply}</button>
                <button type="button" onClick={() => setShowMd((v) => !v)}>{showMd ? t.audit_hide_md : t.audit_show_md}</button>
              </div>
              {result ? (
                <div role="status" className="fine" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <div>{sub(t.audit_created, { n: result.created.length })}</div>
                  {result.mechanical && "branch" in result.mechanical ? <div>{sub(t.audit_mechanical_done, { n: result.mechanical.files.length, branch: result.mechanical.branch })}</div> : null}
                  {result.mechanical && "error" in result.mechanical ? <div className="error">{sub(t.audit_mechanical_err, { error: result.mechanical.error })}</div> : null}
                  {mechanical && result.mechanical === null ? <div>{t.audit_mechanical_none}</div> : null}
                  {result.started ? <div>{t.audit_started}</div> : result.autoLow && result.startNote ? <div className="error">{t.audit_not_started}: {result.startNote}</div> : null}
                  {result.created.some((c) => c.tier !== "low") ? <div>{t.audit_review_note}</div> : null}
                  <div><button type="button" onClick={onOpenQueue}>{t.audit_open_queue}</button></div>
                </div>
              ) : null}
              {showMd ? <pre className="mono" style={{ whiteSpace: "pre-wrap", maxHeight: 360, overflow: "auto", margin: 0 }}>{data.markdown}</pre> : null}
            </section>
          </>
        ) : null}
      </div>
    </Modal>
  );
}
