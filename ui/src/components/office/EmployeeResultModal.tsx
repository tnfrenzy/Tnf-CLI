import { useEffect, useMemo, useState } from "react";
import { api } from "../../api";
import { useT } from "../../i18n";
import { Modal } from "../common/Modal";
import { downloadXlsx, xlsxFileName } from "../../lib/xlsx";
import type { EmployeeResultResult, ResultSection } from "../../../../src/core/shared-types";

type TableSection = Extract<ResultSection, { type: "table" }>;

/** Pure: rows matching `query` in any cell (case-insensitive), then the page slice. */
export function pageRows(rows: readonly string[][], query: string, page: number, pageSize: number): { rows: string[][]; matched: number; pages: number; page: number } {
  const q = query.trim().toLowerCase();
  const matched = q ? rows.filter((r) => r.some((c) => c.toLowerCase().includes(q))) : [...rows];
  const pages = Math.max(1, Math.ceil(matched.length / pageSize));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: matched.slice((p - 1) * pageSize, p * pageSize), matched: matched.length, pages, page: p };
}

const sub = (s: string, vars: Record<string, number>): string => Object.entries(vars).reduce((acc, [k, v]) => acc.replace(`{${k}}`, String(v)), s);

function ResultTable({ s, fileBase }: { s: TableSection; fileBase: string }) {
  const { t } = useT();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const view = useMemo(() => pageRows(s.rows, q, page, s.pageSize), [s.rows, q, page, s.pageSize]);
  return (
    <div className="api-res-table">
      <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {s.filterable ? (
          <input type="search" value={q} placeholder={t.api_res_search} onChange={(e) => { setQ(e.target.value); setPage(1); }} style={{ minWidth: 220 }} />
        ) : null}
        <span className="fine">{sub(t.api_res_count, { n: view.matched, total: s.rows.length })}</span>
        <button
          type="button"
          onClick={() => downloadXlsx(xlsxFileName(`${fileBase}-${s.title || "table"}`), [{ name: s.title || "Sheet", columns: s.columns, rows: pageRows(s.rows, q, 1, Number.MAX_SAFE_INTEGER).rows }])}
        >
          {t.api_res_export}
        </button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="api-table api-res">
          <thead>
            <tr>{s.columns.map((c, i) => <th key={i}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {view.rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => <td key={j} className={c.length <= 14 ? "short" : "long"} title={c.length > 40 ? c : undefined}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view.matched === 0 ? <div className="muted">{t.api_res_no_match}</div> : null}
      {view.pages > 1 ? (
        <div className="row" style={{ gap: 8, alignItems: "center" }}>
          <button type="button" disabled={view.page <= 1} onClick={() => setPage(view.page - 1)}>{t.api_res_prev}</button>
          <span className="fine">{sub(t.api_res_page, { p: view.page, n: view.pages })}</span>
          <button type="button" disabled={view.page >= view.pages} onClick={() => setPage(view.page + 1)}>{t.api_res_next}</button>
        </div>
      ) : null}
    </div>
  );
}

/** Draws the generic sections an API employee detail is made of. React text nodes only: nothing from the API is injected as HTML. */
export function ResultSections({ sections, fileBase = "ket-qua" }: { sections: readonly ResultSection[]; fileBase?: string }) {
  const { t } = useT();
  if (sections.length === 0) return <div className="muted">{t.api_res_empty}</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {sections.map((s, i) => (
        <section key={i}>
          {s.title ? <h4 style={{ margin: "0 0 6px" }}>{s.title}</h4> : null}
          {s.type === "cards" ? (
            <div className="api-res-cards" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8 }}>
              {s.items.map((c, j) => (
                <div key={j} className="api-res-card" style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px" }}>
                  <div className="fine">{c.label}</div>
                  <div style={{ fontWeight: 600 }}>{c.value}</div>
                </div>
              ))}
            </div>
          ) : null}
          {s.type === "table" ? <ResultTable s={s} fileBase={fileBase} /> : null}
          {s.type === "list" ? <ul style={{ margin: 0, paddingLeft: 18 }}>{s.items.map((x, j) => <li key={j}>{x}</li>)}</ul> : null}
          {s.type === "text" ? <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{s.text}</p> : null}
        </section>
      ))}
    </div>
  );
}

/** Detail of one API employee (click a row of the floor table). Loads once on open; "Refresh" bypasses the 1-minute cache. */
export function EmployeeResultModal({ connId, employeeId, name, onClose }: { connId: string; employeeId: string; name: string; onClose: () => void }) {
  const { t } = useT();
  const [res, setRes] = useState<EmployeeResultResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setRes(null);
    setErr(null);
    api.connectionEmployeeResult(connId, employeeId, tick > 0).then((r) => alive && setRes(r)).catch((e: Error) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [connId, employeeId, tick]);

  return (
    <Modal size="large" title={res && res.ok && res.title ? res.title : name} sub={name} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {err ? <div className="error" role="alert">{err}</div> : null}
        {res && !res.ok ? <div className="error" role="alert">{t.api_down}: {res.error}</div> : null}
        {!res && !err ? <div className="muted">{t.api_res_loading}</div> : null}
        {res && res.ok ? (
          <>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span className="fine">
                {res.source ? `${t.api_res_source}: ${res.source}` : ""}{res.source && res.generatedAt ? " · " : ""}{res.generatedAt ? `${t.api_res_updated}: ${res.generatedAt}` : ""}
              </span>
              <button type="button" onClick={() => setTick((n) => n + 1)}>{t.api_res_refresh}</button>
            </div>
            <ResultSections sections={res.sections} fileBase={employeeId} />
          </>
        ) : null}
      </div>
    </Modal>
  );
}
