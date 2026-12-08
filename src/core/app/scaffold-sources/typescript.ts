/**
 * TypeScript skeleton with nothing to install: Node 22.18+ runs .ts files directly (type stripping), so imports end in
 * `.ts` and enums/namespaces are off limits. tsconfig.json is for the editor and for `npx tsc --noEmit` once typescript
 * is installed on purpose. Template text is raw: no backticks or `${` inside.
 */
const VALIDATE = String.raw`export type Item = { id: number; name: string };

export type Checked = { ok: true; value: { name: string } } | { ok: false; error: string };

/** Kiểm tra dữ liệu vào. Thông báo lỗi bằng tiếng Việt. */
export function validateItem(input: unknown): Checked {
  if (typeof input !== "object" || input === null) return { ok: false, error: "Dữ liệu phải là một đối tượng." };
  const raw = (input as { name?: unknown }).name;
  const name = typeof raw === "string" ? raw.trim() : "";
  if (!name) return { ok: false, error: "Thiếu tên." };
  if (name.length > 100) return { ok: false, error: "Tên quá dài (tối đa 100 ký tự)." };
  return { ok: true, value: { name } };
}
`;

const SERVER = String.raw`import http from "node:http";
import type { Server } from "node:http";
import { validateItem } from "./validate.ts";
import type { Item } from "./validate.ts";

function send(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function readJson(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c: Buffer) => {
      data += c.toString("utf8");
      if (data.length > 1e6) reject(new Error("Dữ liệu quá lớn."));
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error("JSON không hợp lệ."));
      }
    });
  });
}

/** Tạo máy chủ. options.token: mã truy cập (mặc định lấy từ API_TOKEN, trống = không kiểm). */
export function createApp(options: { token?: string } = {}): Server {
  const token = options.token ?? process.env.API_TOKEN ?? "";
  const items: Item[] = [];
  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/api/health") return send(res, 200, { ok: true });
    if (url.pathname === "/api/items") {
      if (token && req.headers.authorization !== "Bearer " + token) return send(res, 401, { error: "Thiếu hoặc sai mã truy cập." });
      if (req.method === "GET") return send(res, 200, { items });
      if (req.method === "POST") {
        try {
          const check = validateItem(await readJson(req));
          if (!check.ok) return send(res, 400, { error: check.error });
          const item: Item = { id: items.length + 1, ...check.value };
          items.push(item);
          return send(res, 201, { item });
        } catch (e) {
          return send(res, 400, { error: (e as Error).message });
        }
      }
      return send(res, 405, { error: "Phương thức không được hỗ trợ." });
    }
    return send(res, 404, { error: "Không có đường dẫn này." });
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"))) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, "127.0.0.1", () => console.log("Đang chạy tại http://127.0.0.1:" + port));
}
`;

const SERVER_TEST = String.raw`import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "../src/server.ts";

function start(options?: { token?: string }): Promise<Server> {
  return new Promise((resolve) => {
    const s = createApp(options);
    s.listen(0, "127.0.0.1", () => resolve(s));
  });
}
const base = (s: Server): string => "http://127.0.0.1:" + (s.address() as AddressInfo).port;

test("health trả ok", async () => {
  const s = await start();
  const r = await fetch(base(s) + "/api/health");
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
  s.close();
});

test("thêm mục: thiếu tên bị từ chối, đủ tên thì lưu", async () => {
  const s = await start({ token: "" });
  const post = (body: unknown) => fetch(base(s) + "/api/items", { method: "POST", body: JSON.stringify(body) });
  assert.equal((await post({})).status, 400);
  assert.equal((await post({ name: "A" })).status, 201);
  const list = (await (await fetch(base(s) + "/api/items")).json()) as { items: unknown[] };
  assert.equal(list.items.length, 1);
  s.close();
});

test("có token thì phải gửi đúng mã", async () => {
  const s = await start({ token: "bi-mat" });
  assert.equal((await fetch(base(s) + "/api/items")).status, 401);
  const ok = await fetch(base(s) + "/api/items", { headers: { authorization: "Bearer bi-mat" } });
  assert.equal(ok.status, 200);
  s.close();
});
`;

const CORE = String.raw`/** Phần xử lý chính: hàm thuần, dễ test. Thay bằng việc thật của bạn. */
export function countLines(text: string): number {
  return text.split(/\r?\n/).filter((l) => l.trim() !== "").length;
}
`;

const RUN = String.raw`import fs from "node:fs";
import { countLines } from "./core.ts";

const file = process.argv[2];
if (!file) {
  console.error("Cách dùng: npm start -- <đường dẫn file văn bản>");
  process.exit(1);
}
console.log("Số dòng có chữ: " + countLines(fs.readFileSync(file, "utf8")));
`;

const SCRIPT_TEST = String.raw`import test from "node:test";
import assert from "node:assert/strict";
import { countLines } from "../src/core.ts";

test("đếm dòng có chữ, bỏ dòng trống", () => {
  assert.equal(countLines("a\n\n b \n"), 2);
  assert.equal(countLines(""), 0);
});
`;

const TSCONFIG = JSON.stringify(
  { compilerOptions: { target: "ES2022", module: "NodeNext", moduleResolution: "NodeNext", strict: true, noEmit: true, allowImportingTsExtensions: true, erasableSyntaxOnly: true, skipLibCheck: true, types: ["node"] }, include: ["src", "test"] },
  null,
  2,
) + "\n";

function packageJson(name: string, start: string): string {
  return JSON.stringify({ name: name.toLowerCase(), version: "0.1.0", private: true, type: "module", engines: { node: ">=22.18" }, scripts: { start, test: "node --test" } }, null, 2) + "\n";
}

export function typescriptFiles(template: string, name: string): Record<string, string> {
  if (template === "api") {
    return { "package.json": packageJson(name, "node src/server.ts"), "tsconfig.json": TSCONFIG, ".env.example": "PORT=3000\nAPI_TOKEN=\n", "src/server.ts": SERVER, "src/validate.ts": VALIDATE, "test/server.test.ts": SERVER_TEST };
  }
  if (template === "script") {
    return { "package.json": packageJson(name, "node src/run.ts"), "tsconfig.json": TSCONFIG, "src/core.ts": CORE, "src/run.ts": RUN, "test/core.test.ts": SCRIPT_TEST, "config.example.json": '{\n  "input": "",\n  "output": ""\n}\n' };
  }
  return {};
}
