import { type IncomingMessage, type ServerResponse } from "node:http";
import { AuditStore } from "../../core/audit/audit-store.js";
import { planCommands, TASK_KEYS, tierOf, type TaskKey } from "../../core/audit/audit-plan.js";
import { memorySuggestions, renderReport } from "../../core/audit/audit-report.js";
import { diffFindings } from "../../core/audit/audit-ignore.js";
import { applyAuditVerdicts, dropDismissed, runAuditCritic } from "../../core/audit/audit-critic.js";
import { loadScriptTexts, prefilterVerdicts } from "../../core/audit/audit-prefilter.js";
import { applyMechanical, planMechanical, type MechanicalResult } from "../../core/audit/audit-mechanical.js";
import { reportId, scanRepo } from "../../core/audit/audit-scan.js";
import { AUDIT_MODES, type AuditMode, type AuditPlan, type AuditReport } from "../../core/audit/audit-types.js";
import { QueueError } from "../../core/queue/queue-store.js";
import { PASS, type RouteResult, errorMessage, json, readBody } from "../http-util.js";
import type { ApiContext } from "../api-context.js";

const MAX_FINDING_IDS = 500;

/** Plan as the UI needs it: no command bodies (they can be long and are only for the worktree runs). */
function previewPlan(plan: AuditPlan): { id: string; title: string; tier: string; mode: string; files: number; findings: number }[] {
  return plan.commands.map((c) => ({ id: c.id, title: c.title, tier: c.tier, mode: c.mode, files: c.files.length, findings: c.findingIds.length }));
}

function pickModes(raw: unknown): AuditMode[] | null {
  if (!Array.isArray(raw)) return null;
  const modes = raw.filter((m): m is AuditMode => typeof m === "string" && (AUDIT_MODES as readonly string[]).includes(m));
  return modes.length === raw.length && modes.length > 0 ? [...new Set(modes)] : null;
}

/**
 * Repo audit ("Rà Repo"): `/api/projects/:name/audit` (list, scan), `/audit/:id` (read) and `/audit/:id/apply`
 * (turn the selected findings into queue commands; `autoLow` also approves and starts the low-risk ones).
 * Scanning reads the repo only; every change is made by queue commands in their own worktrees.
 */
export async function handleAuditRoutes(ctx: ApiContext, req: IncomingMessage, res: ServerResponse, url: URL): Promise<RouteResult> {
  const im = /^\/api\/projects\/([^/]+)\/audit\/ignore$/.exec(url.pathname);
  const m = im ?? /^\/api\/projects\/([^/]+)\/audit(?:\/(\d{8}-\d{6})(?:\/(apply))?)?$/.exec(url.pathname);
  if (!m) return PASS;
  const { manager, store } = ctx;
  const method = req.method ?? "GET";
  const name = decodeURIComponent(m[1]!);
  const id = m[2];
  const action = m[3];
  const project = store.getProject(name);
  if (!project) return json(res, 404, { error: "project_not_found", message: `Không tìm thấy môi trường "${name}".` });
  if (name === "default" || !project.repo_path) return json(res, 400, { error: "no_repo", message: `Môi trường "${name}" chưa gắn repo nên không rà được.` });
  const audits = new AuditStore(manager.config.dataDir);

  try {
    // The user's own ignore list (kept in app data, not in the repo; the repo's `.audit-ignore` is read by the scan).
    if (im && method === "GET") return json(res, 200, { rules: audits.getIgnore(name) });
    if (im && method === "POST") {
      const body = ((await readBody(req)) ?? {}) as Record<string, unknown>;
      const rules = body["rules"];
      if (!Array.isArray(rules) || rules.length === 0 || rules.length > 100 || rules.some((r) => typeof r !== "string")) {
        return json(res, 400, { error: "bad_request", message: "rules phải là mảng 1–100 chuỗi." });
      }
      return json(res, 200, { rules: audits.addIgnore(name, rules as string[]) });
    }
    if (im) return json(res, 405, { error: "method_not_allowed", message: "Phương thức không hỗ trợ." });

    if (!id && method === "GET") return json(res, 200, { audits: audits.list(name) });

    if (!id && method === "POST") {
      const body = ((await readBody(req)) ?? {}) as Record<string, unknown>;
      const modes = pickModes(body["modes"]);
      if (!modes) return json(res, 400, { error: "bad_request", message: "Chọn ít nhất một chức năng: fix, cleanup, restructure, docs, security." });
      // Ids have one-second resolution: never overwrite an earlier report made in the same second.
      let at = Date.now();
      while (audits.get(name, reportId(at))) at += 1000;
      const previous = audits.list(name, 1)[0];
      let report = scanRepo(project.repo_path, { project: name, modes, now: at, ignore: audits.getIgnore(name) });
      // 1) Findings an earlier critic already dismissed are skipped. 2) The critic agent reviews the rest BEFORE the final report;
      // what it dismisses (with evidence) is removed and remembered for the next scans. A critic failure keeps every finding.
      const prior = dropDismissed(report.findings, audits.getDismissed(name));
      report = { ...report, findings: prior.kept };
      // Rules dismiss the findings the earlier reports showed harmless (vendor copies, fixtures, generated copies, run-time paths) before the agent reads anything.
      const byRule = applyAuditVerdicts(report, prefilterVerdicts(report.findings, loadScriptTexts(project.repo_path)));
      if (byRule.dismissed.length) audits.addDismissed(name, byRule.dismissed);
      report = byRule.report;
      if (body["critic"] === false || report.findings.length === 0) {
        report.critic = { ran: false, dismissed: byRule.info, alreadyDismissed: prior.dropped, note: body["critic"] === false ? "Bỏ qua phản biện theo yêu cầu." : "Không còn phát hiện nào để phản biện." };
      } else {
        const cr = await runAuditCritic({ config: manager.config, manager }, report, project.repo_path);
        if (cr.ok) {
          const applied = applyAuditVerdicts(report, cr.verdicts);
          if (applied.dismissed.length) audits.addDismissed(name, applied.dismissed);
          report = { ...applied.report, critic: { ran: true, runId: cr.runId, costUsd: cr.costUsd, dismissed: [...byRule.info, ...applied.info], alreadyDismissed: prior.dropped } };
        } else {
          report.critic = { ran: false, dismissed: byRule.info, alreadyDismissed: prior.dropped, note: cr.note };
        }
      }
      const markdown = renderReport(report);
      audits.save(report, markdown);
      // Compare with the last report so the user sees what is new and what was handled since.
      const prev = previous ? audits.get(name, previous.id) : null;
      const since = prev ? diffFindings(prev.id, prev.findings, report.findings) : null;
      return json(res, 201, { report, markdown, memory: memorySuggestions(report), plan: previewPlan(planCommands(report, { reportMarkdown: markdown })), since });
    }

    const report = id ? audits.get(name, id) : null;
    if (!id || !report) return json(res, 404, { error: "not_found", message: "Không tìm thấy báo cáo." });

    if (!action && method === "GET") {
      const markdown = audits.markdown(name, id) ?? renderReport(report);
      return json(res, 200, { report, markdown, memory: memorySuggestions(report), plan: previewPlan(planCommands(report, { reportMarkdown: markdown })) });
    }

    if (action === "apply" && method === "POST") {
      const body = ((await readBody(req)) ?? {}) as Record<string, unknown>;
      const rawIds = body["findingIds"];
      if (rawIds !== undefined && (!Array.isArray(rawIds) || rawIds.length > MAX_FINDING_IDS || rawIds.some((x) => typeof x !== "string"))) {
        return json(res, 400, { error: "bad_request", message: "findingIds phải là mảng chuỗi." });
      }
      const rawTasks = body["tasks"];
      if (rawTasks !== undefined && (!Array.isArray(rawTasks) || rawTasks.some((x) => !(TASK_KEYS as readonly unknown[]).includes(x)))) {
        return json(res, 400, { error: "bad_request", message: "tasks chứa việc không hợp lệ." });
      }
      const sel: { findingIds?: string[]; tasks?: TaskKey[]; reportMarkdown: string } = { reportMarkdown: audits.markdown(name, id) ?? renderReport(report) };
      if (rawIds) sel.findingIds = rawIds as string[];
      if (rawTasks) sel.tasks = rawTasks as TaskKey[];
      const fullAll = planCommands(report, sel);
      if (fullAll.commands.length === 0) return json(res, 400, { error: "nothing_to_do", message: "Không có việc nào để tạo từ lựa chọn này." });
      // `mechanical: true`: the plain text fixes (report file, .gitignore lines, unused imports) are made by code on a new branch, with no agent; the rest is queued.
      const mechanical = body["mechanical"] === true;
      const isMech = (cid: string) => /-(imports|gitignore|report)$/.test(cid);
      const full: AuditPlan = mechanical ? { commands: fullAll.commands.filter((c) => !isMech(c.id)) } : fullAll;
      // Applying twice must not duplicate commands: skip the ones this report already queued.
      const existing = new Set(manager.queue.list(name).map((c) => c.id));
      if (body["dryRun"] === true) {
        return json(res, 200, { dryRun: true, plan: previewPlan(full), alreadyQueued: full.commands.filter((c) => existing.has(c.id)).length });
      }
      const plan: AuditPlan = { commands: full.commands.filter((c) => !existing.has(c.id)) };
      let mech: MechanicalResult | { error: string } | null = null;
      if (mechanical) {
        try {
          mech = await applyMechanical({ repoPath: project.repo_path, baseBranch: project.base_branch || "main", worktreesDir: manager.config.worktreesDir, project: name, id, edits: planMechanical(report, sel.reportMarkdown, rawIds ? (rawIds as string[]) : undefined) });
        } catch (e) {
          mech = { error: errorMessage(e).message };
        }
      }
      if (plan.commands.length === 0 && !mechanical) return json(res, 409, { error: "already_applied", message: "Các việc này của báo cáo đã có trong hàng đợi." });
      const autoLow = body["autoLow"] === true;
      const lowRef = `audit-${id}-low`;
      const reviewRef = `audit-${id}-review`;
      if (plan.commands.length === 0) return json(res, 200, { skipped: 0, created: [], autoLow: false, started: false, startNote: "", lowRef, reviewRef, mechanical: mech });
      const added = manager.queue.addCommands(
        name,
        plan.commands.map((c) => {
          const ref = tierOf(c.tier) === "low" ? lowRef : reviewRef;
          return {
            id: c.id,
            title: c.title,
            body: c.body,
            files: c.files.slice(0, 60),
            source: "manual" as const,
            sourceRef: ref,
            ideaTitle: `Rà Repo ${id} · ${ref === lowRef ? "mức thấp" : "cần duyệt"}`,
            kind: "coding" as const,
            size: 1 as const,
            ...(c.verify ? { verify: c.verify } : {}),
          };
        }),
        { hasRepo: true },
      );
      let started = false;
      let startNote = "";
      if (autoLow) {
        for (const c of added) if (c.sourceRef === lowRef && c.status === "chờ duyệt") manager.queue.transition(name, c.id, "đã duyệt");
        if (added.some((c) => c.sourceRef === lowRef)) {
          try {
            await manager.queueRunAll.start(name, lowRef);
            started = true;
          } catch (e) {
            startNote = (e as { code?: string }).code === "conflict" ? (e as Error).message : errorMessage(e).message;
          }
        }
      }
      return json(res, 200, {
        skipped: full.commands.length - plan.commands.length,
        // `added` keeps the order of `plan.commands` (ids may have been suffixed by the store).
        created: added.map((c, i) => ({ id: c.id, title: c.title, tier: plan.commands[i]?.tier ?? "medium", status: manager.queue.get(name, c.id)?.status ?? c.status })),
        autoLow,
        started,
        startNote,
        lowRef,
        reviewRef,
        mechanical: mech,
      });
    }
    return json(res, 405, { error: "method_not_allowed", message: "Phương thức không hỗ trợ." });
  } catch (e) {
    if (e instanceof QueueError) return json(res, e.code === "not_found" ? 404 : 400, { error: e.code, message: e.message });
    return json(res, 500, { error: "audit_failed", ...errorMessage(e) });
  }
}

export type { AuditReport };
