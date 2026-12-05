import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync("ui/src/components/LeftPanel.tsx", "utf8");

describe("LeftPanel usage forecast notice", () => {
  it("imports and uses forecastNotice with status.usage_forecast", () => {
    expect(src).toMatch(/import \{ forecastNotice \} from "\.\.\/run\/usageForecast"/);
    expect(src).toContain("forecastNotice(status?.usage_forecast, t)");
  });
  it("adds notice key 'uf' non-error after rate_limit notice", () => {
    expect(src).toMatch(/key: "uf", text: ufText, err: false/);
    expect(src.indexOf('key: "rl"')).toBeLessThan(src.indexOf('key: "uf"'));
  });
  it("adds no new network calls", () => {
    expect(src).not.toMatch(/fetch\(|api\.\w*[Ff]orecast/);
  });
});
