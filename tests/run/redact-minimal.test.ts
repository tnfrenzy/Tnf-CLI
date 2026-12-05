import { describe, expect, it } from "vitest";
import { splitSafeTail } from "../../src/core/run/redact.js";
import { createRunRedactor } from "../../src/core/run/redact-event.js";
import { redactionNoticeText } from "../../src/core/run/redact-report.js";

describe("minimal redactor", () => {
  const secret = "sk-" + "x".repeat(20);
  it("masks extraValues and counts", () => {
    const r = createRunRedactor({ extraValues: [secret] });
    const out = r.event({ type: "text.delta", agent_id: "a", text: `k ${secret}` } as never);
    expect(JSON.stringify(out)).not.toContain(secret);
    expect(r.tally.total).toBe(1);
    expect(redactionNoticeText(r.tally)).toContain("1");
  });
  it("splitSafeTail holds the unbroken tail", () => {
    expect(splitSafeTail("abc defghij")).toEqual({ emit: "abc ", hold: "defghij" });
  });
});
