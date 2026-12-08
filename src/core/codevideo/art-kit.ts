// Shared drawing kit for the catalog illustrations (art.ts, art-genres-more.ts, art-styles-more.ts).
// Pure SVG-string helpers, no imports, no randomness; the UI imports these files directly.

export type Art = (c: Pal) => string;
export type Pal = (i: number) => string;

export const W = 160;
export const H = 100;

// ---------------------------------------------------------------- small helpers

export const n = (v: number): string => String(Math.round(v * 10) / 10);
export const palette = (colors: readonly string[]): Pal => {
  const list = colors.length > 0 ? colors : ["#222222", "#888888", "#cccccc"];
  return (i) => list[((i % list.length) + list.length) % list.length]!;
};
export const rect = (x: number, y: number, w: number, h: number, fill: string, extra = ""): string =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`;
export const circ = (x: number, y: number, r: number, fill: string, extra = ""): string => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`;
export const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, w = 1, extra = ""): string =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}" stroke-width="${w}"${extra ? ` ${extra}` : ""}/>`;
export const path = (d: string, fill: string, extra = ""): string => `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`;
export const stroke = (d: string, color: string, w = 1, extra = ""): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"${extra ? ` ${extra}` : ""}/>`;
export const poly = (pts: ReadonlyArray<readonly [number, number]>, fill: string, extra = ""): string =>
  `<polygon points="${pts.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`;
export const text = (x: number, y: number, s: string, fill: string, size = 12, extra = ""): string =>
  `<text x="${n(x)}" y="${n(y)}" fill="${fill}" font-size="${size}" font-family="Segoe UI,Arial,sans-serif" font-weight="700"${extra ? ` ${extra}` : ""}>${s}</text>`;
export const mono = (x: number, y: number, s: string, fill: string, size = 7, extra = ""): string =>
  `<text x="${n(x)}" y="${n(y)}" fill="${fill}" font-size="${size}" font-family="Consolas,'Courier New',monospace" font-weight="700" xml:space="preserve"${extra ? ` ${extra}` : ""}>${s}</text>`;
export const g = (inner: string, attrs: string): string => `<g ${attrs}>${inner}</g>`;
export const play = (x: number, y: number, s: number, fill: string): string => poly([[x, y], [x + s, y + s / 2], [x, y + s]], fill);
export const star = (x: number, y: number, r: number, fill: string): string =>
  poly([[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28], [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], fill);
export const lum = (hex: string): number => {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((ch) => ch + ch).join("") : h;
  const v = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255);
  return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;
};
/** Readable text colour on a background. */
export const ink = (bg: string, dark = "#111111", light = "#ffffff"): string => (lum(bg) > 0.5 ? dark : light);
export const svg = (body: string, defs = "", root = ""): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"${root ? ` ${root}` : ""}>${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;
export const lin = (id: string, stops: ReadonlyArray<readonly [number, string]>, vertical = true): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, col]) => `<stop offset="${o}" stop-color="${col}"/>`).join("")}</linearGradient>`;
export const glow = (id: string, std = 1.6): string => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${std}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
export const blur = (id: string, std: number): string => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${std}"/></filter>`;
export const shadow = (id: string, dx: number, dy: number, std: number, color: string, op = 0.5): string =>
  `<filter id="${id}" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="${dx}" dy="${dy}" stdDeviation="${std}" flood-color="${color}" flood-opacity="${op}"/></filter>`;

// ---------------------------------------------------------------- the sample subject: a lift tower by day

export interface Look {
  bg: string;
  wall: string;
  win: string;
  cab: string;
  line: string;
  sun: string;
  ground: string;
  rx?: number;
  /** Outline width; 0 = none. */
  sw?: number;
  /** false = outline only (no fills). */
  fill?: boolean;
  sunSquare?: boolean;
  /** Draw the background rectangle (false when the style paints its own). */
  paintBg?: boolean;
}

/** Tower with two columns of windows, a lift shaft with cabin and cable, a sun and the ground. */
export function tower(k: Look, dx = 0, dy = 0): string {
  const rx = k.rx ?? 2;
  const sw = k.sw ?? 0;
  const fillOn = k.fill !== false;
  const o = (f: string): string => (fillOn ? f : "none");
  const st = (col: string): string => (sw > 0 ? `stroke="${col}" stroke-width="${sw}"` : "");
  const parts: string[] = [];
  if (k.paintBg !== false) parts.push(rect(0, 0, W, H, k.bg));
  parts.push(k.sunSquare ? rect(120, 12, 16, 16, o(k.sun), st(k.sun)) : circ(128, 21, 9, o(k.sun), st(k.sun)));
  const body: string[] = [];
  body.push(rect(52, 20, 56, 70, o(k.wall), `rx="${rx}" ${st(k.line)}`));
  for (const x of [58, 94]) for (const y of [26, 40, 54, 68]) body.push(rect(x, y, 8, 8, o(k.win), `rx="${Math.min(rx, 2)}" ${st(k.line)}`));
  body.push(rect(74, 20, 12, 70, "none", `${st(k.line) || `stroke="${k.line}" stroke-width="1"`}`));
  body.push(line(80, 20, 80, 54, k.line, Math.max(sw, 1)));
  body.push(rect(75, 54, 10, 14, o(k.cab), `rx="${Math.min(rx, 2)}" ${st(k.line)}`));
  parts.push(dx || dy ? g(body.join(""), `transform="translate(${n(dx)} ${n(dy)})"`) : body.join(""));
  parts.push(rect(0, 90, W, 10, o(k.ground), st(k.line)));
  return parts.join("");
}

