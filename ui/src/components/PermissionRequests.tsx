import { useCallback, useEffect, useState } from "react";
import { useT } from "../i18n";
import { api } from "../api";
import type { PermissionRequest } from "../../../src/core/shared-types";

const POLL_MS = 10_000;

/** Pending permission requests (grants a finished run was denied), refreshed every few seconds and after each answer. */
export function usePermissionRequests(): { requests: PermissionRequest[]; reload: () => void } {
  const [requests, setRequests] = useState<PermissionRequest[]>([]);
  const reload = useCallback(() => {
    api.permissionRequests().then((r) => setRequests(r.requests), () => undefined);
  }, []);
  useEffect(() => {
    reload();
    const timer = setInterval(reload, POLL_MS);
    return () => clearInterval(timer);
  }, [reload]);
  return { requests, reload };
}

export function PermissionRequestList(props: { requests: PermissionRequest[]; reload: () => void }) {
  const { t } = useT();
  const [err, setErr] = useState("");
  const answer = (id: string, ok: boolean) => {
    setErr("");
    (ok ? api.approvePermission(id) : api.dismissPermission(id)).then(props.reload, (e: unknown) => {
      setErr(e instanceof Error ? e.message : String(e));
      props.reload();
    });
  };
  const text = (r: PermissionRequest): string => {
    const tpl = r.kind === "dir" ? t.perm_dir : r.kind === "command" ? t.perm_command : t.perm_make_coding;
    return tpl.replace("{project}", r.project).replace("{value}", r.kind === "command" ? r.value.replace(/^Bash\(|\)$/g, "") : r.value).replace("{detail}", r.detail).replace("{command}", r.commandId ?? "");
  };
  if (props.requests.length === 0 && !err) return null;
  return (
    <div className="perm-list" style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 6 }}>
      {props.requests.map((r) => (
        <div key={r.id} className="fine" role="alert" style={{ borderLeft: "3px solid var(--warn, #d9a400)", paddingLeft: 6 }}>
          <div>🔑 {text(r)}</div>
          <div style={{ marginTop: 3 }}>
            <button type="button" className="mini" onClick={() => answer(r.id, true)}>{r.kind === "make-coding" ? t.perm_approve_coding : t.perm_approve}</button>{" "}
            <button type="button" className="mini" onClick={() => answer(r.id, false)}>{t.perm_dismiss}</button>
          </div>
        </div>
      ))}
      {err ? <div className="fine" style={{ color: "var(--err)" }}>{err}</div> : null}
    </div>
  );
}
