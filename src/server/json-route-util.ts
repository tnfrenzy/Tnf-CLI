import type { IncomingMessage, ServerResponse } from "node:http";

// Helpers shared by route modules that throw their own typed errors (materials-routes, variants-routes).

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const data = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(data), "cache-control": "no-store" });
  res.end(data);
}

/** Body bytes up to `limit`. Over the limit the rest is drained (so the 413 can still be sent) and `tooBig()` is thrown. */
export function readCappedBody(req: IncomingMessage, limit: number, tooBig: () => Error): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let over = false;
    req.on("data", (c: Buffer) => {
      if (over) return;
      size += c.length;
      if (size > limit) {
        over = true;
        chunks.length = 0;
        req.resume();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => (over ? reject(tooBig()) : resolve(Buffer.concat(chunks))));
    req.on("error", reject);
  });
}

/** A JSON object body (empty body = {}). `mkErr` builds the route's own error type. */
export async function readJsonObject(req: IncomingMessage, limit: number, mkErr: (message: string, status?: 413) => Error): Promise<Record<string, unknown>> {
  const raw = await readCappedBody(req, limit, () => mkErr("Nội dung quá lớn.", 413));
  if (raw.length === 0) return {};
  let v: unknown;
  try {
    v = JSON.parse(raw.toString("utf8"));
  } catch {
    throw mkErr("JSON không hợp lệ.");
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) throw mkErr("Nội dung phải là một đối tượng JSON.");
  return v as Record<string, unknown>;
}

/** A string header, percent-decoded when possible, trimmed. */
export function decodedHeader(req: IncomingMessage, name: string): string {
  const h = req.headers[name];
  if (typeof h !== "string") return "";
  try {
    return decodeURIComponent(h).trim();
  } catch {
    return h.trim();
  }
}
