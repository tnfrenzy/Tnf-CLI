/*
 * Agent Skill SKILL.md validator.
 *
 * Source of rules: agentskills/skills-ref (skills-ref/src/skills_ref/validator.py),
 * licensed under Apache-2.0, Copyright 2025 Anthropic, PBC.
 * License: Apache-2.0 (https://www.apache.org/licenses/LICENSE-2.0)
 *
 * Modified: rewritten in TypeScript from the rules (no upstream code copied);
 * allowed keys restricted to name and description (upstream allows more).
 */

const FRONTMATTER_RE = /^---\n([\s\S]*?)\n---(?:\n|$)/;
const ALLOWED_KEYS = new Set(["name", "description"]);
const MAX_NAME = 64;
const MAX_DESCRIPTION = 1024;

function parseValue(key: string, raw: string, errors: string[]): string | undefined {
  const v = raw.trim();
  if (v.startsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(v);
      if (typeof parsed !== "string") {
        errors.push(`Giá trị của khóa "${key}" phải là chuỗi.`);
        return undefined;
      }
      return parsed;
    } catch {
      errors.push(`Giá trị của khóa "${key}" là chuỗi JSON không hợp lệ.`);
      return undefined;
    }
  }
  if (v.length >= 2 && v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1);
  return v;
}

export function validateAgentSkillMd(text: string, dirName: string): string[] {
  const errors: string[] = [];
  try {
    let src = String(text ?? "");
    if (src.charCodeAt(0) === 0xfeff) src = src.slice(1);
    src = src.replace(/\r\n?/g, "\n");
    const m = FRONTMATTER_RE.exec(src);
    if (!m) return ["Thiếu khối frontmatter (---) ở đầu SKILL.md."];

    const values = new Map<string, string | undefined>();
    for (const line of (m[1] ?? "").split("\n")) {
      if (line.trim() === "" || line.trim().startsWith("#")) continue;
      const km = /^([A-Za-z0-9_-]+):(?:[ \t]+(.*))?$/.exec(line);
      if (!km) {
        errors.push(`Dòng frontmatter không đúng dạng "khóa: giá trị": ${line.trim()}`);
        continue;
      }
      const key = km[1] ?? "";
      if (values.has(key)) {
        errors.push(`Khóa "${key}" bị trùng.`);
        continue;
      }
      if (!ALLOWED_KEYS.has(key)) {
        errors.push(`Khóa "${key}" không được phép; chỉ cho phép name và description.`);
        values.set(key, undefined);
        continue;
      }
      values.set(key, parseValue(key, km[2] ?? "", errors));
    }

    // name
    if (!values.has("name")) {
      errors.push('Thiếu trường bắt buộc "name".');
    } else {
      const raw = values.get("name");
      if (raw !== undefined) {
        const name = raw.trim().normalize("NFKC");
        if (name.length === 0) errors.push('Trường "name" không được rỗng.');
        else {
          if (name.length > MAX_NAME) errors.push(`name dài ${name.length} ký tự, vượt tối đa ${MAX_NAME}.`);
          if (name !== name.toLowerCase()) errors.push("name phải viết chữ thường.");
          if (name.startsWith("-") || name.endsWith("-")) errors.push("name không được bắt đầu hoặc kết thúc bằng dấu gạch nối.");
          if (name.includes("--")) errors.push("name không được chứa hai dấu gạch nối liền nhau.");
          if (!/^[\p{L}\p{N}-]+$/u.test(name)) errors.push("name chỉ được chứa chữ, số và dấu gạch nối.");
          const dir = String(dirName ?? "").trim().normalize("NFKC");
          if (name !== dir) errors.push(`name "${name}" không khớp tên thư mục "${dir}".`);
        }
      }
    }

    // description
    if (!values.has("description")) {
      errors.push('Thiếu trường bắt buộc "description".');
    } else {
      const raw = values.get("description");
      if (raw !== undefined) {
        const desc = raw.trim();
        if (desc.length === 0) errors.push('Trường "description" không được rỗng.');
        else if (desc.length > MAX_DESCRIPTION) {
          errors.push(`description dài ${desc.length} ký tự, vượt tối đa ${MAX_DESCRIPTION}.`);
        }
      }
    }
  } catch (e) {
    errors.push(`Lỗi không mong đợi khi kiểm SKILL.md: ${e instanceof Error ? e.message : String(e)}`);
  }
  return errors;
}
