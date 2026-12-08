import { type IncomingMessage, type ServerResponse } from "node:http";
import { createBackup, listBackups, rotateBackups } from "../../core/app/backup.js";
import { stageRestore } from "../../core/app/backup-restore.js";
import { DEFAULT_BACKUP_KEEP, isValidBackupName, resolveBackupDir, resolveConfigPath, type BackupInfo } from "../../core/app/backup-types.js";
import { readControllerVersion } from "../../core/app/version.js";
import { PASS, type RouteResult, errorMessage, json, readBody } from "../http-util.js";
import type { ApiContext } from "../api-context.js";

const PRIVACY_WARNING = "Bản sao lưu chứa dữ liệu riêng tư (lịch sử run, cấu hình, có thể có khóa); không chia sẻ công khai.";

/** The server-side path never goes to the UI. */
function publicInfo(b: BackupInfo): Omit<BackupInfo, "path"> {
  const { path: _path, ...rest } = b;
  return rest;
}

function appVersion(repoRoot: string): string {
  try {
    return readControllerVersion(repoRoot);
  } catch {
    return "0.0.0";
  }
}

/** Backup list/create/stage-restore (`/api/backup`, `/api/backup/restore`). */
export async function handleBackupRoutes(ctx: ApiContext, req: IncomingMessage, res: ServerResponse, url: URL): Promise<RouteResult> {
  const { manager, store } = ctx;
  const p = url.pathname;
  const method = req.method ?? "GET";
  if (p === "/api/backup" && method === "GET") {
    try {
      const dir = resolveBackupDir(process.env);
      return json(res, 200, { dir, backups: listBackups(dir).map(publicInfo), warning: PRIVACY_WARNING });
    } catch (e) {
      return json(res, 500, { error: "backup_failed", ...errorMessage(e) });
    }
  }
  if (p === "/api/backup" && method === "POST") {
    try {
      const backupDir = resolveBackupDir(process.env);
      const info = createBackup({
        dataDir: manager.config.dataDir,
        configPath: resolveConfigPath({ repoRoot: manager.config.repoRoot }, process.env),
        backupDir,
        appVersion: appVersion(manager.config.repoRoot),
      });
      const rotated = rotateBackups(backupDir, DEFAULT_BACKUP_KEEP, info.name);
      return json(res, 200, { backup: publicInfo(info), rotated });
    } catch (e) {
      return json(res, 500, { error: "backup_failed", ...errorMessage(e) });
    }
  }
  if (p === "/api/backup/restore" && method === "POST") {
    try {
      const body = ((await readBody(req)) ?? {}) as Record<string, unknown>;
      if (body["confirm"] !== true) return json(res, 400, { error: "confirm_required", message: "Cần xác nhận rõ: gửi confirm:true trong nội dung yêu cầu để khôi phục." });
      const name = body["name"];
      const found = typeof name === "string" && isValidBackupName(name) ? listBackups(resolveBackupDir(process.env)).find((b) => b.name === name) : undefined;
      if (!found) return json(res, 400, { error: "bad_name", message: "Tên bản sao lưu không hợp lệ hoặc không có trong danh sách." });
      const busy = store.countRuns({ status: "queued" }) > 0 || store.countRuns({ status: "running" }) > 0 || store.listRuns({ status: "running", limit: 1000 }).some((r) => manager.isActive(r.id));
      if (busy) return json(res, 409, { error: "still_running", message: "Đang có run chạy hoặc chờ chạy; chờ xong rồi khôi phục." });
      const out = stageRestore({ zipPath: found.path, dataDir: manager.config.dataDir });
      if (!out.ok) return json(res, 422, { error: "restore_check_failed", code: out.check.code, message: out.check.message });
      return json(res, 200, { staged: true, restartRequired: true });
    } catch (e) {
      return json(res, 500, { error: "restore_failed", ...errorMessage(e) });
    }
  }
  return PASS;
}
