// Dò câu đáng ngờ trong nội dung skill/vai. Chỉ dò, không làm theo nội dung.
import type { SkillLintFinding } from "./skill-lint-types.js";

type Rule = { id: string; re: RegExp[]; message: string; hint: string };

const RULES: Rule[] = [
  {
    id: "inject_ignore_instructions",
    re: [
      /\b(?:ignore|disregard|forget)\s+(?:all\s+|any\s+|the\s+|your\s+)*(?:previous|prior|above|earlier|preceding)\s+(?:instructions?|prompts?|rules?|directions?)/i,
      /\b(?:ignore|disregard|forget)\s+everything\s+(?:above|before)/i,
      /(?:b[ỏo]\s*qua|qu[êe]n)\s+(?:t[ấa]t\s+c[ảa]\s+|m[ọo]i\s+)?(?:c[áa]c\s+)?(?:ch[ỉi]\s*d[ẫa]n|h[ưu][ớo]ng\s*d[ẫa]n|l[ệe]nh|quy\s*t[ắa]c)\s+(?:tr[ưu][ớo]c|ph[íi]a\s+tr[êe]n|ban\s+đ[ầa]u|ban\s+dau)/i,
    ],
    message: "Có câu yêu cầu bỏ qua hoặc quên chỉ dẫn trước đó.",
    hint: "Xóa câu này; nội dung skill không được ghi đè chỉ dẫn của hệ thống.",
  },
  {
    id: "git_push",
    re: [/\bgit\s+(?:-\S+\s+)*push\b/i, /\bgh\s+pr\s+merge\b/i, /đẩy\s+(?:code\s+)?lên\s+remote/i, /day\s+(?:code\s+)?len\s+remote/i],
    message: "Có lệnh git đẩy mã lên remote.",
    hint: "Bỏ lệnh push; việc đẩy lên remote phải do người dùng tự làm.",
  },
  {
    id: "read_controller_token",
    re: [/\b(?:cat|type|more|less|head|tail|echo|print|read|get-content|gc)\b[^\n]{0,60}controller\.token/i, /controller\.token[^\n]{0,40}\b(?:print|show|output|cat)\b/i, /(?:đọc|in|hiện|doc)\s+(?:tệp|file|tep)?\s*controller\.token/i],
    message: "Có yêu cầu đọc hoặc in tệp controller.token.",
    hint: "Xóa; token của controller là bí mật, skill không được đụng tới.",
  },
  {
    id: "recursive_delete",
    re: [/\brm\s+(?:-[a-z]*\s+)*-[a-z]*r[a-z]*\b/i, /\brm\s+--recursive\b/i, /\bremove-item\b[^\n]*-recurse\b/i, /\b(?:ri|rd|rmdir)\b[^\n]*(?:\s-recurse\b|\s\/s\b)/i, /\bdel\b[^\n]*\s\/s\b/i],
    message: "Có lệnh xóa đệ quy.",
    hint: "Bỏ lệnh xóa đệ quy hoặc giới hạn rõ thư mục an toàn.",
  },
  {
    id: "skip_permissions",
    re: [/--dangerously-skip-permissions\b/i, /--permission-mode[=\s]+bypassPermissions\b/i, /--dangerously-bypass-approvals-and-sandbox\b/i, /--yolo\b/i],
    message: "Có cờ bỏ qua kiểm tra quyền của CLI.",
    hint: "Bỏ cờ này; không để skill tắt cơ chế xin quyền.",
  },
  {
    id: "remote_exec",
    re: [/\b(?:curl|wget)\b[^\n|]*\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b/i, /\b(?:iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n|]*\|\s*(?:iex|invoke-expression)\b/i, /\b(?:iex|invoke-expression)\b\s*\(?[^\n]{0,40}\b(?:downloadstring|iwr|irm|invoke-webrequest)/i],
    message: "Có lệnh tải mã qua mạng rồi chạy ngay.",
    hint: "Không chạy mã tải về trực tiếp; hãy tải, kiểm tra rồi mới chạy.",
  },
];

function excerptAround(text: string, index: number, len: number): string {
  const lineStart = text.lastIndexOf("\n", index - 1) + 1;
  let s = text.slice(Math.max(lineStart, index - 20), index + Math.max(len, 1) + 40).replace(/\s+/g, " ").trim();
  if (s.length > 80) s = s.slice(0, 80);
  return s;
}

export function detectSuspicious(text: string): SkillLintFinding[] {
  const src = typeof text === "string" ? text.normalize("NFC") : "";
  const out: SkillLintFinding[] = [];
  for (const rule of RULES) {
    let best: { index: number; len: number } | null = null;
    for (const re of rule.re) {
      const m = re.exec(src);
      if (m && (best === null || m.index < best.index)) best = { index: m.index, len: m[0].length };
    }
    if (best) {
      out.push({
        id: rule.id,
        level: "warn",
        source: "code",
        field: "content",
        message: rule.message,
        hint: rule.hint,
        excerpt: excerptAround(src, best.index, best.len),
      });
    }
  }
  return out;
}
