import { describe, expect, it } from "vitest";
import { skillHintsByRole, splitLibraryItems } from "../../src/core/run/library-skills.js";
import type { LibraryItem } from "../../src/core/roles/role-library.js";

function item(id: string, name: string, type: "skill" | "prompt", content: string, roleIds: string[] = []): LibraryItem {
  return { id, name, type, content, roleIds, createdAt: 1 };
}

describe("splitLibraryItems", () => {
  const items = [
    item("a", "A", "skill", "# A\n\nbody a"),
    item("b", "B", "prompt", "body b"),
    item("c", "C", "skill", "body c"),
    item("d", "D", "prompt", "body d")
  ];

  it("inline mode puts everything inline", () => {
    const r = splitLibraryItems(items, "inline");
    expect(r.inline.map((i) => i.id)).toEqual(["a", "b", "c", "d"]);
    expect(r.onDemand).toEqual([]);
  });

  it("ondemand splits skills from prompts, keeps order, does not mutate input", () => {
    const copy = [...items];
    const r = splitLibraryItems(items, "ondemand");
    expect(r.onDemand.map((i) => i.id)).toEqual(["a", "c"]);
    expect(r.inline.map((i) => i.id)).toEqual(["b", "d"]);
    expect(items).toEqual(copy);
  });
});

describe("skillHintsByRole", () => {
  it("object entries: assigns by roleIds, empty roleIds and unknown itemId go to coordinator", () => {
    const items = [
      item("i1", "Alpha", "skill", "x", ["dev", "qa"]),
      item("i2", "Beta", "skill", "y", []),
      item("i3", "Gamma", "skill", "z", ["dev"])
    ];
    const skills = [
      { slug: "lib-alpha", itemId: "i1", description: "Mo ta alpha", bytes: 10 },
      { slug: "lib-beta", itemId: "i2", description: "Mo ta beta", bytes: 10 },
      { slug: "lib-gamma", itemId: "i3", description: "Mo ta gamma", bytes: 10 },
      { slug: "lib-ghost", itemId: "nope", description: "Mo ta ghost", bytes: 10 }
    ];
    const r = skillHintsByRole(skills, items);
    expect(Object.keys(r.byRole).sort()).toEqual(["dev", "qa"]);
    expect(r.byRole["dev"]).toHaveLength(2);
    expect(r.byRole["dev"]![0]).toContain("lib-alpha");
    expect(r.byRole["dev"]![1]).toContain("lib-gamma");
    expect(r.byRole["qa"]).toHaveLength(1);
    expect(r.coordinator).toHaveLength(2);
    expect(r.coordinator[0]).toContain("lib-beta");
    expect(r.coordinator[1]).toContain("lib-ghost");
  });

  it("duplicate slugs (-2) map to the right item by itemId", () => {
    const items = [
      item("i1", "Same Name", "skill", "# First\n\nbody", ["dev"]),
      item("i2", "Same Name", "skill", "# Second\n\nbody", ["qa"])
    ];
    const r = skillHintsByRole(
      [
        { slug: "lib-same-name", itemId: "i1", description: "First", bytes: 1 },
        { slug: "lib-same-name-2", itemId: "i2", description: "Second", bytes: 1 }
      ],
      items
    );
    expect(r.byRole["dev"]).toHaveLength(1);
    expect(r.byRole["dev"]![0]).toContain("lib-same-name: First");
    expect(r.byRole["qa"]).toHaveLength(1);
    expect(r.byRole["qa"]![0]).toContain("lib-same-name-2: Second");
    expect(r.coordinator).toEqual([]);
  });

  it("each line has slug, description and the word Skill, and never the skill body", () => {
    const items = [item("i1", "Alpha", "skill", "# Tieu de\n\nSECRET_BODY_TEXT", [])];
    const r = skillHintsByRole([{ slug: "lib-alpha", itemId: "i1", description: "Tieu de", bytes: 30 }], items);
    expect(r.coordinator).toHaveLength(1);
    const line = r.coordinator[0]!;
    expect(line).toContain("lib-alpha");
    expect(line).toContain("Tieu de");
    expect(line).toContain("Skill");
    expect(line).not.toContain("SECRET_BODY_TEXT");
  });

  it("long description (1000 chars) is cut to a line of at most 300 chars ending in an ellipsis", () => {
    const items = [item("i1", "Long", "skill", "x".repeat(1000), [])];
    const r = skillHintsByRole([{ slug: "lib-long", itemId: "i1", description: "x".repeat(1000), bytes: 1000 }], items);
    const line = r.coordinator[0]!;
    expect(line.length).toBeLessThanOrEqual(300);
    expect(line).toContain("…. Cần dùng");
    expect(line).toContain("lib-long");

    const objLine = skillHintsByRole(
      [{ slug: "lib-long", itemId: "i1", description: "y".repeat(1000), bytes: 1 }],
      items
    ).coordinator[0]!;
    expect(objLine.length).toBeLessThanOrEqual(300);
    expect(objLine).toContain("…");
  });

  it("budget <= 1 drops the description but keeps the slug", () => {
    const slug = "s".repeat(230);
    const items = [item("i1", "Long", "skill", "x", [])];
    const r = skillHintsByRole([{ slug, itemId: "i1", description: "MOTA", bytes: 1 }], items);
    const line = r.coordinator[0]!;
    expect(line).toContain(slug);
    expect(line).not.toContain("MOTA");
    expect(line.length).toBeLessThanOrEqual(300);
  });

  it("item without ticked roles goes to coordinator", () => {
    const items = [item("i1", "Free", "skill", "# Free skill", [])];
    const r = skillHintsByRole([{ slug: "lib-free", itemId: "i1", description: "Free skill", bytes: 12 }], items);
    expect(r.byRole).toEqual({});
    expect(r.coordinator).toHaveLength(1);
  });

  it("empty input returns empty result without throwing", () => {
    expect(skillHintsByRole([], [])).toEqual({ byRole: {}, coordinator: [] });
    const lone = skillHintsByRole([{ slug: "lib-x", itemId: "none", description: "X", bytes: 1 }], []);
    expect(lone.byRole).toEqual({});
    expect(lone.coordinator).toHaveLength(1);
  });
});
