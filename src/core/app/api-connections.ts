/**
 * API connections of the third tower: each floor is one read-only API (docs/API-NHAN-VIEN-AO.md). The controller
 * stores name, base URL and a read-only token in `<dataDir>/connections.json` (the token never goes back to the UI),
 * calls the API with a short timeout and normalises the answer. Only GET is ever sent.
 */
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import type { Employee, EmployeeResult, EmployeeResultResult, PublicConnection, ResultSection, StaffResult, StaffSnapshot } from "../shared-types.js";

export type { Employee, EmployeeResult, EmployeeResultResult, PublicConnection, ResultSection, StaffResult, StaffSnapshot };

export const DEFAULT_STAFF_PATH = "/api/monitor/nhan-vien-ao";
export const MAX_CONNECTIONS = 5;
export const MAX_EMPLOYEES = 40;
export const STAFF_TIMEOUT_MS = 8000;
export const STAFF_CACHE_MS = 5000;
export const RESULT_TIMEOUT_MS = 20000;
export const RESULT_CACHE_MS = 60000;
export const RESULT_MAX_SECTIONS = 12;
export const RESULT_MAX_ROWS = 1000;
export const RESULT_MAX_COLS = 12;
const EMPLOYEE_ID_RE = /^[A-Za-z0-9._-]{1,60}$/;

export interface Connection {
  id: string;
  name: string;
  baseUrl: string;
  path: string;
  token: string;
  createdAt: number;
}

export function publicView(c: Connection): PublicConnection {
  return { id: c.id, name: c.name, baseUrl: c.baseUrl, path: c.path, hasToken: c.token.length > 0, createdAt: c.createdAt };
}

export type ConnectionInput = { name?: unknown; baseUrl?: unknown; token?: unknown; path?: unknown };

/** Validate user input; messages are Vietnamese because they reach the user. */
export function validateConnectionInput(input: ConnectionInput, existing: readonly Connection[]): { ok: true; value: Omit<Connection, "id" | "createdAt"> } | { ok: false; message: string } {
  const name = typeof input.name === "string" ? input.name.replace(/\s+/g, " ").trim() : "";
  if (!name) return { ok: false, message: "Thiếu tên kết nối." };
  if (name.length > 40) return { ok: false, message: "Tên kết nối tối đa 40 ký tự." };
  if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) return { ok: false, message: "Đã có kết nối trùng tên." };
  if (existing.length >= MAX_CONNECTIONS) return { ok: false, message: `Tối đa ${MAX_CONNECTIONS} kết nối (mỗi kết nối là một tầng).` };
  let url: URL;
  try {
    url = new URL(typeof input.baseUrl === "string" ? input.baseUrl.trim() : "");
  } catch {
    return { ok: false, message: "Địa chỉ API không hợp lệ (ví dụ https://platform.example.com)." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false, message: "Địa chỉ API phải bắt đầu bằng http:// hoặc https://." };
  if (url.username || url.password) return { ok: false, message: "Không đặt tên người dùng/mật khẩu trong địa chỉ; dùng ô token." };
  const rawPath = typeof input.path === "string" && input.path.trim() ? input.path.trim() : DEFAULT_STAFF_PATH;
  if (!rawPath.startsWith("/") || rawPath.includes("..") || rawPath.includes("://") || rawPath.length > 120) return { ok: false, message: "Đường dẫn API phải bắt đầu bằng / và không chứa .. hay địa chỉ đầy đủ." };
  const token = typeof input.token === "string" ? input.token.trim() : "";
  if (token.length > 2000) return { ok: false, message: "Token quá dài." };
  return { ok: true, value: { name, baseUrl: url.origin + url.pathname.replace(/\/+$/, ""), path: rawPath, token } };
}

const int = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const strOrNull = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Lenient parse of the API answer; never throws. Unknown keys are ignored (the contract may grow). */
export function normalizeStaff(raw: unknown): { ok: true; snapshot: StaffSnapshot } | { ok: false; error: string } {
  if (typeof raw !== "object" || raw === null || !Array.isArray((raw as { employees?: unknown }).employees)) {
    return { ok: false, error: "API không trả danh sách nhân viên (thiếu `employees`)." };
  }
  const r = raw as { generatedAt?: unknown; employees: unknown[] };
  const seen = new Set<string>();
  const employees: Employee[] = [];
  for (const item of r.employees) {
    if (employees.length >= MAX_EMPLOYEES) break;
    if (typeof item !== "object" || item === null) continue;
    const e = item as Record<string, unknown>;
    const id = typeof e["id"] === "string" && /^[A-Za-z0-9._-]{1,60}$/.test(e["id"]) ? e["id"] : null;
    const name = strOrNull(e["name"], 60);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    const queueKnown = e["queueKnown"] !== false;
    const c = (typeof e["counts"] === "object" && e["counts"] !== null ? e["counts"] : {}) as Record<string, unknown>;
    const rate = typeof e["failedRate"] === "number" && Number.isFinite(e["failedRate"]) ? Math.min(1, Math.max(0, e["failedRate"])) : null;
    employees.push({
      id,
      name,
      department: strOrNull(e["department"], 30),
      paused: e["paused"] === true,
      queueKnown,
      counts: queueKnown ? { pending: int(c["pending"]), processing: int(c["processing"]), failed: int(c["failed"]), done: int(c["done"]) } : null,
      waitingLock: e["waitingLock"] === true,
      lastFinishedAt: strOrNull(e["lastFinishedAt"], 40),
      avgSeconds: typeof e["avgSeconds"] === "number" && Number.isFinite(e["avgSeconds"]) && e["avgSeconds"] >= 0 ? e["avgSeconds"] : null,
      failedRate: rate,
    });
  }
  return { ok: true, snapshot: { generatedAt: strOrNull(r.generatedAt, 40), employees } };
}

const cell = (v: unknown, max = 400): string => (v === null || v === undefined ? "-" : String(v).slice(0, max));
const strList = (v: unknown, n: number, max = 400): string[] => (Array.isArray(v) ? v.slice(0, n).map((x) => cell(x, max)) : []);
const titleOf = (v: unknown): string => (typeof v === "string" ? v.slice(0, 120) : "");

/** Lenient parse of an employee detail answer; never throws. Only known section types are kept and sizes are capped. */
export function normalizeResult(raw: unknown): { ok: true; result: EmployeeResult } | { ok: false; error: string } {
  if (typeof raw !== "object" || raw === null || !Array.isArray((raw as { sections?: unknown }).sections)) {
    return { ok: false, error: "API không trả kết quả (thiếu `sections`)." };
  }
  const r = raw as { id?: unknown; title?: unknown; generatedAt?: unknown; source?: unknown; sections: unknown[] };
  const sections: ResultSection[] = [];
  for (const item of r.sections) {
    if (sections.length >= RESULT_MAX_SECTIONS) break;
    if (typeof item !== "object" || item === null) continue;
    const s = item as Record<string, unknown>;
    const title = titleOf(s["title"]);
    if (s["type"] === "cards" && Array.isArray(s["items"])) {
      const items = s["items"].slice(0, 24).flatMap((i) => {
        if (typeof i !== "object" || i === null) return [];
        const o = i as Record<string, unknown>;
        return [{ label: cell(o["label"], 80), value: cell(o["value"], 200) }];
      });
      sections.push({ type: "cards", title, items });
    } else if (s["type"] === "table" && Array.isArray(s["columns"]) && Array.isArray(s["rows"])) {
      const columns = strList(s["columns"], RESULT_MAX_COLS, 80);
      const rows = s["rows"].slice(0, RESULT_MAX_ROWS).flatMap((row) => (Array.isArray(row) ? [columns.map((_, i) => cell(row[i]))] : []));
      const ps = typeof s["pageSize"] === "number" && Number.isFinite(s["pageSize"]) ? Math.min(100, Math.max(5, Math.floor(s["pageSize"]))) : 20;
      sections.push({ type: "table", title, columns, rows, pageSize: ps, filterable: s["filterable"] !== false });
    } else if (s["type"] === "list") {
      sections.push({ type: "list", title, items: strList(s["items"], 100) });
    } else if (s["type"] === "text") {
      sections.push({ type: "text", title, text: cell(s["text"], 4000) });
    }
  }
  return {
    ok: true,
    result: {
      id: cell(r.id, 60),
      title: titleOf(r.title),
      generatedAt: typeof r.generatedAt === "string" ? r.generatedAt.slice(0, 40) : null,
      source: typeof r.source === "string" ? r.source.slice(0, 40) : null,
      sections,
    },
  };
}

type FetchLike = (url: string, init: { method: "GET"; headers: Record<string, string>; signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** One GET to the connection's API. Never throws; failure is `{ ok: false, error }`. */
export async function fetchStaff(c: Connection, fetchImpl: FetchLike = fetch as unknown as FetchLike, timeoutMs = STAFF_TIMEOUT_MS): Promise<StaffResult> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { accept: "application/json" };
    if (c.token) headers["authorization"] = `Bearer ${c.token}`;
    const res = await fetchImpl(c.baseUrl + c.path, { method: "GET", headers, signal: ctl.signal });
    if (res.status === 401 || res.status === 403) return { ok: false, status: res.status, error: "API từ chối token (kiểm tra token chỉ-đọc còn hiệu lực và đúng quyền)." };
    if (!res.ok) return { ok: false, status: res.status, error: `API trả mã ${res.status}.` };
    const parsed = normalizeStaff(await res.json());
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return { ok: true, fetchedAt: Date.now(), ...parsed.snapshot };
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    return { ok: false, error: aborted ? `API không phản hồi trong ${Math.round(timeoutMs / 1000)} giây.` : "Không kết nối được tới API: " + (e instanceof Error ? e.message : String(e)) };
  } finally {
    clearTimeout(timer);
  }
}

/** One GET of an employee's detail ({path}/{id}/ket-qua). Read-only like everything else here; never throws. */
export async function fetchEmployeeResult(c: Connection, employeeId: string, fetchImpl: FetchLike = fetch as unknown as FetchLike, timeoutMs = RESULT_TIMEOUT_MS): Promise<EmployeeResultResult> {
  if (!EMPLOYEE_ID_RE.test(employeeId)) return { ok: false, error: "Mã nhân viên không hợp lệ." };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { accept: "application/json" };
    if (c.token) headers["authorization"] = `Bearer ${c.token}`;
    const res = await fetchImpl(`${c.baseUrl}${c.path}/${encodeURIComponent(employeeId)}/ket-qua`, { method: "GET", headers, signal: ctl.signal });
    if (res.status === 401 || res.status === 403) return { ok: false, status: res.status, error: "API từ chối token (kiểm tra token chỉ-đọc còn hiệu lực và đúng quyền)." };
    if (res.status === 404) return { ok: false, status: 404, error: "API này chưa có trang kết quả cho nhân viên này." };
    if (!res.ok) return { ok: false, status: res.status, error: `API trả mã ${res.status}.` };
    const parsed = normalizeResult(await res.json());
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return { ok: true, fetchedAt: Date.now(), ...parsed.result };
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    return { ok: false, error: aborted ? `API không phản hồi trong ${Math.round(timeoutMs / 1000)} giây.` : "Không kết nối được tới API: " + (e instanceof Error ? e.message : String(e)) };
  } finally {
    clearTimeout(timer);
  }
}

/** File store with a short per-connection cache so several browser tabs do not multiply calls to the API. */
export class ConnectionStore {
  private readonly cache = new Map<string, { at: number; result: StaffResult }>();
  private readonly resultCache = new Map<string, { at: number; result: EmployeeResultResult }>();
  constructor(
    private readonly dataDir: string,
    private readonly fetchImpl?: FetchLike,
  ) {}

  private file(): string {
    return path.join(this.dataDir, "connections.json");
  }

  list(): Connection[] {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file(), "utf8")) as unknown;
      if (!Array.isArray(raw)) return [];
      return raw.filter((c): c is Connection => typeof c === "object" && c !== null && typeof (c as Connection).id === "string" && typeof (c as Connection).baseUrl === "string");
    } catch {
      return [];
    }
  }

  private save(list: Connection[]): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.file(), JSON.stringify(list, null, 2), "utf8");
  }

  get(id: string): Connection | undefined {
    return this.list().find((c) => c.id === id);
  }

  add(input: ConnectionInput): Connection {
    const list = this.list();
    const v = validateConnectionInput(input, list);
    if (!v.ok) throw new Error(v.message);
    const conn: Connection = { id: "c-" + randomBytes(5).toString("hex"), createdAt: Date.now(), ...v.value };
    this.save([...list, conn]);
    return conn;
  }

  remove(id: string): boolean {
    const list = this.list();
    const next = list.filter((c) => c.id !== id);
    if (next.length === list.length) return false;
    this.save(next);
    this.cache.delete(id);
    for (const k of [...this.resultCache.keys()]) if (k.startsWith(`${id}|`)) this.resultCache.delete(k);
    return true;
  }

  /** Detail of one employee, cached for a minute (the API may take a few seconds); `fresh` bypasses the cache. */
  async result(id: string, employeeId: string, fresh = false): Promise<EmployeeResultResult | null> {
    const c = this.get(id);
    if (!c) return null;
    const key = `${id}|${employeeId}`;
    const hit = this.resultCache.get(key);
    if (!fresh && hit && Date.now() - hit.at < RESULT_CACHE_MS) return hit.result;
    const result = await fetchEmployeeResult(c, employeeId, this.fetchImpl);
    if (result.ok) this.resultCache.set(key, { at: Date.now(), result });
    return result;
  }

  async staff(id: string): Promise<StaffResult | null> {
    const c = this.get(id);
    if (!c) return null;
    const hit = this.cache.get(id);
    if (hit && Date.now() - hit.at < STAFF_CACHE_MS) return hit.result;
    const result = await fetchStaff(c, this.fetchImpl);
    this.cache.set(id, { at: Date.now(), result });
    return result;
  }
}
