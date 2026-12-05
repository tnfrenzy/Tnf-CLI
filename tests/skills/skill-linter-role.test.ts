import path from "node:path";
import { describe, expect, it } from "vitest";
import { catalogFile, readCatalog } from "../../src/core/roles/role-catalog.js";
import { MAX_LIBRARY_ROLES } from "../../src/core/roles/role-library.js";
import { MAX_DESCRIPTION, MAX_PROMPT } from "../../src/core/run/extras.js";

const CAT = readCatalog(catalogFile(path.resolve(__dirname, "..", "..")));
const role = CAT.find((r) => r.id === "skill-linter");

describe("skill-linter catalog role", () => {
  it("exists with exactly Read, Grep, Glob", () => {
    expect(role).toBeDefined();
    expect(role!.tools).toEqual(["Read", "Grep", "Glob"]);
  });
  it("fits the library limit and size caps", () => {
    expect(CAT.length).toBeLessThanOrEqual(MAX_LIBRARY_ROLES);
    expect(role!.description.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(role!.prompt.length).toBeLessThanOrEqual(MAX_PROMPT);
  });
  it("prompt treats content as untrusted and demands json output", () => {
    const p = role!.prompt.toLowerCase();
    expect(p).toContain("untrusted");
    expect(p).toContain("json");
    for (const k of ["id", "level", "field", "message", "hint"]) expect(p).toContain(`"${k}"`);
    expect(p).toContain("do not edit");
  });
});
