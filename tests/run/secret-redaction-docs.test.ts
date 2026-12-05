import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const doc = fs.readFileSync(path.join(process.cwd(), "docs", "secret-redaction.md"), "utf8");

describe("docs/secret-redaction.md", () => {
  it("has the main sections", () => {
    for (const h of ["Nơi che", "Nhãn thay thế", "Nguồn giá trị literal", "redactions.json", "ReDoS", "mã băm git", "Gỡ lỗi", "delta"]) {
      expect(doc).toContain(h);
    }
  });

  it("lists the label format and every kind", () => {
    expect(doc).toContain("[ĐÃ CHE:<kind>]");
    for (const k of ["khoa-anthropic", "khoa-openai", "token-github", "khoa-aws", "token-slack", "khoa-google", "khoa-rieng", "jwt", "token-bearer", "chuoi-ket-noi", "token-stripe", "token-npm", "gan-bi-mat", "gia-tri-env"]) {
      expect(doc).toContain(`\`${k}\``);
    }
  });

  it("names the right files and functions", () => {
    for (const n of ["redactText", "writeRedactionReport", "buildRunRedactValues", "finalizeRunRedaction", "collectEnvSecretValues", "collectSensitiveEnvValues", "redactionNoticeText", "isLikelyHash", "splitSafeTail", "StreamParser", "RunEventSink", "stream.jsonl", "test-result.txt", "stderr", "secrets_redacted", "DeltaCoalescer"]) {
      expect(doc).toContain(n);
    }
  });

  it("credits gitleaks under MIT and states the regex limit", () => {
    expect(doc).toContain("gitleaks");
    expect(doc).toContain("MIT");
    expect(doc.toLowerCase()).toContain("không ngắt được regex giữa chừng");
  });

  it("mentions only existing source files", () => {
    for (const f of ["redact.ts", "redact-launch.ts", "redact-env.ts", "run-event-sink.ts", "run-launch.ts", "stream-parser.ts"]) {
      expect(doc).toContain(f);
      expect(fs.existsSync(path.join(process.cwd(), "src", "core", "run", f))).toBe(true);
    }
  });
});
