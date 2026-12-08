// Linter thuần cho skill/vai trong Thư viện: không đọc tệp, không gọi mạng.
import { buildImportPreview, parseFrontmatter } from "./agent-md.js";
import { validateAgentSkillMd } from "./agent-skill-validate.js";
import { LibraryError, normalizeName } from "./role-library.js";
import { detectSuspicious } from "./skill-lint-suspicious.js";
import { summarizeFindings } from "./skill-lint-types.js";
import type { SkillLintFinding, SkillLintInput, SkillLintReport } from "./skill-lint-types.js";
import { MAX_DESCRIPTION, MAX_PROMPT, SAFE_AGENT_TOOLS } from "../run/extras.js";

const KINDS = ["role", "skill", "prompt"] as const;

function isKind(v: unknown): v is SkillLintInput["kind"] {
  return typeof v === "string" && (KINDS as readonly string[]).includes(v);
}

function metaStr(v: string | string[] | undefined): string {
  if (v === undefined) return "";
  return (Array.isArray(v) ? v.join(" ") : v).trim();
}

function optString(o: Record<string, unknown>, key: string): string | undefined {
  const v = o[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string") throw new LibraryError(`Trường "${key}" phải là chuỗi.`, 400);
  return v;
}

const TRIGGER_RE = /(?<![\p{L}])(when|use (when|for|to)|khi|dùng khi)(?![\p{L}])/iu;
const READONLY_RE = /(?<![\p{L}])(review(er|ers|ing)?|audit(or|ing)?|read-only|read only|chỉ đọc|kiểm tra)(?![\p{L}])/iu;
const OVERREACH_TOOLS = ["Edit", "Write", "WebFetch", "WebSearch"];
const CANONICAL_TOOLS = [...SAFE_AGENT_TOOLS, "Bash"] as readonly string[];

function canonTool(t: string): string {
  const s = t.trim();
  return CANONICAL_TOOLS.find((c) => c.toLowerCase() === s.toLowerCase()) ?? s;
}

function norm(s: string): string {
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Chạy các luật cho một mục Thư viện; mỗi luật một dòng PASS/WARN (frontmatter và suspicious có thể nhiều dòng). */
export function lintLibraryEntry(input: SkillLintInput): SkillLintReport {
  const out: SkillLintFinding[] = [];
  const rule = (
    id: string,
    field: SkillLintFinding["field"],
    bad: boolean,
    message: string,
    hint: string,
    passId?: string,
  ): void => {
    out.push({ id: bad ? id : (passId ?? id), level: bad ? "warn" : "pass", source: "code", field, message, hint });
  };
  const name = (input.name ?? "").trim();
  const description = (input.description ?? "").trim();
  const content = input.content ?? "";

  rule("name_present", "name", !name, name ? "Có tên." : "Thiếu tên.", "Đặt trường name cho mục này.");
  if (!name) out[out.length - 1]!.id = "name_missing";
  rule("description_present", "description", !description, description ? "Có mô tả." : "Thiếu mô tả.", "Viết mô tả ngắn nói khi nào dùng.");
  if (!description) out[out.length - 1]!.id = "description_missing";

  if (input.kind === "skill" && input.rawText !== undefined && parseFrontmatter(input.rawText).hasFrontmatter) {
    const errors = validateAgentSkillMd(input.rawText.trimStart(), normalizeName(name));
    if (errors.length === 0) {
      out.push({ id: "frontmatter_ok", level: "pass", source: "code", field: "frontmatter", message: "Frontmatter SKILL.md hợp lệ.", hint: "" });
    }
    for (const e of errors) {
      out.push({ id: "frontmatter_invalid", level: "warn", source: "code", field: "frontmatter", message: e, hint: "Sửa frontmatter theo chuẩn SKILL.md." });
    }
  }

  rule("desc_too_short", "description", description.length < 20, "Mô tả quá ngắn (dưới 20 ký tự).", "Mô tả đủ rõ để agent biết khi nào kích hoạt.");
  rule("desc_no_trigger", "description", !TRIGGER_RE.test(description), "Mô tả không nói khi nào dùng.", 'Thêm cụm như "Dùng khi ..." hoặc "Use when ...".');
  rule("desc_too_long", "description", input.description.length > MAX_DESCRIPTION, `Mô tả dài hơn ${MAX_DESCRIPTION} ký tự.`, "Rút gọn mô tả.");
  rule("prompt_too_long", "content", content.length > MAX_PROMPT, `Nội dung dài hơn ${MAX_PROMPT} ký tự.`, "Rút gọn hoặc tách nội dung.");
  rule("content_empty", "content", content.trim() === "", "Nội dung rỗng.", "Viết nội dung hướng dẫn.");

  const tools = [...new Set((input.tools ?? []).map(canonTool))];
  const hasBash = tools.includes("Bash");
  const unknown = tools.filter((t) => t !== "Bash" && !(SAFE_AGENT_TOOLS as readonly string[]).includes(t));
  rule("tool_bash", "tools", hasBash, "Có công cụ Bash.", "Chỉ cấp Bash khi thật cần.");
  rule("tool_unknown", "tools", unknown.length > 0, `Công cụ ngoài danh sách an toàn: ${unknown.join(", ")}.`, "Dùng công cụ trong danh sách an toàn.");
  const over = tools.filter((t) => OVERREACH_TOOLS.includes(t));
  rule(
    "tool_overreach",
    "tools",
    over.length > 0 && READONLY_RE.test(`${name} ${description}`),
    `Mô tả là xem lại/chỉ đọc nhưng có công cụ ghi hoặc web: ${over.join(", ")}.`,
    "Bỏ công cụ ghi/web khỏi vai chỉ đọc.",
  );

  const seen = new Set<string>();
  let susp = 0;
  const scan = (text: string, field: "content" | "description"): void => {
    for (const f of detectSuspicious(text)) {
      const key = `${f.id}|${norm(f.excerpt ?? f.message)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...f, level: "warn", field });
      susp++;
    }
  };
  scan(content, "content");
  scan(input.description ?? "", "description");
  if (susp === 0) {
    out.push({ id: "suspicious_none", level: "pass", source: "code", field: "content", message: "Không thấy mẫu đáng ngờ.", hint: "" });
  }

  return summarizeFindings(out);
}

/** Chuyển body HTTP thành SkillLintInput; kiểu sai thì ném LibraryError (status 400). */
export function toSkillLintInput(body: unknown): SkillLintInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new LibraryError("Nội dung yêu cầu phải là một đối tượng.", 400);
  }
  const o = body as Record<string, unknown>;

  let kind: SkillLintInput["kind"] | undefined;
  if (o.kind !== undefined && o.kind !== null) {
    if (!isKind(o.kind)) throw new LibraryError('Trường "kind" phải là role, skill hoặc prompt.', 400);
    kind = o.kind;
  }

  let tools: string[] | undefined;
  if (o.tools !== undefined && o.tools !== null) {
    if (!Array.isArray(o.tools) || !o.tools.every((t) => typeof t === "string")) {
      throw new LibraryError('Trường "tools" phải là mảng chuỗi.', 400);
    }
    tools = [...(o.tools as string[])];
  }

  const text = optString(o, "text");
  const name = optString(o, "name");
  const description = optString(o, "description");
  const content = optString(o, "content");

  if (text !== undefined) {
    const fm = parseFrontmatter(text);
    const preview = buildImportPreview(text, {
      ...(kind ? { as: kind } : {}),
      builtinRoles: [],
      libraryRoleIds: [],
      libraryItemCount: 0,
    });
    const outTools: string[] = [];
    if ("tools" in fm.meta) {
      // tools_defaulted: preview tự điền công cụ mặc định, không phải do người viết khai báo.
      const declared = preview.warnings.includes("tools_defaulted") ? [] : preview.tools;
      for (const t of [...declared, ...preview.droppedTools]) if (!outTools.includes(t)) outTools.push(t);
    }
    return {
      kind: preview.kind,
      name: metaStr(fm.meta.name),
      description: metaStr(fm.meta.description),
      content: fm.body,
      tools: outTools,
      rawText: text,
    };
  }

  return {
    kind: kind ?? "role",
    name: name ?? "",
    description: description ?? "",
    content: content ?? "",
    tools: tools ?? [],
  };
}
