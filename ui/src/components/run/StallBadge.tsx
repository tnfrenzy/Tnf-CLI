import { useEffect, useRef, useState } from "react";
import { api } from "../../api";
import { useT } from "../../i18n";
import { stallBadgeView } from "../../run/stallBadge";
import type { RunStallInfo } from "../../run/stallBadge";

export type StallBadgeViewProps = {
  badgeLabel: string;
  reasonLabel: string;
  sinceLabel: string;
  stopLabel: string;
  dismissLabel: string;
  detail?: string | undefined;
  compact?: boolean | undefined;
  busy?: boolean | undefined;
  error?: string | null;
  onStop?: () => void;
  onDismiss?: () => void;
};

export function StallBadgeView(p: StallBadgeViewProps) {
  const btnClass = p.compact ? "btn-sm" : undefined;
  const buttons = (
    <>
      <button type="button" className={btnClass} disabled={p.busy} onClick={p.onStop}>{p.stopLabel}</button>{" "}
      <button type="button" className={btnClass} disabled={p.busy} onClick={p.onDismiss}>{p.dismissLabel}</button>
    </>
  );

  if (p.compact) {
    return (
      <span>
        <span className="verdict err">{p.badgeLabel}</span> {buttons}
        {p.error ? <small className="muted"> {p.error}</small> : null}
      </span>
    );
  }

  return (
    <div>
      <span className="verdict err">{p.badgeLabel}</span> {p.reasonLabel} <span className="muted">{p.sinceLabel}</span>
      {p.detail ? <div className="muted">{p.detail}</div> : null}
      <div>{buttons}</div>
      {p.error ? <div className="muted">{p.error}</div> : null}
    </div>
  );
}

export function StallBadge({
  run,
  compact,
  onChanged,
}: {
  run: { id: string; status: string; stall?: RunStallInfo | null };
  compact?: boolean;
  onChanged?: () => void;
}) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const view = stallBadgeView(run, Date.now());
  if (!view.show || !view.reasonKey) return null;

  const act = async (kind: "stop" | "dismiss") => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === "stop") await api.cancel(run.id);
      else await api.dismissStall(run.id);
      onChanged?.();
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  return (
    <StallBadgeView
      badgeLabel={t["stall.badge"]}
      reasonLabel={t[view.reasonKey]}
      sinceLabel={t["stall.since"].split("{minutes}").join(String(view.minutesAgo))}
      stopLabel={t["stall.stop"]}
      dismissLabel={t["stall.dismiss"]}
      detail={run.stall?.detail}
      compact={compact}
      busy={busy}
      error={error}
      onStop={() => void act("stop")}
      onDismiss={() => void act("dismiss")}
    />
  );
}
