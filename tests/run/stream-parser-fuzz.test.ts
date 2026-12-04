import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { StreamParser, summarizeToolInput, truncate, usageFrom } from "../../src/core/run/stream-parser.js";
import {
  FUZZ_RUNS,
  FUZZ_SEED,
  arbEventScript,
  arbGarbageLine,
  arbOddRateLimitLine,
  arbTruncatedLine,
  arbValidEventLine,
} from "./stream-fuzz-arbitraries.js";

// Kiểm thử thuộc tính (fuzz) cho StreamParser: seed/số lần chạy cố định, không ghi file, không spawn tiến trình.
const OPTS = { seed: FUZZ_SEED, numRuns: FUZZ_RUNS };

/** Dòng mà JSON.parse ra object có `type` là chuỗi: có thể là sự kiện hợp lệ do ngẫu nhiên nên bị loại khỏi nhóm "rác". */
function isTypedObject(line: string): boolean {
  try {
    const v: unknown = JSON.parse(line);
    return typeof v === "object" && v !== null && typeof (v as Record<string, unknown>)["type"] === "string";
  } catch {
    return false;
  }
}

const types = (events: { type: string }[]): string[] => events.map((e) => e.type);

function feedAll(lines: string[]): { type: string }[] {
  const p = new StreamParser("run-fake");
  return lines.flatMap((l) => p.feedLine(l));
}

describe("stream-parser fuzz", () => {
  describe("(1) feedLine không ném, luôn trả mảng", () => {
    it("dòng từ arbValidEventLine", () => {
      fc.assert(
        fc.property(arbValidEventLine(), (c) => {
          const out = new StreamParser("run-fake").feedLine(c.line);
          expect(Array.isArray(out)).toBe(true);
        }),
        OPTS,
      );
    });

    it("dòng arbGarbageLine ra đúng một sự kiện unknown", () => {
      fc.assert(
        fc.property(arbGarbageLine().filter((l) => !isTypedObject(l)), (line) => {
          const out = new StreamParser("run-fake").feedLine(line);
          expect(types(out)).toEqual(["unknown"]);
        }),
        OPTS,
      );
    });

    it("dòng arbTruncatedLine ra đúng một sự kiện unknown", () => {
      fc.assert(
        fc.property(arbTruncatedLine().filter((l) => !isTypedObject(l)), (line) => {
          const out = new StreamParser("run-fake").feedLine(line);
          expect(types(out)).toEqual(["unknown"]);
        }),
        OPTS,
      );
    });

    it("dòng arbOddRateLimitLine không ném và trả mảng", () => {
      fc.assert(
        fc.property(arbOddRateLimitLine(), (line) => {
          expect(Array.isArray(new StreamParser("run-fake").feedLine(line))).toBe(true);
        }),
        OPTS,
      );
    });

    it("chuỗi tùy ý fc.string(): không ném, trả mảng; không phải object có type thì khác rỗng ra đúng một unknown", () => {
      fc.assert(
        fc.property(fc.string(), (s) => {
          const out = new StreamParser("run-fake").feedLine(s);
          expect(Array.isArray(out)).toBe(true);
          if (s.trim() === "") expect(out).toEqual([]);
          else if (!isTypedObject(s)) expect(types(out)).toEqual(["unknown"]);
        }),
        OPTS,
      );
    });

    it("dòng rỗng hoặc chỉ khoảng trắng ra mảng rỗng", () => {
      fc.assert(
        fc.property(fc.array(fc.constantFrom(" ", "\t", "\r", "\n", " "), { maxLength: 10 }).map((a) => a.join("")), (s) => {
          expect(new StreamParser("run-fake").feedLine(s)).toEqual([]);
        }),
        OPTS,
      );
    });
  });

  describe("(2) không mất sự kiện hợp lệ", () => {
    it("arbValidEventLine: loại sự kiện đúng expectTypes (parser mới cho mỗi dòng)", () => {
      fc.assert(
        fc.property(arbValidEventLine(), (c) => {
          const out = new StreamParser("run-fake").feedLine(c.line);
          expect(types(out)).toEqual(c.expectTypes);
        }),
        OPTS,
      );
    });

    it("arbEventScript: feed tuần tự ra đúng expectTypes", () => {
      fc.assert(
        fc.property(arbEventScript(), (s) => {
          expect(types(feedAll(s.lines))).toEqual(s.expectTypes);
        }),
        OPTS,
      );
    });

    it("chèn dòng rác vào giữa kịch bản: các sự kiện không phải unknown không đổi", () => {
      fc.assert(
        fc.property(
          arbEventScript(),
          fc.array(fc.tuple(arbGarbageLine().filter((l) => !isTypedObject(l)), fc.nat({ max: 1000 })), { minLength: 1, maxLength: 5 }),
          (s, garbage) => {
            const lines = [...s.lines];
            for (const [g, pos] of garbage) lines.splice(pos % (lines.length + 1), 0, g);
            const out = feedAll(lines);
            expect(types(out).filter((t) => t !== "unknown")).toEqual(s.expectTypes);
            expect(out.filter((e) => e.type === "unknown").length).toBe(garbage.length);
          },
        ),
        OPTS,
      );
    });
  });

  describe("(3) usage", () => {
    // Giá trị usage thô (literal JSON): số âm, 0, số lớn (<= 1e12), chuỗi "NaN"/"Infinity", null, và 1e999 (JSON.parse ra Infinity).
    const arbRawNum = fc.oneof(
      fc.integer({ min: -1_000_000_000_000, max: 1_000_000_000_000 }).map(String),
      fc.constantFrom('"NaN"', '"Infinity"', '"-Infinity"', "1e999", "-1e999", "null", "0", "-1", "true"),
    );
    const arbUsageRaw = fc
      .tuple(arbRawNum, arbRawNum, arbRawNum, arbRawNum)
      .map(([a, b, c, d]) => `{"input_tokens":${a},"output_tokens":${b},"cache_read_input_tokens":${c},"cache_creation_input_tokens":${d}}`);
    const arbAgentRef = fc.constantFrom("null", '"toolu_fz_a"', '"toolu_fz_b"');
    const arbMsgId = fc.constantFrom("m1", "m2", "m3");
    // Mỗi dòng usage: assistant (kèm usage) hoặc stream_event/message_delta; id message lặp lại để thử cả snapshot trùng/giảm.
    const arbUsageLine = fc.oneof(
      fc.tuple(arbMsgId, arbAgentRef, arbUsageRaw).map(([id, ref, u]) => `{"type":"assistant","parent_tool_use_id":${ref},"message":{"id":"${id}","content":[],"usage":${u}}}`),
      fc.tuple(arbMsgId, arbAgentRef, arbUsageRaw).map(([id, ref, u]) => `{"type":"stream_event","parent_tool_use_id":${ref},"api_message_id":"${id}","event":{"type":"message_delta","usage":${u}}}`),
    );

    const FIELDS = ["input", "output", "cache_read", "cache_write"] as const;
    const okUsage = (u: Record<(typeof FIELDS)[number], number>): boolean => FIELDS.every((f) => Number.isFinite(u[f]) && u[f] >= 0);
    const notDecreasing = (before: Record<(typeof FIELDS)[number], number>, after: Record<(typeof FIELDS)[number], number>): boolean => FIELDS.every((f) => after[f] >= before[f]);

    it("totalUsage và usage từng agent hữu hạn, >= 0, không giảm sau mỗi dòng; usage.update có trường >= 0", () => {
      fc.assert(
        fc.property(fc.array(arbUsageLine, { minLength: 1, maxLength: 10 }), (lines) => {
          const p = new StreamParser("run-fake");
          for (const line of lines) {
            const totalBefore = { ...p.totalUsage };
            // Chỉ so các agent đã tồn tại trước dòng này (agent mới được đăng ký giữa chừng thì không có "trước").
            const before = new Map([...p.agents].map(([id, a]) => [id, { ...a.usage }]));
            const events = p.feedLine(line);
            expect(okUsage(p.totalUsage)).toBe(true);
            expect(notDecreasing(totalBefore, p.totalUsage)).toBe(true);
            for (const [id, prev] of before) {
              const a = p.agents.get(id);
              expect(a).toBeDefined();
              expect(okUsage(a!.usage)).toBe(true);
              expect(notDecreasing(prev, a!.usage)).toBe(true);
            }
            for (const a of p.agents.values()) expect(okUsage(a.usage)).toBe(true);
            for (const e of events) {
              if (e.type === "usage.update") {
                expect(FIELDS.every((f) => Number.isFinite(e.usage[f]) && e.usage[f] >= 0)).toBe(true);
              }
            }
          }
        }),
        OPTS,
      );
    });

    it("usageFrom luôn trả số hữu hạn (không khẳng định >= 0: usageFrom không chặn số âm)", () => {
      const arbField = fc.oneof(fc.anything(), fc.double(), fc.constantFrom(Infinity, -Infinity, NaN, -5));
      const arbShaped = fc.record({
        input_tokens: arbField,
        output_tokens: arbField,
        cache_read_input_tokens: arbField,
        cache_creation_input_tokens: arbField,
      });
      fc.assert(
        fc.property(fc.oneof(fc.anything(), arbShaped), (v) => {
          const u = usageFrom(v);
          for (const f of FIELDS) expect(Number.isFinite(u[f])).toBe(true);
        }),
        OPTS,
      );
    });
  });

  describe("(4) rate.limit lạ", () => {
    // Loại dòng có utilization = Number.MAX_VALUE: pct = round(MAX_VALUE*1000)/10 = Infinity (lỗi thứ ba, xem phần "lỗi đã biết").
    const hasMaxUtilization = (line: string): boolean => {
      const v = JSON.parse(line) as { rate_limit_info?: { unifiedWindows?: Record<string, { utilization?: unknown }> } };
      const w = v.rate_limit_info?.unifiedWindows;
      return !!w && !Array.isArray(w) && Object.values(w).some((x) => x?.utilization === Number.MAX_VALUE);
    };

    it("status là chuỗi, pct là null hoặc số hữu hạn, resets_at là null hoặc số dương", () => {
      fc.assert(
        fc.property(arbOddRateLimitLine().filter((l) => !hasMaxUtilization(l)), (line) => {
          const events = new StreamParser("run-fake").feedLine(line);
          expect(events.length).toBe(1);
          for (const e of events) {
            if (e.type !== "rate.limit") throw new Error(`loại sự kiện không mong đợi: ${e.type}`);
            expect(typeof e.status).toBe("string");
            for (const pct of [e.five_hour_pct, e.seven_day_pct]) {
              expect(pct === null || (typeof pct === "number" && Number.isFinite(pct))).toBe(true);
            }
            expect(e.resets_at === null || (typeof e.resets_at === "number" && Number.isFinite(e.resets_at) && e.resets_at > 0)).toBe(true);
          }
        }),
        OPTS,
      );
    });
  });

  describe("(5) truncate và summarizeToolInput", () => {
    const arbSpaceyText = fc.array(fc.constantFrom("a", "b", " ", "\t", "\n", "\r\n", " ", " ", "😀", "việt"), { maxLength: 60 }).map((a) => a.join(""));

    it("truncate(s, max) dài <= max và không có khoảng trắng liên tiếp", () => {
      fc.assert(
        fc.property(fc.oneof(arbSpaceyText, fc.string({ maxLength: 80 })), fc.integer({ min: 1, max: 1000 }), (s, max) => {
          const out = truncate(s, max);
          expect(out.length).toBeLessThanOrEqual(max);
          expect(/\s\s/.test(out)).toBe(false);
        }),
        OPTS,
      );
    });

    it("summarizeToolInput(tool, input bất kỳ) dài <= 160 và không ném", () => {
      const arbTool = fc.oneof(fc.constantFrom("Agent", "Task", "WebSearch", "WebFetch", "Read", "Write", "Edit", "Bash", "Other"), fc.string({ maxLength: 12 }));
      const arbInput = fc.oneof(fc.anything(), fc.constant(undefined), fc.constant(null), fc.record({ command: fc.anything(), file_path: fc.anything(), query: fc.anything(), url: fc.anything(), subagent_type: fc.anything(), description: fc.anything(), prompt: fc.anything() }, { requiredKeys: [] }));
      fc.assert(
        fc.property(arbTool, arbInput, (tool, input) => {
          const out = summarizeToolInput(tool, input);
          expect(typeof out).toBe("string");
          expect(out.length).toBeLessThanOrEqual(160);
        }),
        OPTS,
      );
    });
  });

  describe("(6) finalize không ném", () => {
    it("sau dãy dòng bất kỳ (kịch bản + rác + chuỗi tùy ý)", () => {
      fc.assert(
        fc.property(arbEventScript(), fc.array(fc.oneof(arbGarbageLine(), fc.string(), arbOddRateLimitLine()), { maxLength: 6 }), (s, extra) => {
          const p = new StreamParser("run-fake");
          for (const l of [...s.lines, ...extra]) p.feedLine(l);
          expect(Array.isArray(p.finalize())).toBe(true);
        }),
        OPTS,
      );
    });

    it("finalize ngay trên parser rỗng cũng không ném", () => {
      expect(Array.isArray(new StreamParser("run-fake").finalize())).toBe(true);
    });
  });

  describe("lỗi đã biết (ngoài phạm vi sửa)", () => {
    // Lỗi: truncate cắt bằng slice theo đơn vị UTF-16 nên có thể cắt giữa cặp surrogate của emoji,
    // để lại surrogate cao lẻ ("a\uD83D…"). Khi ai đó sửa lỗi này, it.fails sẽ báo fail:
    // lúc đó hãy chuyển it.fails thành it thường.
    it.fails("truncate không để lại surrogate lẻ khi cắt giữa emoji", () => {
      const out = truncate("a😀b", 3);
      expect(out).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
    });

    // Lỗi: usageFromModelUsage (trong finalize) dùng num() không chặn số âm, nên modelUsage có số âm
    // làm run.result.usage âm. Khi sửa lỗi này, it.fails sẽ báo fail: hãy chuyển thành it thường.
    it.fails("finalize: run.result.usage không âm khi modelUsage có số âm", () => {
      const p = new StreamParser("run-fake");
      p.feedLine(JSON.stringify({ type: "result", subtype: "success", is_error: false, result: "x", modelUsage: { "fake-model": { inputTokens: -5, outputTokens: 3 } } }));
      const ev = p.finalize().find((e) => e.type === "run.result");
      if (!ev || ev.type !== "run.result") throw new Error("thiếu run.result");
      expect(ev.usage.input).toBeGreaterThanOrEqual(0);
    });

    // Lỗi thứ ba: handleRateLimit tính pct = round(utilization*1000)/10 mà không chặn tràn, nên
    // utilization = Number.MAX_VALUE cho five_hour_pct = Infinity (không hữu hạn). Khi sửa, it.fails báo fail.
    it.fails("rate.limit: five_hour_pct hữu hạn khi utilization = Number.MAX_VALUE", () => {
      const line = JSON.stringify({ type: "rate_limit_event", rate_limit_info: { status: "allowed", unifiedWindows: { five_hour: { utilization: Number.MAX_VALUE } } } });
      const ev = new StreamParser("run-fake").feedLine(line)[0];
      if (!ev || ev.type !== "rate.limit") throw new Error("thiếu rate.limit");
      expect(Number.isFinite(ev.five_hour_pct)).toBe(true);
    });
  });
});
