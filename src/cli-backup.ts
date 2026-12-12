/** `tnf backup` / `tnf restore`: create, list and restore backups (logic and formatting only). */
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { parseArgs } from "node:util";
import type { ControllerConfig } from "./core/app/config.js";
import { createBackup, listBackups, rotateBackups } from "./core/app/backup.js";
import { applyPendingRestore, hasPendingRestore, type ApplyPendingRestoreResult } from "./core/app/backup-apply.js";
import { inspectBackup, stageRestore } from "./core/app/backup-restore.js";
import { DEFAULT_BACKUP_KEEP, isValidBackupName, resolveBackupDir, resolveConfigPath } from "./core/app/backup-types.js";
import { RunStore } from "./core/run/run-store.js";
import { defaultConfirm, formatBytes } from "./cli-cleanup.js";

export interface BackupContext {
  config: Pick<ControllerConfig, "dataDir" | "repoRoot" | "server">;
  env?: NodeJS.ProcessEnv;
  now?: number;
  confirm?: (question: string) => Promise<boolean>;
  out?: (line: string) => void;
  err?: (line: string) => void;
  appVersion: string;
  isListening?: (port: number) => Promise<boolean>;
}

/** True when something accepts TCP connections on host:port within a short timeout. Never throws. */
export function isServerListening(port: number, host = "127.0.0.1"): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const socket = net.connect({ port, host });
    const finish = (v: boolean) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(v);
    };
    socket.setTimeout(500);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

export async function runBackupCommand(args: string[], ctx: BackupContext): Promise<number> {
  const out = ctx.out ?? ((l: string) => console.log(l));
  const err = ctx.err ?? ((l: string) => console.error(l));
  const env = ctx.env ?? process.env;
  const parsed = parseArgs({ args, options: { list: { type: "boolean" }, keep: { type: "string" } }, strict: false });
  let keep = DEFAULT_BACKUP_KEEP;
  const keepRaw = parsed.values["keep"];
  if (keepRaw !== undefined) {
    if (typeof keepRaw !== "string" || !/^\d+$/.test(keepRaw) || Number(keepRaw) < 1) {
      err("Giá trị --keep không hợp lệ: cần số nguyên từ 1 trở lên.");
      return 2;
    }
    keep = Number(keepRaw);
  }
  try {
    const backupDir = resolveBackupDir(env);
    if (parsed.values["list"] === true) {
      const items = listBackups(backupDir);
      if (items.length === 0) {
        out("Không có bản sao lưu nào.");
        return 0;
      }
      for (const b of items) out(`${b.name}  ${formatBytes(b.size)}  ${new Date(b.createdAt).toISOString()}  ${b.kind}`);
      return 0;
    }
    const info = createBackup({
      dataDir: ctx.config.dataDir,
      configPath: resolveConfigPath(ctx.config, env),
      backupDir,
      appVersion: ctx.appVersion,
      ...(ctx.now !== undefined ? { now: ctx.now } : {}),
    });
    rotateBackups(backupDir, keep, info.name);
    out(`Đã tạo bản sao lưu: ${info.path} (${formatBytes(info.size)})`);
    out("Cảnh báo: tệp sao lưu chứa prompt và lịch sử chạy của bạn, không chia sẻ công khai.");
    return 0;
  } catch (e) {
    err(`Lỗi khi sao lưu: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
}

/** Applies the staged restore with a prerestore safety backup; a new machine without controller.db gets an empty one first. */
function applyNow(ctx: BackupContext, env: NodeJS.ProcessEnv): ApplyPendingRestoreResult {
  const backupDir = resolveBackupDir(env);
  const dbPath = path.join(ctx.config.dataDir, "controller.db");
  if (!fs.existsSync(dbPath)) {
    fs.mkdirSync(ctx.config.dataDir, { recursive: true });
    new RunStore(dbPath).close();
  }
  const res = applyPendingRestore({
    dataDir: ctx.config.dataDir,
    configPath: resolveConfigPath(ctx.config, env),
    backupDir,
    appVersion: ctx.appVersion,
    ...(ctx.now !== undefined ? { now: ctx.now } : {}),
  });
  if (res.ok) rotateBackups(backupDir, DEFAULT_BACKUP_KEEP, res.safety.name);
  return res;
}

export async function runRestoreCommand(args: string[], ctx: BackupContext): Promise<number> {
  const out = ctx.out ?? ((l: string) => console.log(l));
  const err = ctx.err ?? ((l: string) => console.error(l));
  const env = ctx.env ?? process.env;
  const parsed = parseArgs({
    args,
    options: { yes: { type: "boolean" }, "include-config": { type: "boolean" } },
    allowPositionals: true,
    strict: false,
  });
  const target = parsed.positionals[0];
  if (!target) {
    err("Cách dùng: tnf restore <tên-bản-sao-lưu | đường-dẫn.zip> [--yes] [--include-config]");
    return 2;
  }
  try {
    let zipPath: string;
    if (fs.existsSync(target)) zipPath = path.resolve(target);
    else if (isValidBackupName(target)) zipPath = path.join(resolveBackupDir(env), target);
    else {
      err(`Không tìm thấy bản sao lưu: ${target}`);
      return 2;
    }
    if (!fs.existsSync(zipPath)) {
      err(`Không tìm thấy bản sao lưu: ${zipPath}`);
      return 2;
    }
    const check = inspectBackup(zipPath);
    if (!check.ok) {
      err(`Bản sao lưu không hợp lệ: ${check.message}`);
      return 1;
    }
    const includeConfig = parsed.values["include-config"] === true;
    if (parsed.values["yes"] !== true) {
      const confirm = ctx.confirm ?? defaultConfirm;
      const q = `Khôi phục từ ${zipPath} sẽ ghi đè dữ liệu hiện tại${includeConfig ? " và cấu hình" : ""} (có bản sao lưu an toàn trước). Tiếp tục?`;
      if (!(await confirm(q))) {
        err("Đã hủy khôi phục, không có gì thay đổi.");
        return 1;
      }
    }
    const staged = stageRestore({ zipPath, dataDir: ctx.config.dataDir, includeConfig, ...(ctx.now !== undefined ? { now: ctx.now } : {}) });
    if (!staged.ok) {
      err(`Không chuẩn bị được khôi phục: ${staged.check.message}`);
      return 1;
    }
    const listening = await (ctx.isListening ?? isServerListening)(ctx.config.server.port);
    if (listening) {
      out("Đã chuẩn bị khôi phục. Server đang chạy: hãy khởi động lại server để áp dụng.");
      return 0;
    }
    const res = applyNow(ctx, env);
    if (!res.ok) {
      err(`Khôi phục thất bại, dữ liệu cũ được giữ nguyên: ${res.error}`);
      return 1;
    }
    out(`Đã khôi phục ${res.restored.length} tệp. Bản sao lưu an toàn trước đó: ${res.safety.path}`);
    return 0;
  } catch (e) {
    err(`Lỗi khi khôi phục: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
}

/** Called at server start: applies a staged restore if present. Non-zero return means the caller should not start. */
export function applyPendingRestoreOnStart(ctx: BackupContext): number {
  const out = ctx.out ?? ((l: string) => console.log(l));
  const err = ctx.err ?? ((l: string) => console.error(l));
  const env = ctx.env ?? process.env;
  if (!hasPendingRestore(ctx.config.dataDir)) return 0;
  const pendingDir = path.join(ctx.config.dataDir, "restore-pending");
  try {
    const res = applyNow(ctx, env);
    if (res.ok) {
      out(`Đã áp dụng khôi phục đang chờ (${res.restored.length} tệp). Bản sao lưu an toàn: ${res.safety.path}`);
      return 0;
    }
    err(`Không áp dụng được khôi phục đang chờ: ${res.error}`);
  } catch (e) {
    err(`Không áp dụng được khôi phục đang chờ: ${e instanceof Error ? e.message : String(e)}`);
  }
  err(`Để bỏ qua và khởi động bình thường, xóa thư mục: ${pendingDir}`);
  return 1;
}
