import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { collectEnvSecretValues, collectSensitiveEnvValues } from "../../src/core/run/redact-env";
import { fakeToken } from "./redact-fixtures";

let dir: string;
let outside: string;
const a = fakeToken("ab", 20);
const b = fakeToken("cd", 24);
const c = fakeToken("ef", 16);
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "redact-env-"));
  outside = fs.mkdtempSync(path.join(os.tmpdir(), "redact-out-"));
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.rmSync(outside, { recursive: true, force: true });
});

describe("collectEnvSecretValues", () => {
  it("reads .env and .env.local, skips .env.example, dedupes", () => {
    fs.writeFileSync(path.join(dir, ".env"), `export API_KEY="${a}"\nOTHER='${b}' # note\nDUP=${a}\n# C=${c}\n`);
    fs.writeFileSync(path.join(dir, ".env.local"), `LOCAL=${c}\n`);
    fs.writeFileSync(path.join(dir, ".env.example"), `X=${fakeToken("zz", 20)}\n`);
    const got = collectEnvSecretValues(dir, [".env", ".env.local", ".env.example", "notes.txt"]);
    expect(got.sort()).toEqual([a, b, c].sort());
  });

  it("drops short and placeholder values", () => {
    fs.writeFileSync(path.join(dir, ".env"), `A=short\nB=your_key_here_123\nC=${a}\n`);
    expect(collectEnvSecretValues(dir, [".env"])).toEqual([a]);
  });

  it("drops traversal and symlinks", () => {
    fs.writeFileSync(path.join(outside, ".env"), `A=${a}\n`);
    const rel = path.relative(dir, path.join(outside, ".env"));
    expect(collectEnvSecretValues(dir, [rel])).toEqual([]);
    try {
      fs.symlinkSync(path.join(outside, ".env"), path.join(dir, ".env.link"));
      expect(collectEnvSecretValues(dir, [".env.link"])).toEqual([]);
    } catch {
      /* symlinks unavailable on this machine */
    }
  });

  it("caps reads at 64KB", () => {
    fs.writeFileSync(path.join(dir, ".env"), `${"#".repeat(70000)}\nA=${a}\n`);
    expect(collectEnvSecretValues(dir, [".env"])).toEqual([]);
  });

  it("ignores missing files", () => {
    expect(collectEnvSecretValues(dir, [".env.nope"])).toEqual([]);
  });
});

describe("collectSensitiveEnvValues", () => {
  it("keeps only sensitive names", () => {
    fs.writeFileSync(path.join(dir, ".env"), `db_password=${a}\nHOST=${b}\nGH_TOKEN=${c}\n`);
    expect(collectSensitiveEnvValues(dir, [".env"]).sort()).toEqual([a, c].sort());
  });
});
