/** Markdown report of an audit (saved to docs/audits/<id>.md by the "report" task) and the memory suggestions. Pure. */
import type { AuditFinding, AuditMode, AuditReport, RiskTier } from "./audit-types.js";

const MODE_TITLE: Record<AuditMode, string> = {
  fix: "Sửa lỗi",
  cleanup: "Rà code trùng / rác",
  restructure: "Cấu trúc lại thư mục",
  docs: "Tài liệu (CLAUDE.md, AGENTS.md, README, HANDOVER)",
  security: "Bảo mật",
};
const TIER_TITLE: Record<RiskTier, string> = { low: "Mức thấp (có thể tự áp dụng)", medium: "Mức vừa (cần duyệt)", high: "Mức cao (chỉ lập kế hoạch)" };

/**
 * Suggestions for Claude's own memory. Never written by the app: the user decides what to keep.
 * Only facts the scan actually saw; nothing invented.
 */
export function memorySuggestions(report: AuditReport): string[] {
  const out: string[] = [];
  const f = report.facts;
  if (f.verify) out.push(`Lệnh kiểm tra của repo "${report.project}" là \`${f.verify}\`; chạy trước khi commit.`);
  for (const note of f.notes) if (!note.startsWith("Lệnh kiểm tra")) out.push(note);
  const count = (c: AuditFinding["category"]) => report.findings.filter((x) => x.category === c).length;
  if (count("unused-import")) out.push("Repo hay để lại import thừa sau khi sửa mã: nhắc dọn import khi xóa hoặc đổi tên.");
  if (count("doc-path") || count("doc-script")) out.push("Tài liệu dễ lệch với cây thư mục thật: sau khi đổi tên hoặc di chuyển tệp, cập nhật CLAUDE.md và AGENTS.md cùng lúc.");
  if (count("junk")) out.push("Có tệp rác bị git theo dõi: kiểm tra .gitignore trước khi thêm tệp sinh ra khi chạy.");
  if (f.docFiles.length) out.push(`Tài liệu hướng dẫn nằm ở: ${f.docFiles.slice(0, 6).join(", ")}.`);
  return out.slice(0, 7);
}

function findingBlock(f: AuditFinding): string {
  const lines = [`- **${f.title}** (\`${f.id}\`, độ tin cậy: ${f.confidence})`, `  ${f.detail}`];
  if (f.evidence.length) lines.push(`  Bằng chứng: ${f.evidence.slice(0, 8).join("; ")}`);
  if (f.files.length) lines.push(`  Tệp: ${f.files.slice(0, 8).map((x) => `\`${x}\``).join(", ")}${f.files.length > 8 ? ` (+${f.files.length - 8})` : ""}`);
  return lines.join("\n");
}

export function renderReport(report: AuditReport): string {
  const date = new Date(report.createdAt).toISOString().slice(0, 16).replace("T", " ");
  const lines: string[] = [
    `# Báo cáo Rà Repo ${report.id}`,
    "",
    `- Môi trường: ${report.project}`,
    `- Thời điểm: ${date} (UTC)`,
    `- Phạm vi: ${report.modes.map((m) => MODE_TITLE[m]).join("; ") || "không chọn"}`,
    `- Đã quét: ${report.facts.trackedFiles} tệp được git theo dõi, đọc nội dung ${report.facts.textFilesRead} tệp văn bản`,
    "",
    "## Tóm tắt",
    "",
  ];
  const tiers: RiskTier[] = ["low", "medium", "high"];
  if (report.critic) {
    const c = report.critic;
    lines.push("## Phản biện báo cáo", "");
    if (c.ran) lines.push(`Agent phản biện đã kiểm ${report.findings.length + c.dismissed.length} phát hiện: giữ ${report.findings.length}, loại ${c.dismissed.length}.`);
    else lines.push(`Agent phản biện không chạy: ${c.note ?? "không rõ lý do"}`);
    if (c.alreadyDismissed > 0) lines.push("", `${c.alreadyDismissed} phát hiện đã bị loại ở các lần phản biện trước nên không hiện lại.`);
    for (const d of c.dismissed) lines.push("", `- Đã loại **${d.title}** (\`${d.id}\`): ${d.reason}`);
    lines.push("");
  }
  if (report.findings.length === 0) lines.push("Không có phát hiện nào từ bộ quét cơ học.");
  else {
    lines.push("| Mức | Số phát hiện |", "|---|---|");
    for (const t of tiers) lines.push(`| ${TIER_TITLE[t]} | ${report.findings.filter((f) => f.tier === t).length} |`);
  }
  for (const mode of ["fix", "cleanup", "docs", "security", "restructure"] as AuditMode[]) {
    const fs = report.findings.filter((f) => f.mode === mode);
    if (!fs.length) continue;
    lines.push("", `## ${MODE_TITLE[mode]}`, "");
    for (const t of tiers) {
      const tier = fs.filter((f) => f.tier === t);
      if (!tier.length) continue;
      lines.push(`### ${TIER_TITLE[t]}`, "", ...tier.map(findingBlock), "");
    }
  }
  if (report.modes.includes("fix")) lines.push("", "## Sửa lỗi", "", "Lỗi thật được tìm khi chạy lệnh kiểm tra trong worktree của lệnh \"Sửa lỗi\"; bộ quét cơ học không chạy test.");
  if (report.skipped.length) lines.push("", "## Không quét được", "", ...report.skipped.map((s) => `- ${s}`));
  const mem = memorySuggestions(report);
  if (mem.length) lines.push("", "## Gợi ý cho bộ nhớ riêng của Claude (không tự ghi)", "", "Ứng dụng không ghi vào bộ nhớ riêng của Claude. Nếu thấy đáng nhớ, hãy tự thêm:", "", ...mem.map((m) => `- ${m}`));
  lines.push("", "---", "Báo cáo do chức năng Rà Repo của TNF CLI tạo từ bộ quét cơ học; các mục cần phán đoán được xử lý trong worktree riêng và chờ duyệt trước khi gộp.");
  return lines.join("\n");
}
