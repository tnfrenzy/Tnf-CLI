import { spawn } from "node:child_process";
import { parseClaudeVersion } from "../app/version.js";
import { SKILL_NAME_RE } from "./permissions.js";

// Values copied from docs/research/library-skills-cli.md (research report).
// Section "MIN_SKILL_DIR_VERSION": 2.1.32 (medium confidence). Section "Conclusion": narrowed.
// Section "Skill permission rule": `Skill(<slug>)` matches the skill name exactly.
export const MIN_SKILL_DIR_VERSION = "2.1.32";
const CONCLUSION: string = "narrowed";

export interface SkillDirSupport {
  supported: boolean;
  reason: string;
  version: string | null;
}

export interface SkillDirDetectOptions {
  provider: string;
  binaryPath: string;
  argsPrefix: string[];
  env: NodeJS.ProcessEnv;
  exec?: (bin: string, args: string[], env: NodeJS.ProcessEnv) => Promise<string>;
}

const cache = new Map<string, Promise<SkillDirSupport>>();

/** Test helper: clear the per-binary detection cache. */
export function _resetSkillDirCache(): void {
  cache.clear();
}

function defaultExec(bin: string, args: string[], env: NodeJS.ProcessEnv): Promise<string> {
  return new Promise((resolve, reject) => {
    let out = "";
    let settled = false;
    const done = (fn: () => void): void => {
      if (settled) return;
      settled = true;
      fn();
    };
    try {
      const child = spawn(bin, args, { env, windowsHide: true, timeout: 10_000, stdio: ["ignore", "pipe", "ignore"] });
      child.stdout?.on("data", (d: Buffer) => {
        out += d.toString("utf8");
      });
      child.on("error", (e) => done(() => reject(e)));
      child.on("close", (code) => done(() => (code === 0 ? resolve(out) : reject(new Error(`exit ${String(code)}`)))));
    } catch (e) {
      done(() => reject(e));
    }
  });
}

function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

/** Pure decision. Exported for tests only; production code uses detectSkillDirSupport. */
export function decideSkillDirSupport(provider: string, conclusion: string, version: string | null): SkillDirSupport {
  if (provider !== "claude") {
    return { supported: false, reason: `Provider "${provider}" không hỗ trợ nạp skill từ thư mục thêm (chỉ claude).`, version };
  }
  if (conclusion === "narrowed" || (conclusion as string) === "none" || (MIN_SKILL_DIR_VERSION as string) === "none") {
    return { supported: false, reason: "Báo cáo nghiên cứu kết luận tính năng đã thu hẹp, chưa xác minh bằng chạy thật nên chưa bật nạp skill qua --add-dir.", version };
  }
  if (version === null) {
    return { supported: false, reason: "Không đọc được phiên bản Claude CLI nên không bật nạp skill từ thư mục thêm.", version };
  }
  if (compareVersions(version, MIN_SKILL_DIR_VERSION) < 0) {
    return { supported: false, reason: `Phiên bản Claude CLI ${version} thấp hơn mức tối thiểu ${MIN_SKILL_DIR_VERSION}.`, version };
  }
  return { supported: true, reason: `Claude CLI ${version} đáp ứng mức tối thiểu ${MIN_SKILL_DIR_VERSION}.`, version };
}

/** Exported for tests only; production code uses detectSkillDirSupport. */
export function detectWithConclusion(o: SkillDirDetectOptions, conclusion: string): Promise<SkillDirSupport> {
  const early = decideSkillDirSupport(o.provider, conclusion, null);
  if (o.provider !== "claude" || conclusion === "narrowed" || conclusion === "none" || (MIN_SKILL_DIR_VERSION as string) === "none") {
    return Promise.resolve(early);
  }
  const key = `${conclusion}|${o.binaryPath}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const exec = o.exec ?? defaultExec;
  const p = (async (): Promise<SkillDirSupport> => {
    try {
      const out = await exec(o.binaryPath, [...o.argsPrefix, "--version"], o.env);
      return decideSkillDirSupport(o.provider, conclusion, parseClaudeVersion(String(out)));
    } catch {
      return { supported: false, reason: "Không chạy được lệnh xem phiên bản Claude CLI.", version: null };
    }
  })();
  cache.set(key, p);
  return p;
}

export function detectSkillDirSupport(o: SkillDirDetectOptions): Promise<SkillDirSupport> {
  return detectWithConclusion(o, CONCLUSION);
}

export function skillPermissionRule(slug: string): string {
  if (!SKILL_NAME_RE.test(slug)) throw new Error(`Tên skill "${slug}" không hợp lệ (chỉ chữ, số, : _ -).`);
  return `Skill(${slug})`;
}
