// Chạy agent skill-linter chỉ-đọc để bổ sung finding cho kết quả lint cơ học.
import path from "node:path";
import type { RunManager } from "../run/run-manager.js";
import type { RoleEvalManager } from "./role-eval-runner.js";
import { catalogFile, readCatalog } from "./role-catalog.js";
import { buildSkillLinterPrompt, parseSkillLinterReply } from "./skill-lint-reply.js";
import {
  SKILL_LINTER_ROLE_ID,
  summarizeFindings,
  type SkillLintInput,
  type SkillLintReport,
} from "./skill-lint-types.js";

export interface SkillLintAgentDeps {
  manager: RoleEvalManager;
  rolePrompt(): string | null;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 120000;

function failed(mech: SkillLintReport, note: string): SkillLintReport {
  return { ...mech, findings: [...mech.findings], agent: "failed", agentNote: note };
}

export async function runSkillLintAgent(
  deps: SkillLintAgentDeps,
  input: SkillLintInput,
  mech: SkillLintReport,
  deep: boolean,
): Promise<SkillLintReport> {
  if (deep !== true) return mech;
  if (mech.warnCount === 0) return mech;
  let prompt: string | null = null;
  try {
    prompt = deps.rolePrompt();
  } catch {
    prompt = null;
  }
  if (!prompt) return failed(mech, "Không nạp được prompt vai skill-linter nên bỏ qua bước agent.");

  let runId: string;
  try {
    const started = await deps.manager.startRun({
      prompt: buildSkillLinterPrompt(input, mech),
      project: "skill-lint",
      maxBudgetUsd: 0.2,
      // Không cấp Read/Grep/Glob trần: luật trần cho đọc MỌI đường dẫn (kể cả controller.token trong dataDir) nếu
      // nội dung skill tiêm lệnh. Nội dung đã nằm trong prompt; run vẫn đọc được thư mục chạy riêng (cwd) và tệp chỉ dẫn.
      readOnly: { systemPrompt: prompt, allowedTools: [], addDirs: [] },
    });
    runId = started.id;
  } catch (e) {
    return failed(mech, `Không khởi chạy được agent: ${e instanceof Error ? e.message : String(e)}`);
  }

  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const TIMEOUT = Symbol("timeout");
  const timeout = new Promise<typeof TIMEOUT>((resolve) => {
    timer = setTimeout(() => resolve(TIMEOUT), timeoutMs);
  });
  try {
    // Bọc cả lỗi ném đồng bộ của waitFor.
    const waiting = Promise.resolve().then(() => deps.manager.waitFor(runId));
    waiting.catch(() => undefined); // kết quả muộn/lỗi muộn bị bỏ qua
    const res = await Promise.race([waiting, timeout]);
    if (res === TIMEOUT) {
      try {
        deps.manager.cancel(runId);
      } catch {
        // ignore
      }
      return failed(mech, "Agent chạy quá thời gian nên đã bị hủy.");
    }
    if (!res || res.status !== "done") {
      return failed(mech, `Agent không hoàn tất (trạng thái: ${res?.status ?? "không rõ"}).`);
    }
    const agentFindings = parseSkillLinterReply(res.result_text ?? "");
    return { ...summarizeFindings([...mech.findings, ...agentFindings]), agent: "done" };
  } catch (e) {
    return failed(mech, `Agent lỗi: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isInside(child: string, parent: string): boolean {
  const norm = (p: string) => (process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p));
  const c = norm(child);
  const p = norm(parent);
  if (c === p) return true;
  const rel = path.relative(p, c);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

export function createSkillLintAgentDeps(manager: RunManager): SkillLintAgentDeps {
  const { repoRoot, dataDir, workspaceDir } = manager.config;
  return {
    manager: manager as unknown as RoleEvalManager,
    rolePrompt: () => {
      // Thư mục project của run không được là dataDir của controller (hoặc nằm trong nó).
      // Lưu ý: dataDir mặc định nằm TRONG repoRoot là bình thường; chỉ chặn chiều ngược lại.
      if (isInside(repoRoot, dataDir)) return null;
      // cwd của run chỉ đọc là <workspaceDir>/runs/<id>: nằm trong dataDir thì agent đọc được controller.token.
      if (workspaceDir && isInside(workspaceDir, dataDir)) return null;
      const role = readCatalog(catalogFile(repoRoot)).find((r) => r.id === SKILL_LINTER_ROLE_ID);
      return role && typeof role.prompt === "string" && role.prompt ? role.prompt : null;
    },
  };
}
