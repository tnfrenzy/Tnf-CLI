/**
 * Collects secret values from a workspace's .env files so the run stream can redact them. Values are never logged and
 * never put in an error: unreadable or unsafe files are skipped silently.
 */
import fs from "node:fs";
import path from "node:path";
import { looksLikePlaceholder } from "../audit/audit-security.js";

const MAX_BYTES = 64 * 1024;
const MIN_LEN = 8;
const TEMPLATE_PARTS = new Set(["example", "sample", "template", "dist"]);
const SENSITIVE_NAME = /(KEY|TOKEN|SECRET|PASSWORD|PASSWD|PAT|AUTH)/i;

interface EnvEntry {
  name: string;
  value: string;
}

function isEnvFileName(base: string): boolean {
  if (base === ".env") return true;
  if (!base.startsWith(".env.") || base.length === 5) return false;
  return !base
    .slice(5)
    .toLowerCase()
    .split(".")
    .some((part) => TEMPLATE_PARTS.has(part));
}

function readCapped(file: string): string | null {
  let fd: number | undefined;
  try {
    fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(MAX_BYTES);
    const n = fs.readSync(fd, buf, 0, MAX_BYTES, 0);
    return buf.subarray(0, n).toString("utf8");
  } catch {
    return null;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/** Safe text of a relative .env path, or null when it is not an allowed, in-root, non-symlink file. */
function readEnvFile(rootDir: string, rel: string): string | null {
  if (!isEnvFileName(path.basename(rel)) || path.isAbsolute(rel)) return null;
  if (rel.split(/[\/]/).includes("..")) return null;
  try {
    const file = path.resolve(rootDir, rel);
    const root = fs.realpathSync(rootDir);
    if (fs.lstatSync(file).isSymbolicLink()) return null;
    const real = fs.realpathSync(file);
    const inner = path.relative(root, real);
    if (inner.startsWith("..") || path.isAbsolute(inner)) return null;
    return readCapped(real);
  } catch {
    return null;
  }
}

function parseEnv(text: string): EnvEntry[] {
  const out: EnvEntry[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*(.*)$/.exec(raw);
    if (!m) continue;
    const name = m[1] ?? "";
    let v = (m[2] ?? "").trim();
    const q = v[0];
    if (q === '"' || q === "'") {
      const end = v.indexOf(q, 1);
      v = end > 0 ? v.slice(1, end) : v.slice(1);
    } else {
      const hash = v.search(/\s#/);
      v = (hash >= 0 ? v.slice(0, hash) : v).trim();
    }
    out.push({ name, value: v });
  }
  return out;
}

function collect(rootDir: string, relPaths: string[], accept: (name: string) => boolean): string[] {
  const seen = new Set<string>();
  for (const rel of relPaths) {
    const text = readEnvFile(rootDir, rel);
    if (text === null) continue;
    for (const { name, value } of parseEnv(text)) {
      if (accept(name) && value.length >= MIN_LEN && !looksLikePlaceholder(value)) seen.add(value);
    }
  }
  return [...seen];
}

/** Every long, non-placeholder value from the given .env files (relative to rootDir). */
export function collectEnvSecretValues(rootDir: string, relPaths: string[]): string[] {
  return collect(rootDir, relPaths, () => true);
}

/** Like collectEnvSecretValues but only for variables whose name looks sensitive. */
export function collectSensitiveEnvValues(rootDir: string, relPaths: string[]): string[] {
  return collect(rootDir, relPaths, (name) => SENSITIVE_NAME.test(name));
}

/** Long, non-placeholder values of sensitive-looking variables of an environment map (child or process env). */
export function collectSensitiveEnvMapValues(env: Record<string, string | undefined>): string[] {
  const seen = new Set<string>();
  for (const [name, value] of Object.entries(env)) {
    if (value !== undefined && SENSITIVE_NAME.test(name) && value.length >= MIN_LEN && !looksLikePlaceholder(value)) seen.add(value);
  }
  return [...seen];
}
