import { useState } from "react";
import { useT } from "../../i18n";
import { freshnessBadgeView } from "../../run/branchFreshness";
import type { BranchFreshness } from "../../types";
import { MergePrecheckFiles } from "../run/MergePrecheckBadge";

export interface BranchFreshnessViewProps {
  freshness: BranchFreshness | null | undefined;
  cmdStatus?: string;
  compact?: boolean;
  busy?: boolean;
  /** Files are listed only while open; the verdict toggles it. */
  open: boolean;
  onToggle: () => void;
  onUpdate?: () => void;
  onRecheck?: () => void;
  /** Asked right before onUpdate runs; false cancels. */
  confirmUpdate: () => boolean;
}

/** Stateless badge: what the freshness of a committed branch looks like. */
export function BranchFreshnessView(p: BranchFreshnessViewProps) {
  const { t } = useT();
  const v = freshnessBadgeView(p.freshness, p.cmdStatus);
  if (!v.show) return null;
  const behind = v.behind > 0 ? ` · ${t.freshness_behind.split("{n}").join(String(v.behind))}` : "";
  const oldGit = p.freshness?.mergeTreeSupported === false;
  const hasFiles = v.files.length > 0;
  return (
    <span className="branch-freshness">
      <span
        className={`verdict ${v.tone}`}
        title={p.compact ? v.files.join(", ") || undefined : undefined}
        {...(!p.compact && hasFiles ? { onClick: p.onToggle, style: { cursor: "pointer" } } : {})}
      >
        {t[v.labelKey]}{behind}
      </span>
      {oldGit && !p.compact && <span className="muted"> {t.freshness_oldGit}</span>}
      {!p.compact && <MergePrecheckFiles files={v.files} open={p.open && hasFiles} />}
      {!p.compact && v.canUpdate && p.onUpdate && (
        <button
          type="button"
          className="mini"
          disabled={p.busy}
          onClick={() => {
            if (p.confirmUpdate()) p.onUpdate?.();
          }}
        >
          {t.freshness_update}
        </button>
      )}
      {!p.compact && p.onRecheck && (
        <button type="button" className="mini" disabled={p.busy} onClick={p.onRecheck}>{t.freshness_recheck}</button>
      )}
    </span>
  );
}

/** Badge with its own open/closed state; the caller (QueuePanel) already confirms the update. */
export function BranchFreshnessBadge(p: Omit<BranchFreshnessViewProps, "open" | "onToggle" | "confirmUpdate">) {
  const [open, setOpen] = useState(false);
  return <BranchFreshnessView {...p} open={open} onToggle={() => setOpen((o) => !o)} confirmUpdate={() => true} />;
}
