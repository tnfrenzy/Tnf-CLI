// Line-based regex tokenizer. No state across lines, no external libraries.

export type SyntaxLang = "ts" | "js" | "json" | "css" | "py" | "md" | "sh" | "html";

export interface SyntaxToken {
  type: "kw" | "str" | "num" | "com" | "punct" | "plain";
  text: string;
}

/** Callers should skip highlighting for files with more lines than this. */
export const HIGHLIGHT_MAX_LINES = 3000;

const MAX_LINE_LENGTH = 1000;

const EXT_LANG: Record<string, SyntaxLang> = {
  ts: "ts",
  tsx: "ts",
  mts: "ts",
  cts: "ts",
  js: "js",
  jsx: "js",
  mjs: "js",
  cjs: "js",
  json: "json",
  css: "css",
  py: "py",
  md: "md",
  sh: "sh",
  html: "html",
};

export function langFromPath(path: string): SyntaxLang | null {
  const base = path.slice(Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\")) + 1);
  const dot = base.lastIndexOf(".");
  if (dot < 0) return null;
  const ext = base.slice(dot + 1).toLowerCase();
  return Object.prototype.hasOwnProperty.call(EXT_LANG, ext) ? (EXT_LANG[ext] ?? null) : null;
}

const JS_KEYWORDS = [
  "const", "let", "var", "function", "return", "if", "else", "for", "while", "do",
  "switch", "case", "break", "continue", "import", "export", "from", "default", "class",
  "extends", "new", "this", "typeof", "instanceof", "in", "of", "async", "await", "try",
  "catch", "finally", "throw", "true", "false", "null", "undefined", "void",
];
const TS_KEYWORDS = [...JS_KEYWORDS, "interface", "type", "enum", "implements", "readonly", "public", "private", "protected", "as"];

const KEYWORDS: Record<SyntaxLang, string[]> = {
  ts: TS_KEYWORDS,
  js: JS_KEYWORDS,
  json: ["true", "false", "null"],
  css: ["important"],
  py: [
    "def", "class", "import", "from", "as", "return", "if", "elif", "else", "for", "while",
    "in", "is", "not", "and", "or", "try", "except", "finally", "raise", "with", "lambda",
    "pass", "break", "continue", "yield", "None", "True", "False",
  ],
  md: [],
  sh: [
    "if", "then", "else", "elif", "fi", "for", "while", "do", "done", "case", "esac",
    "function", "in", "return", "export", "local",
  ],
  html: [],
};

const COMMENT: Record<SyntaxLang, string | null> = {
  ts: "//",
  js: "//",
  json: null,
  css: null,
  py: "#",
  md: null,
  sh: "#",
  html: null,
};

const NEVER = "(?!)";

function buildRegex(lang: SyntaxLang): RegExp {
  const c = COMMENT[lang];
  const com = c === null ? NEVER : c.replace(/[/#]/g, "\\$&") + ".*$";
  const str =
    "'[^'\\\\]*(?:\\\\.[^'\\\\]*)*(?:'|$)" +
    '|"[^"\\\\]*(?:\\\\.[^"\\\\]*)*(?:"|$)' +
    "|`[^`\\\\]*(?:\\\\.[^`\\\\]*)*(?:`|$)";
  const num = "\\b(?:0[xX][0-9a-fA-F_]+|\\d[\\d_]*(?:\\.\\d+)?)\\b";
  const words = KEYWORDS[lang];
  const kw = words.length === 0 ? NEVER : "\\b(?:" + words.join("|") + ")\\b";
  const punct = "[{}()\\[\\];,.:]";
  return new RegExp(
    "(" + com + ")|(" + str + ")|(" + num + ")|(" + kw + ")|(" + punct + ")",
    "g",
  );
}

const REGEXES: Partial<Record<SyntaxLang, RegExp>> = {};

function regexFor(lang: SyntaxLang): RegExp {
  let re = REGEXES[lang];
  if (!re) {
    re = buildRegex(lang);
    REGEXES[lang] = re;
  }
  return re;
}

export function tokenizeLine(text: string, lang: SyntaxLang | null): SyntaxToken[] {
  if (lang === null || text.length > MAX_LINE_LENGTH || text.length === 0) {
    return [{ type: "plain", text }];
  }
  const re = regexFor(lang);
  re.lastIndex = 0;
  const out: SyntaxToken[] = [];
  let pos = 0;
  const pushPlain = (s: string): void => {
    if (s.length === 0) return;
    const last = out[out.length - 1];
    if (last && last.type === "plain") last.text += s;
    else out.push({ type: "plain", text: s });
  };
  let m: RegExpExecArray | null = re.exec(text);
  while (m !== null) {
    if (m[0].length === 0) {
      re.lastIndex += 1;
    } else {
      pushPlain(text.slice(pos, m.index));
      const type: SyntaxToken["type"] = m[1] ? "com" : m[2] ? "str" : m[3] ? "num" : m[4] ? "kw" : "punct";
      out.push({ type, text: m[0] });
      pos = m.index + m[0].length;
    }
    m = re.exec(text);
  }
  pushPlain(text.slice(pos));
  return out.length === 0 ? [{ type: "plain", text }] : out;
}
