import { useEffect, useState } from "react";
import { api } from "../../api";
import { useT } from "../../i18n";
import type { TuningResponse, TuningValues, W3DModelSettings } from "../../types";
import { LIBRARY_ON_DEMAND_KEY } from "./library-skill-mode";

type Draft = Record<keyof TuningValues, string | boolean>;

/** UI-side bounds for the stall watcher inputs. MUST match the server limits (STALL_LIMITS in src); the server still validates on save. */
export const STALL_LIMITS = {
  idleMinutes: { min: 5, max: 240, def: 20 },
  repeatLimit: { min: 3, max: 50, def: 8 },
} as const;

/** Clamp a raw input to STALL_LIMITS: empty/non-numeric -> default, out of range -> nearest bound. */
export function clampStall(raw: string | boolean, lim: { min: number; max: number; def: number }): number {
  const s = String(raw).trim();
  if (s === "") return lim.def;
  const n = Number(s);
  if (!Number.isFinite(n)) return lim.def;
  return Math.min(lim.max, Math.max(lim.min, Math.round(n)));
}

export type StallDraft = Record<string, string | boolean>;

/** Shared checkbox row (the `chk` helper), hoisted to module level so several cards reuse the same markup. */
function chkRow(draft: StallDraft, set: (k: keyof TuningValues, v: string | boolean) => void, k: keyof TuningValues, label: string) {
  return (
    <label className="row tuning-row" key={k}>
      <span>{label}</span>
      <input type="checkbox" aria-label={label} checked={draft[k] === true} onChange={(e) => set(k, e.target.checked)} />
    </label>
  );
}

/** "Bộ canh run" card: detection switch, idle minutes, repeat limit, auto-stop (default off = warn only). */
export function StallTuningGroup({ draft, set }: { draft: StallDraft; set: (k: keyof TuningValues, v: string | boolean) => void }) {
  const { t } = useT();
  const tr = t as Record<string, string>;
  const L = STALL_LIMITS;
  const numRow = (k: keyof TuningValues, label: string, lim: { min: number; max: number }) => (
    <label className="row tuning-row" key={k}>
      <span>{label}</span>
      <input type="number" aria-label={label} step={1} min={lim.min} max={lim.max} value={String(draft[k] ?? "")} onChange={(e) => set(k, e.target.value)} style={{ width: 110 }} />
    </label>
  );
  const chk = (k: keyof TuningValues, label: string) => chkRow(draft, set, k, label);
  return (
    <div className="card">
      <h4>{tr["stall.settings.title"]}</h4>
      <div className="muted">{tr["stall.settings.hint"]}</div>
      {chk("stallWatchEnabled", tr["stall.settings.enabled"]!)}
      {numRow("stallIdleMinutes", tr["stall.settings.idleMinutes"]!, L.idleMinutes)}
      {numRow("stallRepeatLimit", tr["stall.settings.repeatLimit"]!, L.repeatLimit)}
      {chk("stallAutoStop", tr["stall.settings.autoStop"]!)}
    </div>
  );
}

/** "Nạp skill Thư viện theo nhu cầu" checkbox; value read/written through the pure draft helpers. */
export function LibrarySkillModeGroup({ draft, set }: { draft: StallDraft; set: (k: keyof TuningValues, v: string | boolean) => void }) {
  const { t } = useT();
  const tr = t as Record<string, string>;
  return (
    <div className="card">
      {chkRow(draft, set, LIBRARY_ON_DEMAND_KEY, tr["librarySkills.settings.onDemand"]!)}
      <div className="muted">{tr["librarySkills.settings.hint"]}</div>
    </div>
  );
}

function toDraft(v: TuningValues): Draft {
  const d: Record<string, string | boolean> = {};
  for (const [k, val] of Object.entries(v)) d[k] = typeof val === "boolean" ? val : val === null ? "" : String(val);
  return d as Draft;
}

/** Settings tab "Điều chỉnh": every adjustable cost ceiling, default model and idea-agent setting in one form. */
export function TuningSection() {
  const { t } = useT();
  const [info, setInfo] = useState<TuningResponse | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // 3D workshop models: own endpoint; null = not loaded (older server), the card is then hidden.
  const [w3d, setW3d] = useState<W3DModelSettings | null>(null);
  useEffect(() => {
    api.tuning().then((r) => { setInfo(r); setDraft(toDraft(r.values)); }).catch((e: Error) => setError(e.message));
    api.w3dModels().then((r) => setW3d(r.models)).catch(() => setW3d(null));
  }, []);

  if (!info || !draft) return error ? <div className="error">{error}</div> : null;
  const set = (k: keyof TuningValues, v: string | boolean) => { setSaved(false); setDraft({ ...draft, [k]: v }); };

  const num = (k: keyof TuningValues, label: string, opts: { step?: number; min?: number; max?: number; nullable?: boolean; hint?: string } = {}) => (
    <label className="row tuning-row" key={k}>
      <span>{label}{opts.hint ? <span className="muted"> · {opts.hint}</span> : null}</span>
      <input type="number" aria-label={label} step={opts.step ?? 1} min={opts.min ?? 0} {...(opts.max !== undefined ? { max: opts.max } : {})} value={String(draft[k])} placeholder={opts.nullable ? "—" : ""} onChange={(e) => set(k, e.target.value)} style={{ width: 110 }} />
    </label>
  );
  const renderModelOptions = (models: TuningResponse["models"], currentVal?: string) => {
    const extra = currentVal && !models.some((m) => m.id === currentVal) ? <option value={currentVal}>{currentVal}</option> : null;
    return (
      <>
        {models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        {extra}
      </>
    );
  };

  const model = (k: keyof TuningValues, label: string) => (
    <label className="row tuning-row" key={k}>
      <span>{label}</span>
      <select aria-label={label} value={String(draft[k])} onChange={(e) => set(k, e.target.value)}>
        {renderModelOptions(info.models, String(draft[k]))}
      </select>
    </label>
  );
  const check = (k: keyof TuningValues, label: string) => (
    <label className="row tuning-row" key={k}>
      <span>{label}</span>
      <input type="checkbox" aria-label={label} checked={draft[k] === true} onChange={(e) => set(k, e.target.checked)} />
    </label>
  );

  const save = () => {
    setError(null);
    const body: Record<string, number | string | boolean | null> = {};
    for (const [k, v] of Object.entries(draft)) {
      if (typeof v === "boolean" || k.endsWith("Model")) body[k] = v as string | boolean;
      else if (v === "" && (k === "dailyCostWarnUsd" || k === "queueMaxBudgetUsd")) body[k] = null;
      else if (k === "stallIdleMinutes") body[k] = clampStall(v, STALL_LIMITS.idleMinutes);
      else if (k === "stallRepeatLimit") body[k] = clampStall(v, STALL_LIMITS.repeatLimit);
      else body[k] = Number(v);
    }
    api.setTuning(body as Partial<TuningValues>)
      .then(async (r) => {
        setDraft(toDraft(r.values));
        if (w3d) setW3d((await api.setW3DModels({ main: w3d.main ?? "", light: w3d.light ?? "" })).models);
        setSaved(true);
      })
      .catch((e: Error) => setError(e.message));
  };
  const w3dModel = (k: keyof W3DModelSettings, label: string) => (
    <label className="row tuning-row" key={`w3d-${k}`}>
      <span>{label}</span>
      <select aria-label={label} style={{ maxWidth: 260, minWidth: 0 }} value={w3d?.[k] ?? ""} onChange={(e) => { setSaved(false); setW3d({ ...w3d, [k]: e.target.value }); }}>
        <option value="">{t.w3m_default}</option>
        {renderModelOptions(info.models, w3d?.[k] ?? "")}
      </select>
    </label>
  );

  const ceil = Number(draft.maxBudgetUsdCeiling) || info.limits.budgetCeilingMax;
  return (
    <div className="tuning" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="muted">{t.tn_note}</div>
      <div className="card">
        <h4>{t.tn_g_cost}</h4>
        {num("dailyCostWarnUsd", t.tn_daily, { step: 0.5, min: 0.01, nullable: true })}
        {num("queueMaxBudgetUsd", t.tn_queue, { step: 1, min: 0.01, nullable: true })}
        {num("maxBudgetUsdCeiling", t.tn_ceiling, { step: 1, min: 1, max: info.limits.budgetCeilingMax })}
        {num("maxTurnsCeiling", t.tn_turns_ceiling, { min: 10, max: info.limits.turnsCeilingMax })}
      </div>
      <div className="card">
        <h4>{t.tn_g_run}</h4>
        {model("defaultModel", t.tn_model)}
        {num("defaultMaxBudgetUsd", t.tn_budget, { step: 0.5, min: 0.05, max: ceil })}
        {num("defaultMaxTurns", t.tn_turns, { min: 1, max: Number(draft.maxTurnsCeiling) || info.limits.turnsCeilingMax })}
        {num("codingMaxRoleCalls", t.tn_rolecalls, { min: 12, max: info.roleCallsCeiling })}
      </div>
      <div className="card">
        <h4>{t.tn_g_scout}</h4>
        {model("scoutModel", t.tn_scout_model)}
        {num("scoutBudgetUsd", t.tn_scout_budget, { step: 0.5, min: 0.05, max: ceil, hint: t.tn_hint_budget })}
      </div>
      <div className="card">
        <h4>{t.tn_g_idea}</h4>
        {model("splitterModel", t.tn_idea_model)}
        <div className="muted">{t.tn_idea_model_note}</div>
        {num("splitterBudgetUsd", t.tn_idea_budget, { step: 0.5, min: 0.05, max: ceil, hint: t.tn_hint_budget })}
        {check("splitterWebSearch", t.tn_idea_web)}
        {num("splitterMaxWebCalls", t.tn_idea_webcalls, { min: 0, max: info.limits.webCallsMax })}
        {check("replanEnabled", t.tn_replan)}
        {num("replanBudgetUsd", t.tn_replan_budget, { step: 0.5, min: 0.05, max: ceil })}
      </div>
      <div className="card">
        <h4>{t.tn_g_idea_quality}</h4>
        {check("splitterInterview", t.tn_interview_on)}
        {model("interviewModel", t.tn_interview_model)}
        {num("interviewBudgetUsd", t.tn_interview_budget, { step: 0.5, min: 0.05, max: ceil })}
        {check("splitterCritic", t.tn_critic_on)}
        {model("criticModel", t.tn_critic_model)}
        {num("criticBudgetUsd", t.tn_critic_budget, { step: 0.5, min: 0.05, max: ceil })}
        {check("splitterAutoIntegrate", t.tn_auto_integrate)}
        {check("queueLessons", t.tn_lessons)}
      </div>
      <div className="card">
        <h4>{t.tn_g_scope}</h4>
        <div className="muted">{t.tn_scope_note}</div>
        {check("scopeGuardEnabled", t.tn_scope_on)}
        {model("scopeModel", t.tn_scope_model)}
        {num("scopeBudgetUsd", t.tn_scope_budget, { step: 0.1, min: 0.05, max: ceil })}
      </div>
      <StallTuningGroup draft={draft} set={set} />
      <LibrarySkillModeGroup draft={draft} set={set} />
      {w3d ? (
        <div className="card">
          <h4>{t.w3m_title}</h4>
          <div className="muted">{t.w3m_note}</div>
          {w3dModel("main", t.w3m_main)}
          {w3dModel("light", t.w3m_light)}
        </div>
      ) : null}
      <div className="row">
        <button type="button" onClick={save}>{t.tn_save}</button>
        {saved ? <span className="pill ok">{t.tn_saved}</span> : null}
      </div>
      {error ? <div className="error">{error}</div> : null}
    </div>
  );
}
