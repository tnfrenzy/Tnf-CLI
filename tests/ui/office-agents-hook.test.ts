import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync("ui/src/office/useOfficeAgents.ts", "utf8");

describe("useOfficeAgents wiring", () => {
  it("delegates to createRunFeed with the real socket and REST api, and stops feeds on cleanup", () => {
    expect(src).toContain('import { createRunFeed, type RunFeed } from "./runFeed"');
    expect(src).toMatch(/open: openSocket/);
    expect(src).toMatch(/fetchEvents: api\.events/);
    expect(src).toMatch(/feed\.stop\(\)/);
    expect(src).not.toMatch(/setInterval|setTimeout/);
  });
});
