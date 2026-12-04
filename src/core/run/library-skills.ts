/**
 * Pure helpers for on-demand library skills: split items by delivery mode and build per-role hint lines.
 * Nothing here reads or writes disk. All imports are type-only; hints use the slug and description
 * already produced by buildRunSkillDir (RunSkillDir["skills"]).
 */
import type { LibrarySkillMode } from "../app/config.js";
import type { LibraryItem } from "../roles/role-library.js";
import type { RunSkillDir } from "./run-skill-dir.js";

const LINE_MAX = 300;
const PREFIX = "- ";
const SUFFIX = ". Cần dùng thì gọi công cụ Skill với tên này, đừng đoán nội dung.";

export function splitLibraryItems(
  items: LibraryItem[],
  mode: LibrarySkillMode
): { inline: LibraryItem[]; onDemand: LibraryItem[] } {
  if (mode !== "ondemand") return { inline: [...items], onDemand: [] };
  const inline: LibraryItem[] = [];
  const onDemand: LibraryItem[] = [];
  for (const item of items) {
    if (item.type === "skill") onDemand.push(item);
    else inline.push(item);
  }
  return { inline, onDemand };
}

function cutDescription(text: string, max: number): string {
  if (text.length <= max) return text;
  let out = text.slice(0, max - 1);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return out.trimEnd() + "…";
}

function hintLine(slug: string, rawDescription: string): string {
  const description = String(rawDescription ?? "").replace(/\s+/g, " ").trim();
  const budget = LINE_MAX - (PREFIX.length + slug.length + 2 + SUFFIX.length);
  if (budget <= 1 || description === "") return PREFIX + slug + SUFFIX;
  return PREFIX + slug + ": " + cutDescription(description, budget) + SUFFIX;
}

export function skillHintsByRole(
  skills: RunSkillDir["skills"],
  items: LibraryItem[]
): { byRole: Record<string, string[]>; coordinator: string[] } {
  const byRole: Record<string, string[]> = {};
  const coordinator: string[] = [];
  const itemById = new Map<string, LibraryItem>();
  for (const item of items) if (!itemById.has(item.id)) itemById.set(item.id, item);

  const place = (line: string, item: LibraryItem | undefined): void => {
    const roles = item?.roleIds ?? [];
    if (!item || roles.length === 0) {
      coordinator.push(line);
      return;
    }
    for (const roleId of roles) (byRole[roleId] ??= []).push(line);
  };

  for (const entry of skills) {
    if (entry && typeof entry === "object") {
      place(hintLine(entry.slug, entry.description), itemById.get(entry.itemId));
    }
  }
  return { byRole, coordinator };
}
