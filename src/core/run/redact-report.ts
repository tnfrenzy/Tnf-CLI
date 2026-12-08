import fs from "node:fs";
import path from "node:path";
import type { RedactionTally } from "./redact-event.js";

/** Ghi redactions.json (không có giá trị gốc) khi có che; lỗi ghi trả null. */
export function writeRedactionReport(dir: string, tally: RedactionTally): string | null {
  if (tally.total <= 0) return null;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, "redactions.json");
    const body = {
      total: tally.total,
      byKind: tally.byKind,
      budgetExceeded: tally.budgetExceeded,
      positions: tally.positions,
      writtenAt: new Date().toISOString(),
    };
    fs.writeFileSync(file, JSON.stringify(body, null, 2), "utf8");
    return file;
  } catch {
    return null;
  }
}

/** Câu tiếng Việt cho notice secrets_redacted. */
export function redactionNoticeText(tally: RedactionTally): string {
  const kinds = Object.entries(tally.byKind)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([k, n]) => `${k}: ${n}`)
    .join(", ");
  let text = `Đã che ${tally.total} giá trị bí mật${kinds ? ` (${kinds})` : ""}`;
  if (tally.budgetExceeded > 0) {
    text += `. Cảnh báo: một số luật chung đã bị bỏ qua vì quá thời gian (${tally.budgetExceeded} lần), có thể còn sót giá trị chưa che`;
  }
  return text;
}
