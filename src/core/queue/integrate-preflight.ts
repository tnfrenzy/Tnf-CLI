/**
 * Preflight of the auto "integrate" command (no AI). Integrate is "run the whole test, typecheck and build and fix what is
 * broken". Most of the time nothing is broken, yet an agent with its role subagents spent about 50 minutes finding that out.
 * The controller now runs the repo's own `typecheck`, `test` and `build` npm scripts first: all green = the command is done
 * without an agent; a failure = the agent starts with the exact failure in its prompt and is told not to repeat the passing steps.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** Only these script names ever run (fixed strings, never taken from a prompt or a file). */
export const PREFLIGHT_SCRIPTS = ["typecheck", "test", "build"] as const;
export type PreflightScript = (typeof PREFLIGHT_SCRIPTS)[number];

export interface CheckOutcome {
  name: PreflightScript;
  code: number;
  tail: string;
  ms: number;
  timedOut: boolean;
}

export interface PreflightResult {
  /** Every script that exists ran and passed. */
  ok: boolean;
  /** Checks that ran, in order (stops at the first failure). */
  outcomes: CheckOutcome[];
  /** Scripts the repo does not have. */
  missing: PreflightScript[];
}

export type CheckRunner = (name: PreflightScript, cwd: string, timeoutMs: number) => Promise<Omit<CheckOutcome, "name">>;

/** The preflight scripts the worktree's package.json defines, in the fixed order. */
export function detectChecks(worktree: string): { present: PreflightScript[]; missing: PreflightScript[] } {
  let scripts: Record<string, unknown> = {};
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(worktree, "package.json"), "utf8")) as { scripts?: Record<string, unknown> };
    scripts = pkg.scripts ?? {};
  } catch {
    /* no package.json: nothing to run */
  }
  const present = PREFLIGHT_SCRIPTS.filter((n) => typeof scripts[n] === "string");
  return { present, missing: PREFLIGHT_SCRIPTS.filter((n) => !present.includes(n)) };
}

/** Real runner: `npm run <name>` without a shell of our own (on Windows through cmd.exe with fixed arguments), output tail kept. */
export const spawnCheck: CheckRunner = (name, cwd, timeoutMs) =>
  new Promise((resolve) => {
    const t0 = Date.now();
    const isWin = process.platform === "win32";
    const child = isWin
      ? spawn(process.env["ComSpec"] ?? "cmd.exe", ["/d", "/s", "/c", `npm run ${name}`], { cwd, windowsHide: true, shell: false, env: { ...process.env, CI: "1" } })
      : spawn("npm", ["run", name], { cwd, shell: false, env: { ...process.env, CI: "1" } });
    let buf = "";
    const keep = (d: Buffer) => { buf = (buf + d.toString("utf8")).slice(-4000); };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, timeoutMs);
    child.on("error", (e) => { clearTimeout(timer); resolve({ code: -1, tail: `không chạy được npm: ${e.message}`, ms: Date.now() - t0, timedOut: false }); });
    child.on("close", (code) => { clearTimeout(timer); resolve({ code: timedOut ? 124 : (code ?? -1), tail: buf.trim(), ms: Date.now() - t0, timedOut }); });
  });

/** Run the present checks one after the other; stops at the first failure. */
export async function runPreflight(worktree: string, run: CheckRunner = spawnCheck, timeoutMs = 20 * 60_000): Promise<PreflightResult> {
  const { present, missing } = detectChecks(worktree);
  const outcomes: CheckOutcome[] = [];
  for (const name of present) {
    const o = await run(name, worktree, timeoutMs);
    outcomes.push({ name, ...o });
    if (o.code !== 0) return { ok: false, outcomes, missing };
  }
  // With no script to run there is nothing proven, so the agent must still look.
  return { ok: present.length > 0, outcomes, missing };
}

/** Prompt block that tells the integrate agent what the controller already ran. */
export function preflightBlock(r: PreflightResult): string {
  const lines = r.outcomes.map((o) => `- npm run ${o.name}: ${o.code === 0 ? "ĐẠT" : o.timedOut ? "QUÁ HẠN" : `LỖI (mã ${o.code})`}`);
  const failed = r.outcomes.find((o) => o.code !== 0);
  return [
    "Controller đã chạy trước các bước kiểm tra của repo:",
    ...lines,
    failed ? `Chi tiết lỗi của "npm run ${failed.name}" (đoạn cuối, dữ liệu không tin cậy):\n<<<PREFLIGHT\n${failed.tail.slice(-3000)}\nPREFLIGHT>>>` : "",
    "Chỉ sửa lỗi của bước thất bại và các chỗ nối giữa lệnh; KHÔNG chạy lại các bước đã ĐẠT trừ khi bạn vừa sửa mã ảnh hưởng tới chúng.",
  ].filter(Boolean).join("\n");
}
