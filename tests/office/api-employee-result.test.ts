import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConnectionStore, fetchEmployeeResult, normalizeResult, type Connection } from "../../src/core/app/api-connections.js";
import { ResultSections, pageRows } from "../../ui/src/components/office/EmployeeResultModal.js";
import type { ResultSection } from "../../src/core/shared-types.js";

const conn = (over: Partial<Connection> = {}): Connection => ({ id: "c-1", name: "Intel", baseUrl: "http://127.0.0.1:8000", path: "/api/monitor/nhan-vien-ao", token: "bi-mat", createdAt: 0, ...over });
const fakeFetch = (status: number, body: unknown, seen?: { url?: string; headers?: Record<string, string> }) => async (url: string, init: { headers: Record<string, string> }) => {
  if (seen) { seen.url = url; seen.headers = init.headers; }
  return { ok: status >= 200 && status < 300, status, json: async () => body };
};

describe("normalizeResult", () => {
  it("keeps the four known section types and drops unknown or malformed ones", () => {
    const r = normalizeResult({
      id: "thi-truong", title: "Thị trường", generatedAt: "2026-11-30T00:00:00Z", source: "snapshot",
      sections: [
        { type: "cards", title: "Tổng quan", items: [{ label: "CAGR", value: "6%" }, 5] },
        { type: "table", title: "T", columns: ["a", "b"], rows: [["1", "2"], ["x"], "bad", [null, 3]], pageSize: 20, filterable: true },
        { type: "list", title: "L", items: ["x", "y"] },
        { type: "text", title: "Tx", text: "hello" },
        { type: "html", title: "no", html: "<script>alert(1)</script>" },
        "junk",
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.result.sections.map((s) => s.type)).toEqual(["cards", "table", "list", "text"]);
    const cards = r.result.sections[0]!;
    expect(cards.type === "cards" && cards.items).toEqual([{ label: "CAGR", value: "6%" }]);
    const table = r.result.sections[1]!;
    expect(table.type === "table" && table.rows).toEqual([["1", "2"], ["x", "-"], ["-", "3"]]);
  });

  it("caps rows, columns and page size; rejects an answer without sections", () => {
    const rows = Array.from({ length: 1500 }, (_, i) => [String(i)]);
    const r = normalizeResult({ sections: [{ type: "table", title: "t", columns: Array.from({ length: 30 }, (_, i) => `c${i}`), rows, pageSize: 5000 }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const t = r.result.sections[0]!;
    expect(t.type === "table" && t.rows.length).toBe(1000);
    expect(t.type === "table" && t.columns.length).toBe(12);
    expect(t.type === "table" && t.pageSize).toBe(100);
    expect(normalizeResult({ title: "x" }).ok).toBe(false);
    expect(normalizeResult(null).ok).toBe(false);
  });
});

describe("fetchEmployeeResult", () => {
  it("GETs {baseUrl}{path}/{id}/ket-qua with the Bearer token", async () => {
    const seen: { url?: string; headers?: Record<string, string> } = {};
    const r = await fetchEmployeeResult(conn(), "thi-truong", fakeFetch(200, { sections: [{ type: "text", title: "t", text: "ok" }] }, seen));
    expect(r.ok).toBe(true);
    expect(seen.url).toBe("http://127.0.0.1:8000/api/monitor/nhan-vien-ao/thi-truong/ket-qua");
    expect(seen.headers?.["authorization"]).toBe("Bearer bi-mat");
  });

  it("refuses unsafe ids without calling the API", async () => {
    let called = false;
    const f = async () => { called = true; return { ok: true, status: 200, json: async () => ({}) }; };
    for (const id of ["../x", "a/b", "", "a b", "x".repeat(61)]) expect((await fetchEmployeeResult(conn(), id, f)).ok).toBe(false);
    expect(called).toBe(false);
  });

  it("maps 401, 404 and other failures to readable errors", async () => {
    const e401 = await fetchEmployeeResult(conn(), "x", fakeFetch(401, {}));
    expect(!e401.ok && e401.status).toBe(401);
    const e404 = await fetchEmployeeResult(conn(), "x", fakeFetch(404, {}));
    expect(!e404.ok && e404.status).toBe(404);
    const e500 = await fetchEmployeeResult(conn(), "x", fakeFetch(500, {}));
    expect(!e500.ok && e500.error).toContain("500");
    const bad = await fetchEmployeeResult(conn(), "x", fakeFetch(200, { nope: 1 }));
    expect(bad.ok).toBe(false);
  });
});

describe("ConnectionStore.result", () => {
  it("caches a successful answer for a minute, `fresh` bypasses it, and unknown connections give null", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-res-"));
    let calls = 0;
    const store = new ConnectionStore(dir, async () => { calls++; return { ok: true, status: 200, json: async () => ({ sections: [{ type: "text", title: "t", text: "ok" }] }) }; });
    const c = store.add({ name: "Intel", baseUrl: "http://127.0.0.1:8000", token: "t" });
    expect((await store.result(c.id, "thi-truong"))?.ok).toBe(true);
    await store.result(c.id, "thi-truong");
    expect(calls).toBe(1);
    await store.result(c.id, "thi-truong", true);
    expect(calls).toBe(2);
    expect(await store.result("c-none", "thi-truong")).toBeNull();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("pageRows", () => {
  const rows = Array.from({ length: 45 }, (_, i) => [`kw ${i}`, i % 2 ? "odd" : "even"]);
  it("pages 20 rows at a time and clamps the page", () => {
    expect(pageRows(rows, "", 1, 20).rows).toHaveLength(20);
    expect(pageRows(rows, "", 3, 20).rows).toHaveLength(5);
    expect(pageRows(rows, "", 99, 20).page).toBe(3);
    expect(pageRows(rows, "", 1, 20).pages).toBe(3);
  });
  it("filters in any cell, case-insensitively", () => {
    const f = pageRows(rows, "ODD", 1, 20);
    expect(f.matched).toBe(22);
    expect(pageRows(rows, "zzz", 1, 20).matched).toBe(0);
  });
});

describe("ResultSections render", () => {
  it("draws text as text, never as HTML", () => {
    const sections: ResultSection[] = [
      { type: "cards", title: "Tổng", items: [{ label: "CAGR", value: "6%" }] },
      { type: "table", title: "Bảng", columns: ["Từ khóa"], rows: [["<img src=x onerror=alert(1)>"]], pageSize: 20, filterable: true },
      { type: "list", title: "DS", items: ["một", "hai"] },
      { type: "text", title: "Ghi chú", text: "<script>alert(2)</script>" },
    ];
    const html = renderToStaticMarkup(createElement(ResultSections, { sections }));
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("6%");
    expect(html).toContain("một");
  });
});
