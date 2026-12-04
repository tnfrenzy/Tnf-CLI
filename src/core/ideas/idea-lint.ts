/**
 * Mechanical lint of an idea split (no AI). The critic agent looks for six kinds of problems; four of them can be found by
 * plain code: parallel commands that share a file (file_conflict), a command that uses something another command provides
 * without depending on it (dependency), a `consumes` name nothing provides (contract), a missing or unrunnable `verify`
 * (no_verify) and an oversized command (too_big). Only "gap" (something missing from the plan) needs a reader.
 * The result has the same shape as the critic's issues, so it can feed the same re-split.
 */
import type { QueueBlueprint, QueueCommand } from "../queue/queue-plan.js";
import { DEFAULT_VERIFY } from "../queue/queue-plan.js";
import type { CriticIssue } from "../queue/queue-store.js";

export const LINT_MAX_FILES = 12;
/** A split with at most this many commands and no mechanical issue skips the critic agent. */
export const LINT_SKIP_CRITIC_MAX = 4;
const RUNNABLE_VERIFY = /^(?:npm|npx|pnpm|yarn|node|tsc|vitest|jest|pytest|python3?|py|dotnet|go|cargo|make|mvn|gradle|deno|bun|powershell|pwsh|bash|sh|php|composer|ruby|bundle|\.\/|\.\\)(?:\s|$)/i;

/** "buildX(a: string): X" and "buildX" name the same thing. */
export function contractName(s: string): string {
  return s.trim().split(/[(\s:<]/)[0]!.toLowerCase();
}

/** Ids a command reaches through dependsOn (transitively). */
function ancestors(byId: Map<string, QueueCommand>, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [...(byId.get(id)?.dependsOn ?? [])];
  while (stack.length) {
    const d = stack.pop()!;
    if (seen.has(d)) continue;
    seen.add(d);
    stack.push(...(byId.get(d)?.dependsOn ?? []));
  }
  return seen;
}

/** Pure. Issues are ordered by command; an empty list means the mechanical checks found nothing. */
export function lintSplit(commands: readonly QueueCommand[], blueprint?: QueueBlueprint, hotspots: readonly string[] = []): CriticIssue[] {
  const issues: CriticIssue[] = [];
  const byId = new Map(commands.map((c) => [c.id, c]));
  const anc = new Map(commands.map((c) => [c.id, ancestors(byId, c.id)]));
  const ordered = (a: string, b: string) => anc.get(a)!.has(b) || anc.get(b)!.has(a);

  // file_conflict: two commands with no order between them that write the same file (or a hotspot)
  for (let i = 0; i < commands.length; i++) {
    for (let j = i + 1; j < commands.length; j++) {
      const a = commands[i]!;
      const b = commands[j]!;
      if (a.kind === "research" || b.kind === "research" || ordered(a.id, b.id)) continue;
      const shared = a.files.filter((f) => b.files.includes(f));
      if (shared.length === 0) continue;
      const hot = shared.some((f) => hotspots.includes(f));
      issues.push({ commandId: b.id, kind: "file_conflict", note: `${a.id} và ${b.id} cùng sửa ${shared.slice(0, 3).join(", ")}${hot ? " (file dễ xung đột)" : ""} mà không có thứ tự; cho ${b.id} dependsOn ${a.id} hoặc tách phần sửa.` });
    }
  }

  // who provides what: produces of commands, plus blueprint interfaces by owner
  const provider = new Map<string, string>();
  for (const c of commands) for (const p of c.produces ?? []) provider.set(contractName(p), c.id);
  for (const i of blueprint?.interfaces ?? []) if (!provider.has(contractName(i.name))) provider.set(contractName(i.name), i.owner);

  for (const c of commands) {
    for (const need of c.consumes ?? []) {
      const owner = provider.get(contractName(need));
      if (owner === undefined) {
        issues.push({ commandId: c.id, kind: "contract", note: `${c.id} dùng "${need}" nhưng không lệnh nào có trong produces và blueprint.interfaces không có; ghi đúng tên hoặc thêm vào interfaces.` });
      } else if (owner !== c.id && byId.has(owner) && !anc.get(c.id)!.has(owner)) {
        issues.push({ commandId: c.id, kind: "dependency", note: `${c.id} dùng "${need}" do ${owner} cung cấp nhưng không phụ thuộc ${owner}; thêm ${owner} vào dependsOn.` });
      }
    }
    if (c.verify === DEFAULT_VERIFY || !RUNNABLE_VERIFY.test(c.verify.trim())) {
      issues.push({ commandId: c.id, kind: "no_verify", note: `${c.id}: verify phải là lệnh chạy được (ví dụ npx vitest run tests/x.test.ts), hiện là "${c.verify.slice(0, 60)}".` });
    }
    if (c.files.length > LINT_MAX_FILES) {
      issues.push({ commandId: c.id, kind: "too_big", note: `${c.id} đụng ${c.files.length} tệp (quá ${LINT_MAX_FILES}); tách thành các lệnh nhỏ hơn.` });
    }
  }
  return issues;
}
