/**
 * Shared parts of a queued command's prompt, kept in files instead of the prompt: the controller conventions (same for every
 * command) and the idea's frame/blueprint (same for every command of the idea). The prompt then holds the command body, its
 * own contract and two paths to read, so one run's prompt is short and the shared text can be checked in one place.
 */
import fs from "node:fs";
import path from "node:path";

export const QUEUE_DOCS_DIR = "queue-docs";
export const CONVENTIONS_FILE = "quy-uoc-chung.md";

export function queueDocsDir(dataDir: string, project: string): string {
  return path.join(dataDir, QUEUE_DOCS_DIR, project.replace(/[^\w.-]+/g, "-"));
}

export function frameFileName(sourceRef: string): string {
  const slug = sourceRef.replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  return `khung-${slug || "chung"}.md`;
}

export interface QueueDocFiles {
  dir: string;
  conventions: string | null;
  frame: string | null;
}

function writeIfChanged(file: string, text: string): void {
  try {
    if (fs.readFileSync(file, "utf8") === text) return;
  } catch {
    /* new file */
  }
  fs.writeFileSync(file, text, "utf8");
}

/** Writes the non-empty docs and returns their absolute paths (null for an empty one). Same content is not rewritten. */
export function writeQueueDocs(o: { dataDir: string; project: string; sourceRef: string; conventions: string; frame: string }): QueueDocFiles {
  const dir = queueDocsDir(o.dataDir, o.project);
  fs.mkdirSync(dir, { recursive: true });
  let conventions: string | null = null;
  let frame: string | null = null;
  if (o.conventions.trim()) {
    conventions = path.join(dir, CONVENTIONS_FILE);
    writeIfChanged(conventions, `${o.conventions.trim()}\n`);
  }
  if (o.frame.trim()) {
    frame = path.join(dir, frameFileName(o.sourceRef));
    writeIfChanged(frame, `${o.frame.trim()}\n`);
  }
  return { dir, conventions, frame };
}

/** The "read these first" block that replaces the inline text. Empty string when there is nothing to read. */
export function buildReadFirstBlock(files: QueueDocFiles): string {
  const items: string[] = [];
  if (files.conventions) items.push(`- Quy ước chung của controller (bắt buộc tuân thủ): ${files.conventions.replace(/\\/g, "/")}`);
  if (files.frame) items.push(`- Khung chung của ý tưởng (mục tiêu, kiến trúc, ràng buộc, giao diện giữa các lệnh): ${files.frame.replace(/\\/g, "/")}`);
  if (items.length === 0) return "";
  return `## Đọc trước khi làm (dùng công cụ Read, rồi tuân theo)\n${items.join("\n")}`;
}
