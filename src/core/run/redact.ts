import { REDACT_RULES, type RedactRule } from "./redact-rules.js";

export interface RedactHit {
  kind: string;
  /** Vị trí bắt đầu theo văn bản gốc. */
  start: number;
  /** Độ dài giá trị gốc đã che. */
  length: number;
}

export interface RedactOptions {
  rules?: readonly RedactRule[];
  extraValues?: string[];
  budgetMs?: number;
  maxScanChars?: number;
  now?: () => number;
}

export function redactLabel(kind: string): string {
  return `[ĐÃ CHE:${kind}]`;
}

/** Khớp mọi nhãn do `redactLabel` tạo ra. */
export const REDACTED_LABEL_RE = /\[ĐÃ CHE:[^\]\s]{1,64}\]/g;

const HASH_RE = /^(?:sha256:)?[0-9a-f]{7,64}$/i;

/** Đúng cho chuỗi hex thuần dài 7..64 (SHA git, sha256), có thể kèm tiền tố `sha256:`. */
export function isLikelyHash(value: string): boolean {
  return HASH_RE.test(value);
}

const DEFAULT_BUDGET_MS = 25;
const DEFAULT_MAX_SCAN_CHARS = 262144;
const WINDOW_OVERLAP = 512;
const MIN_EXTRA_LENGTH = 8;
const EXTRA_KIND = "gia-tri-env";

interface Span {
  start: number;
  end: number;
  kind: string;
}

function overlaps(spans: readonly Span[], start: number, end: number): boolean {
  for (const s of spans) if (start < s.end && end > s.start) return true;
  return false;
}

/** Bản sao regex có cờ `d` để lấy vị trí nhóm bắt; không đụng lastIndex của regex gốc. */
function indexedClone(re: RegExp): RegExp {
  const flags = re.flags.includes("d") ? re.flags : `${re.flags}d`;
  return new RegExp(re.source, flags);
}

function extraVariants(values: readonly string[]): string[] {
  const set = new Set<string>();
  for (const v of values) {
    if (v.length < MIN_EXTRA_LENGTH) continue;
    set.add(v);
    set.add(v.replace(/\\/g, "/"));
    set.add(v.replace(/\//g, "\\"));
  }
  return [...set].filter((v) => v.length >= MIN_EXTRA_LENGTH).sort((a, b) => b.length - a.length);
}

/**
 * Che bí mật trong văn bản. Thứ tự: giá trị literal extraValues, luật fast (luôn chạy), luật generic (chịu ngân sách
 * thời gian tính từ đầu MỖI lời gọi). Mọi khoảng che tính theo toạ độ văn bản gốc rồi dựng chuỗi một lần.
 *
 * Lưu ý ReDoS: regex JS không ngắt được giữa chừng, nên an toàn dựa vào cách viết luật trong redact-rules (không
 * lượng từ lồng nhau; luật nào có hai đoạn lặp nối nhau như openai-api-key phải có chặn trên — vài luật khác vẫn
 * dùng `{n,}`/`+` không chặn) cộng độ dài cửa sổ quét (maxScanChars) và test chuỗi đối kháng (redact-perf, redact-redos);
 * ngân sách chỉ kiểm giữa các luật và các cửa sổ.
 */
export function redactText(text: string, opts: RedactOptions = {}): { text: string; hits: RedactHit[]; budgetExceeded: boolean } {
  const rules = opts.rules ?? REDACT_RULES;
  const budgetMs = opts.budgetMs ?? DEFAULT_BUDGET_MS;
  const maxScan = Math.max(opts.maxScanChars ?? DEFAULT_MAX_SCAN_CHARS, WINDOW_OVERLAP * 2);
  const now = opts.now ?? (() => performance.now());
  const startedAt = now();
  const overBudget = (): boolean => now() - startedAt > budgetMs;

  if (text.length === 0) return { text, hits: [], budgetExceeded: false };

  // Khoảng nhãn đã có: không che lại.
  const labels: Span[] = [];
  for (const m of text.matchAll(REDACTED_LABEL_RE)) labels.push({ start: m.index, end: m.index + m[0].length, kind: "" });

  const accepted: Span[] = [];
  const accept = (candidates: Span[]): void => {
    candidates.sort((a, b) => a.start - b.start || b.end - a.end);
    for (const c of candidates) {
      if (c.end <= c.start) continue;
      if (overlaps(labels, c.start, c.end) || overlaps(accepted, c.start, c.end)) continue;
      accepted.push(c);
    }
  };

  // (1) giá trị literal
  const extra: Span[] = [];
  for (const v of extraVariants(opts.extraValues ?? [])) {
    let from = 0;
    for (;;) {
      const i = text.indexOf(v, from);
      if (i < 0) break;
      extra.push({ start: i, end: i + v.length, kind: EXTRA_KIND });
      from = i + v.length;
    }
  }
  extra.sort((a, b) => b.end - b.start - (a.end - a.start));
  accept(extra);

  // Cửa sổ quét chồng 512 ký tự.
  const windows: Array<[number, number]> = [];
  if (text.length <= maxScan) windows.push([0, text.length]);
  else {
    const step = maxScan - WINDOW_OVERLAP;
    for (let s = 0; s < text.length; s += step) {
      windows.push([s, Math.min(s + maxScan, text.length)]);
      if (s + maxScan >= text.length) break;
    }
  }

  let lower: string | undefined;
  const applies = (rule: RedactRule): boolean => {
    if (rule.keywords.length === 0) return true;
    lower ??= text.toLowerCase();
    const l = lower;
    return rule.keywords.some((k) => l.includes(k));
  };

  const scanRule = (rule: RedactRule, generic: boolean, out: Span[], checkBudget: boolean): boolean => {
    const re = indexedClone(rule.re);
    const g = rule.group ?? 0;
    for (const [ws, we] of windows) {
      if (checkBudget && overBudget()) return false;
      re.lastIndex = 0;
      const slice = windows.length === 1 ? text : text.slice(ws, we);
      for (const m of slice.matchAll(re)) {
        const idx = (m as RegExpMatchArray & { indices?: Array<[number, number] | undefined> }).indices?.[g];
        if (!idx) continue;
        const value = slice.slice(idx[0], idx[1]);
        if (generic && isLikelyHash(value)) continue;
        out.push({ start: ws + idx[0], end: ws + idx[1], kind: rule.kind });
      }
    }
    return true;
  };

  // (2) luật fast: luôn chạy, không kiểm ngân sách.
  for (const rule of rules) {
    if (rule.tier !== "fast" || !applies(rule)) continue;
    const found: Span[] = [];
    scanRule(rule, false, found, false);
    accept(found);
  }

  // (3) luật generic: kiểm ngân sách trước mỗi luật và mỗi cửa sổ.
  let budgetExceeded = false;
  for (const rule of rules) {
    if (rule.tier !== "generic") continue;
    if (overBudget()) {
      budgetExceeded = true;
      break;
    }
    if (!applies(rule)) continue;
    const found: Span[] = [];
    const complete = scanRule(rule, true, found, true);
    accept(found);
    if (!complete) {
      budgetExceeded = true;
      break;
    }
  }

  if (accepted.length === 0) return { text, hits: [], budgetExceeded };

  accepted.sort((a, b) => a.start - b.start);
  const parts: string[] = [];
  const hits: RedactHit[] = [];
  let pos = 0;
  for (const s of accepted) {
    parts.push(text.slice(pos, s.start), redactLabel(s.kind));
    hits.push({ kind: s.kind, start: s.start, length: s.end - s.start });
    pos = s.end;
  }
  parts.push(text.slice(pos));
  return { text: parts.join(""), hits, budgetExceeded };
}

/** Ký tự có thể nằm trong token: A-Z a-z 0-9 _ + / = . - */
function isTokenChar(c: number): boolean {
  return (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 43 || c === 47 || c === 61 || c === 46 || c === 45;
}

/**
 * Tách đuôi liền không khoảng trắng (có thể là nửa token) để giữ lại chờ đoạn sau.
 * Đuôi dài hơn maxHold thì chỉ giữ maxHold ký tự cuối. Luôn có `emit + hold === text`.
 * Quét lùi từ cuối, dừng sau tối đa maxHold ký tự (regex neo `$` từng tốn thời gian bậc hai trên chuỗi dài).
 */
export function splitSafeTail(text: string, maxHold = 256): { emit: string; hold: string } {
  let cut = text.length;
  while (cut > 0 && text.length - cut < maxHold && isTokenChar(text.charCodeAt(cut - 1))) cut--;
  return { emit: text.slice(0, cut), hold: text.slice(cut) };
}
