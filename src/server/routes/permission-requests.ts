import { type IncomingMessage, type ServerResponse } from "node:http";
import { PASS, type RouteResult, errorMessage, json } from "../http-util.js";
import { PermissionRequestError } from "../../core/run/run-permission-requests.js";
import type { ApiContext } from "../api-context.js";

/** `/api/permission-requests`: grants a finished run was denied, waiting for the user's yes/no (the notices card). */
export async function handlePermissionRequestRoutes(ctx: ApiContext, req: IncomingMessage, res: ServerResponse, url: URL): Promise<RouteResult> {
  const { manager } = ctx;
  const method = req.method ?? "GET";
  const p = url.pathname;
  if (p === "/api/permission-requests" && method === "GET") return json(res, 200, { requests: manager.listPermissionRequests() });
  const m = /^\/api\/permission-requests\/([^/]+)\/(approve|dismiss)$/.exec(p);
  if (!m || method !== "POST") return PASS;
  const id = decodeURIComponent(m[1]!);
  try {
    if (m[2] === "approve") return json(res, 200, manager.approvePermissionRequest(id));
    return json(res, 200, { request: manager.dismissPermissionRequest(id) });
  } catch (e) {
    const status = e instanceof PermissionRequestError ? e.status : 400;
    return json(res, status, { error: status === 404 ? "not_found" : "bad_request", ...errorMessage(e) });
  }
}
