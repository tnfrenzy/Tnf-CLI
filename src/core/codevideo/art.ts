// Illustrations of the catalog items, drawn by code (SVG strings: no image files, no network, no randomness).
// Pure and deterministic, no imports: the UI imports it directly.
//
// Every genre id and every style id is mapped to its OWN drawing function below (GENRE_ART / STYLE_ART);
// nothing is picked by hashing the id. A genre is drawn as a scene or icon of its topic. A style is drawn as the
// same sample subject (a lift tower by day) rendered with that style's own look, so styles can be compared.
// The colours always come from the item's swatch. An id that is not in a table gets a plain "?" placeholder.

export type CatalogArtKind = "genre" | "style";
type Art = (c: Pal) => string;
type Pal = (i: number) => string;

const W = 160;
const H = 100;

// ---------------------------------------------------------------- small helpers

const n = (v: number): string => String(Math.round(v * 10) / 10);
const palette = (colors: readonly string[]): Pal => {
  const list = colors.length > 0 ? colors : ["#222222", "#888888", "#cccccc"];
  return (i) => list[((i % list.length) + list.length) % list.length]!;
};
const rect = (x: number, y: number, w: number, h: number, fill: string, extra = ""): string =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`;
const circ = (x: number, y: number, r: number, fill: string, extra = ""): string => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`;
const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, w = 1, extra = ""): string =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}" stroke-width="${w}"${extra ? ` ${extra}` : ""}/>`;
const path = (d: string, fill: string, extra = ""): string => `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`;
const stroke = (d: string, color: string, w = 1, extra = ""): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"${extra ? ` ${extra}` : ""}/>`;
const poly = (pts: ReadonlyArray<readonly [number, number]>, fill: string, extra = ""): string =>
  `<polygon points="${pts.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`;
const text = (x: number, y: number, s: string, fill: string, size = 12, extra = ""): string =>
  `<text x="${n(x)}" y="${n(y)}" fill="${fill}" font-size="${size}" font-family="Segoe UI,Arial,sans-serif" font-weight="700"${extra ? ` ${extra}` : ""}>${s}</text>`;
const mono = (x: number, y: number, s: string, fill: string, size = 7, extra = ""): string =>
  `<text x="${n(x)}" y="${n(y)}" fill="${fill}" font-size="${size}" font-family="Consolas,'Courier New',monospace" font-weight="700" xml:space="preserve"${extra ? ` ${extra}` : ""}>${s}</text>`;
const g = (inner: string, attrs: string): string => `<g ${attrs}>${inner}</g>`;
const play = (x: number, y: number, s: number, fill: string): string => poly([[x, y], [x + s, y + s / 2], [x, y + s]], fill);
const star = (x: number, y: number, r: number, fill: string): string =>
  poly([[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28], [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], fill);
const lum = (hex: string): number => {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((ch) => ch + ch).join("") : h;
  const v = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255);
  return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;
};
/** Readable text colour on a background. */
const ink = (bg: string, dark = "#111111", light = "#ffffff"): string => (lum(bg) > 0.5 ? dark : light);
const svg = (body: string, defs = "", root = ""): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"${root ? ` ${root}` : ""}>${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;
const lin = (id: string, stops: ReadonlyArray<readonly [number, string]>, vertical = true): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, col]) => `<stop offset="${o}" stop-color="${col}"/>`).join("")}</linearGradient>`;
const glow = (id: string, std = 1.6): string => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${std}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
const blur = (id: string, std: number): string => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${std}"/></filter>`;
const shadow = (id: string, dx: number, dy: number, std: number, color: string, op = 0.5): string =>
  `<filter id="${id}" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="${dx}" dy="${dy}" stdDeviation="${std}" flood-color="${color}" flood-opacity="${op}"/></filter>`;

// ---------------------------------------------------------------- the sample subject: a lift tower by day

interface Look {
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
function tower(k: Look, dx = 0, dy = 0): string {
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

// ---------------------------------------------------------------- styles: the same tower, rendered in each style

const STYLE_ART: Record<string, Art> = {
  "pixel-art": (c) => {
    const look: Look = { bg: c(0), wall: c(1), win: c(4), cab: c(3), line: c(2), sun: c(4), ground: c(2), rx: 0, sunSquare: true };
    const dots = [[12, 10], [30, 24], [40, 8], [140, 40], [148, 60], [20, 50]].map(([x, y]) => rect(x!, y!, 4, 4, c(4))).join("");
    const grid = `<pattern id="px" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M4 0H0V4" fill="none" stroke="#000" stroke-opacity="0.18" stroke-width="0.5"/></pattern>`;
    return svg(g(tower(look) + dots, 'shape-rendering="crispEdges"') + rect(0, 0, W, H, "url(#px)"), grid);
  },
  hud: (c) => {
    const look: Look = { bg: c(0), wall: "none", win: "none", cab: "none", line: c(1), sun: "none", ground: "none", sw: 1, fill: false, rx: 0, sunSquare: false };
    const brackets = [[6, 6, 1, 1], [154, 6, -1, 1], [6, 94, 1, -1], [154, 94, -1, -1]].map(([x, y, sx, sy]) => stroke(`M${x! + sx! * 12} ${y}H${x}V${y! + sy! * 12}`, c(1), 1.2)).join("");
    const bars = [0, 1, 2, 3].map((i) => rect(10, 30 + i * 9, 10 + ((i * 7) % 17), 3, c(2), 'opacity="0.9"')).join("");
    return svg(
      rect(0, 0, W, H, c(0)) +
        rect(0, 0, W, H, "url(#sc)") +
        g(tower(look) + circ(128, 21, 12, "none", `stroke="${c(2)}" stroke-width="0.8" stroke-dasharray="3 2"`) + brackets + bars, 'filter="url(#gl)"') +
        rect(0, 47, W, 2, c(2), 'opacity="0.35"') +
        mono(110, 94, "00:42", c(3), 7),
      glow("gl", 1.2) + `<pattern id="sc" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="${c(1)}" opacity="0.1"/></pattern>`,
    );
  },
  bauhaus: (c) => {
    const look: Look = { bg: c(4), wall: c(2), win: c(1), cab: c(0), line: c(3), sun: c(0), ground: c(3), rx: 0, sw: 0 };
    return svg(tower(look) + poly([[0, 90], [30, 50], [30, 90]], c(1)) + line(0, 8, 46, 62, c(3), 4) + rect(124, 58, 20, 20, c(0)) + circ(20, 22, 7, c(2)));
  },
  "flat-vector": (c) => {
    const look: Look = { bg: c(4), wall: c(0), win: c(1), cab: c(3), line: c(2), sun: c(1), ground: c(2), rx: 7 };
    const cloud = (x: number, y: number): string => rect(x, y, 26, 8, "#ffffff", 'rx="4"') + circ(x + 8, y, 6, "#ffffff") + circ(x + 17, y - 1, 8, "#ffffff");
    return svg(tower(look) + cloud(10, 22) + cloud(112, 48));
  },
  "aurora-glass": (c) => {
    const body =
      rect(0, 0, W, H, c(0)) +
      g(circ(30, 30, 32, c(1)) + circ(120, 28, 30, c(2)) + circ(84, 88, 34, c(3), 'opacity="0.8"'), 'filter="url(#bl)"') +
      rect(52, 20, 56, 70, "#ffffff", 'rx="8" fill-opacity="0.16" stroke="#ffffff" stroke-opacity="0.55"') +
      [58, 94].map((x) => [26, 40, 54, 68].map((y) => rect(x, y, 8, 8, "#ffffff", 'rx="3" fill-opacity="0.3"')).join("")).join("") +
      rect(75, 54, 10, 14, c(4), 'rx="3" fill-opacity="0.7"') +
      line(80, 20, 80, 54, "#ffffff", 1, 'stroke-opacity="0.6"');
    return svg(body, blur("bl", 12));
  },
  "swiss-minimal": (c) => {
    const look: Look = { bg: c(0), wall: "none", win: "none", cab: c(2), line: c(1), sun: c(2), ground: "none", sw: 1, fill: false, rx: 0, paintBg: true };
    const cols = [0, 1, 2, 3, 4, 5].map((i) => line(i * 26.7, 0, i * 26.7, H, c(3), 0.4, 'stroke-opacity="0.5"')).join("");
    return svg(cols + tower(look) + rect(75, 54, 10, 14, c(2)) + circ(128, 21, 9, c(2)) + rect(8, 8, 34, 5, c(1)) + rect(8, 17, 22, 2, c(1)) + rect(8, 22, 26, 2, c(3)) + line(0, 90, W, 90, c(1), 1));
  },
  "neon-synthwave": (c) => {
    const grid = [0, 1, 2, 3, 4].map((i) => line(0, 64 + i * i * 2.2 + 2, W, 64 + i * i * 2.2 + 2, c(2), 0.8, 'opacity="0.7"')).join("") + [-5, -3, -1, 1, 3, 5].map((i) => line(80 + i * 4, 64, 80 + i * 36, H, c(2), 0.8, 'opacity="0.7"')).join("");
    const sun = circ(80, 52, 22, "url(#sun)") + [0, 1, 2, 3].map((i) => rect(56, 54 + i * 4, 48, 1 + i * 0.7, c(0))).join("");
    const t = [58, 94].map((x) => [28, 42, 56].map((y) => rect(x, y, 8, 6, "none", `stroke="${c(2)}" stroke-width="0.8"`)).join("")).join("");
    return svg(
      rect(0, 0, W, 64, "url(#sky)") + rect(0, 64, W, 36, c(0)) + sun + grid +
        g(rect(52, 20, 56, 44, "none", `stroke="${c(1)}" stroke-width="1.6"`) + t + rect(74, 20, 12, 44, "none", `stroke="${c(1)}" stroke-width="1"`), 'filter="url(#gl)"') +
        line(0, 64, W, 64, c(1), 1.4, 'filter="url(#gl)"'),
      lin("sky", [[0, c(0)], [1, c(4)]]) + lin("sun", [[0, c(3)], [1, c(1)]]) + glow("gl", 1.8),
    );
  },
  "paper-cutout": (c) => {
    const sh = 'filter="url(#sh)"';
    return svg(
      rect(0, 0, W, H, c(0)) +
        g(path("M0 70 Q40 50 80 66 T160 60 V100 H0Z", c(2)), sh) +
        g(path("M0 82 Q50 66 100 80 T160 74 V100 H0Z", c(4)), sh) +
        g(circ(128, 22, 10, c(4)), sh) +
        g(rect(52, 22, 56, 66, c(1), 'rx="2" transform="rotate(-1.5 80 55)"'), sh) +
        g([58, 94].map((x) => [28, 42, 56, 70].map((y) => rect(x, y, 8, 8, c(4), 'transform="rotate(-1.5 80 55)"')).join("")).join(""), sh) +
        g(rect(75, 56, 10, 14, c(3), 'transform="rotate(-1.5 80 55)"'), sh),
      shadow("sh", 1.5, 2.5, 1.4, "#3d405b", 0.45),
    );
  },
  "glitch-vhs": (c) => {
    const base: Look = { bg: c(0), wall: c(3), win: c(0), cab: c(3), line: c(3), sun: c(3), ground: c(3), rx: 0 };
    const red: Look = { ...base, wall: c(1), win: "none", cab: c(1), line: c(1), sun: c(1), ground: c(1), paintBg: false };
    const cyan: Look = { ...base, wall: c(2), win: "none", cab: c(2), line: c(2), sun: c(2), ground: c(2), paintBg: false };
    return svg(
      tower(base) +
        g(tower(red, -3, 0), 'opacity="0.75" style="mix-blend-mode:screen"') +
        g(tower(cyan, 3, 0), 'opacity="0.75" style="mix-blend-mode:screen"') +
        rect(40, 44, 90, 7, c(3), 'opacity="0.55" transform="translate(6 0)"') +
        rect(30, 70, 70, 3, c(1), 'opacity="0.7" transform="translate(-8 0)"') +
        rect(0, 0, W, H, "url(#ln)"),
      `<pattern id="ln" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.4" fill="#000" opacity="0.35"/></pattern>`,
    );
  },
  duotone: (c) => {
    const look: Look = { bg: c(0), wall: c(1), win: c(0), cab: c(3), line: c(2), sun: c(1), ground: c(1), rx: 2 };
    return svg(tower(look) + circ(128, 21, 14, "none", `stroke="${c(1)}" stroke-width="1.5"`) + rect(0, 90, W, 10, c(1)));
  },
  "halftone-pop": (c) => {
    const look: Look = { bg: c(0), wall: c(2), win: c(3), cab: c(1), line: c(4), sun: c(1), ground: c(4), rx: 0, sw: 2.2 };
    const dots = `<pattern id="ht" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.7" fill="${c(1)}"/></pattern>`;
    return svg(rect(0, 0, W, H, c(0)) + rect(0, 0, 54, 90, "url(#ht)") + rect(110, 0, 50, 90, "url(#ht)") + tower({ ...look, paintBg: false }, 3, 3), dots);
  },
  isometric: (c) => {
    const floor = poly([[80, 94], [128, 70], [80, 46], [32, 70]], c(1), 'opacity="0.25"');
    const faces = (x: number, y: number, w: number, h: number): string =>
      poly([[x, y], [x + w, y - w / 2], [x + 2 * w, y], [x + w, y + w / 2]], c(4)) +
      poly([[x, y], [x + w, y + w / 2], [x + w, y + w / 2 + h], [x, y + h]], c(1)) +
      poly([[x + 2 * w, y], [x + w, y + w / 2], [x + w, y + w / 2 + h], [x + 2 * w, y + h]], c(2));
    const win = [0, 1, 2].map((i) => poly([[84, 56 + i * 9], [102, 47 + i * 9], [102, 51 + i * 9], [84, 60 + i * 9]], c(3), 'opacity="0.9"')).join("");
    return svg(rect(0, 0, W, H, c(0)) + floor + faces(60, 66, 20, 14) + faces(60, 44, 20, 22) + faces(60, 20, 20, 24) + win);
  },
  blueprint: (c) => {
    const look: Look = { bg: c(0), wall: "none", win: "none", cab: "none", line: c(1), sun: "none", ground: "none", sw: 0.9, fill: false, rx: 0 };
    const grid = `<pattern id="gr" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#fff" stroke-opacity="0.16" stroke-width="0.5"/></pattern>`;
    const dim = line(44, 20, 44, 90, c(3), 0.8) + line(41, 20, 47, 20, c(3), 0.8) + line(41, 90, 47, 90, c(3), 0.8) + line(52, 96, 108, 96, c(3), 0.8) + line(52, 93, 52, 99, c(3), 0.8) + line(108, 93, 108, 99, c(3), 0.8) + mono(14, 58, "H", c(3), 7) + mono(76, 99, "W", c(3), 6);
    return svg(rect(0, 0, W, H, c(0)) + rect(0, 0, W, H, "url(#gr)") + tower(look) + dim + line(80, 8, 80, 94, c(2), 0.6, 'stroke-dasharray="6 2 1 2"') + rect(116, 74, 38, 20, "none", `stroke="${c(1)}" stroke-width="0.8"`) + line(116, 82, 154, 82, c(1), 0.6) + rect(120, 86, 20, 2, c(1)), grid);
  },
  neumorphism: (c) => {
    const raised = 'filter="url(#nu)"';
    return svg(
      rect(0, 0, W, H, c(0)) +
        g(circ(128, 24, 11, c(0)), raised) +
        g(rect(52, 20, 56, 70, c(0), 'rx="12"'), raised) +
        [58, 94].map((x) => [28, 42, 56, 70].map((y) => rect(x, y, 8, 8, c(0), `rx="3" stroke="${c(1)}" stroke-width="0.8" stroke-opacity="0.7"`)).join("")).join("") +
        g(rect(74, 52, 12, 18, c(0), 'rx="4"'), raised) +
        circ(80, 61, 2.4, c(4)),
      `<filter id="nu" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="3.5" dy="3.5" stdDeviation="2.4" flood-color="${c(1)}"/><feDropShadow dx="-3.5" dy="-3.5" stdDeviation="2.4" flood-color="${c(2)}"/></filter>`,
    );
  },
  brutalist: (c) => {
    const look: Look = { bg: c(0), wall: c(2), win: c(1), cab: c(3), line: c(1), sun: c(4), ground: c(1), rx: 0, sw: 3, sunSquare: true };
    return svg(rect(0, 0, W, H, c(0)) + rect(56, 24, 56, 70, c(1)) + tower({ ...look, paintBg: false }) + rect(8, 54, 30, 14, c(3), `stroke="${c(1)}" stroke-width="3"`) + mono(10, 20, "TOWER_01", c(1), 7));
  },
  "retro-70s": (c) => {
    const arcs = [c(1), c(2), c(4), c(3)].map((col, i) => circ(80, 96, 62 - i * 9, "none", `stroke="${col}" stroke-width="6"`)).join("");
    const look: Look = { bg: c(0), wall: c(3), win: c(0), cab: c(1), line: c(3), sun: c(2), ground: c(3), rx: 9, paintBg: false };
    return svg(rect(0, 0, W, H, c(0)) + arcs + tower(look));
  },
  "y2k-chrome": (c) => {
    const bubble = (x: number, y: number, r: number, col: string): string => circ(x, y, r, col, 'fill-opacity="0.55" stroke="#fff" stroke-width="0.8"') + circ(x - r * 0.35, y - r * 0.35, r * 0.28, "#ffffff", 'fill-opacity="0.9"');
    return svg(
      rect(0, 0, W, H, "url(#bg)") +
        rect(52, 20, 56, 70, "url(#ch)", `rx="14" stroke="${c(3)}" stroke-width="1"`) +
        rect(58, 26, 6, 58, "#ffffff", 'rx="3" fill-opacity="0.55"') +
        rect(72, 22, 16, 8, c(2), 'rx="4" fill-opacity="0.8"') +
        bubble(24, 30, 9, c(1)) + bubble(134, 58, 11, c(2)) + bubble(30, 74, 6, c(2)) +
        star(130, 24, 8, "#ffffff") + star(24, 52, 5, "#ffffff"),
      lin("bg", [[0, c(4)], [1, c(0)]]) + lin("ch", [[0, c(4)], [0.3, c(1)], [0.5, c(0)], [0.7, c(1)], [1, c(3)]], false),
    );
  },
  memphis: (c) => {
    const look: Look = { bg: c(0), wall: c(2), win: c(3), cab: c(1), line: c(4), sun: c(1), ground: c(4), rx: 3, sw: 1.2 };
    const zig = stroke("M8 80 l6 -8 l6 8 l6 -8 l6 8 l6 -8 l6 8", c(1), 2.4);
    const sq = stroke("M118 56 q6 -10 12 0 t12 0 t12 0", c(4), 2);
    return svg(tower(look) + zig + sq + circ(20, 28, 5, c(4)) + [0, 1, 2, 3].map((i) => circ(120 + i * 8, 80 + (i % 2) * 6, 1.8, c(3))).join("") + poly([[20, 62], [32, 62], [26, 50]], "none", `stroke="${c(3)}" stroke-width="2"`));
  },
  vaporwave: (c) => {
    const grid = [0, 1, 2, 3].map((i) => line(0, 66 + i * i * 2.4 + 2, W, 66 + i * i * 2.4 + 2, c(2), 0.8)).join("") + [-6, -4, -2, 0, 2, 4, 6].map((i) => line(80 + i * 3.4, 66, 80 + i * 30, H, c(2), 0.8)).join("");
    const sun = circ(80, 46, 24, "url(#sn)") + [0, 1, 2, 3, 4].map((i) => rect(52, 50 + i * 4.5, 56, 0.8 + i * 0.5, c(0))).join("");
    return svg(
      rect(0, 0, W, 66, "url(#sk)") + sun + rect(0, 66, W, 34, c(0)) + grid +
        rect(66, 30, 28, 36, c(0), `stroke="${c(2)}" stroke-width="0.8"`) + [0, 1, 2].map((i) => rect(70, 35 + i * 9, 20, 4, c(2), 'opacity="0.85"')).join(""),
      lin("sk", [[0, c(0)], [0.55, c(3)], [1, c(1)]]) + lin("sn", [[0, c(4)], [1, c(1)]]),
    );
  },
  cyberpunk: (c) => {
    const b = (x: number, y: number, w: number, win: string): string =>
      rect(x, y, w, 90 - y, "#05070f") + [0, 1, 2, 3, 4, 5].map((i) => [0, 1].map((j) => ((i * 3 + j * 5 + x) % 4 === 0 ? "" : rect(x + 3 + j * (w / 2 - 1), y + 5 + i * 9, 4, 3, win))).join("")).join("");
    const rain = [8, 28, 46, 70, 96, 118, 140, 152].map((x, i) => line(x, 4 + (i % 3) * 10, x - 6, 22 + (i % 3) * 10, c(3), 0.8, 'opacity="0.55"')).join("");
    return svg(
      rect(0, 0, W, H, c(0)) +
        g(b(8, 40, 28, c(1)) + b(40, 22, 34, c(2)) + b(78, 12, 30, c(3)) + b(112, 34, 24, c(1)) + b(138, 48, 18, c(2)), 'filter="url(#gl)"') +
        g(rect(44, 28, 26, 7, c(2)) + rect(116, 40, 16, 5, c(1)), 'filter="url(#gl)"') +
        rain + rect(0, 90, W, 10, "#05070f") + line(0, 90, W, 90, c(3), 1, 'filter="url(#gl)"'),
      glow("gl", 1.4),
    );
  },
  "noir-mono": (c) => {
    const look: Look = { bg: c(0), wall: "#8a8a8a", win: "#f2f2f2", cab: "#d0d0d0", line: "#ffffff", sun: "#f2f2f2", ground: "#5a5a5a", rx: 0, sw: 0.6 };
    return svg(
      rect(0, 0, W, H, c(0)) +
        poly([[0, 0], [60, 0], [112, 90], [40, 90]], "#ffffff", 'opacity="0.16"') +
        poly([[108, 90], [160, 90], [160, 100], [96, 100]], "#000000", 'opacity="0.6"') +
        tower({ ...look, paintBg: false }) +
        poly([[52, 90], [108, 90], [150, 100], [92, 100]], "#000000", 'opacity="0.55"') +
        rect(0, 0, W, H, "url(#vg)") + rect(0, 0, W, H, "#000", 'filter="url(#gr)" opacity="0.3"'),
      `<radialGradient id="vg" cx="0.5" cy="0.5" r="0.75"><stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient><filter id="gr"><feTurbulence type="fractalNoise" baseFrequency="1.8" seed="3"/><feColorMatrix type="saturate" values="0"/></filter>`,
    );
  },
  watercolor: (c) => {
    const wash = (d: string, col: string, o: number): string => path(d, col, `opacity="${o}"`);
    return svg(
      rect(0, 0, W, H, c(0)) +
        g(
          wash("M44 18 Q80 8 116 18 L112 92 L48 92Z", c(1), 0.75) +
            wash("M0 80 Q40 66 90 82 T160 76 V100 H0Z", c(3), 0.7) +
            circ(128, 22, 11, c(2), 'opacity="0.7"') +
            [58, 94].map((x) => [28, 44, 60].map((y) => rect(x, y, 8, 9, c(0), 'opacity="0.8"')).join("")).join("") +
            rect(75, 56, 10, 14, c(2), 'opacity="0.8"'),
          'filter="url(#wc)"',
        ) +
        stroke("M50 20 Q80 11 110 20 M50 22 L47 92 M110 22 L113 91", c(4), 0.7, 'opacity="0.55"'),
      `<filter id="wc" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="7" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="6"/><feGaussianBlur stdDeviation="0.9"/></filter>`,
    );
  },
  risograph: (c) => {
    const a: Look = { bg: c(0), wall: c(1), win: "none", cab: c(1), line: c(1), sun: c(3), ground: c(1), rx: 0, paintBg: false };
    const b: Look = { bg: c(0), wall: "none", win: c(2), cab: c(2), line: c(2), sun: "none", ground: "none", rx: 0, paintBg: false, sw: 1.6 };
    return svg(
      rect(0, 0, W, H, c(0)) + g(tower(a, -2, -1), 'style="mix-blend-mode:multiply"') + g(tower(b, 2, 1.5), 'style="mix-blend-mode:multiply"') + rect(0, 0, W, H, "url(#gn)"),
      `<pattern id="gn" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="0.7" fill="${c(4)}" opacity="0.2"/></pattern>`,
    );
  },
  "low-poly": (c) => {
    const cell = 20;
    let sky = "";
    for (let gx = 0; gx < 8; gx++)
      for (let gy = 0; gy < 5; gy++) {
        const x = gx * cell;
        const y = gy * cell;
        sky += poly([[x, y], [x + cell, y], [x, y + cell]], c(gx + gy), "");
        sky += poly([[x + cell, y], [x + cell, y + cell], [x, y + cell]], c(gx + gy + 1), "");
      }
    return svg(
      g(sky, 'opacity="0.55"') +
        rect(0, 0, W, H, c(0), 'opacity="0.6"') +
        poly([[52, 90], [52, 34], [80, 18], [80, 90]], c(1), 'stroke="#ffffff" stroke-opacity="0.7" stroke-width="0.8"') + poly([[80, 18], [108, 34], [108, 90], [80, 90]], c(2), 'stroke="#ffffff" stroke-opacity="0.7" stroke-width="0.8"') +
        poly([[52, 34], [80, 18], [68, 40]], c(4), 'opacity="0.8"') + poly([[80, 18], [108, 34], [92, 40]], c(3), 'opacity="0.8"') +
        poly([[60, 50], [72, 56], [60, 62]], c(4)) + poly([[100, 50], [88, 56], [100, 62]], c(4)) + poly([[60, 70], [72, 76], [60, 82]], c(4)) + poly([[100, 70], [88, 76], [100, 82]], c(4)) +
        poly([[0, 90], [160, 90], [160, 100], [0, 100]], c(0)),
    );
  },
  claymorphism: (c) => {
    const puff = (inner: string): string => g(inner, 'filter="url(#cl)"');
    return svg(
      rect(0, 0, W, H, c(0)) +
        puff(circ(128, 24, 12, c(3)) + rect(10, 28, 34, 14, "#ffffff", 'rx="7"') + circ(22, 28, 8, "#ffffff")) +
        puff(rect(52, 20, 56, 70, c(1), 'rx="16"')) +
        puff([58, 94].map((x) => [28, 44, 60].map((y) => rect(x, y, 9, 10, c(2), 'rx="4"')).join("")).join("")) +
        puff(rect(74, 54, 12, 18, c(3), 'rx="5"')) +
        rect(58, 24, 7, 30, "#ffffff", 'rx="3.5" opacity="0.5"'),
      `<filter id="cl" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="4" stdDeviation="2.4" flood-color="${c(4)}" flood-opacity="0.3"/><feDropShadow dx="-1.5" dy="-1.5" stdDeviation="1" flood-color="#ffffff" flood-opacity="0.8"/></filter>`,
    );
  },
  "art-deco": (c) => {
    const rays = [-6, -4, -2, 0, 2, 4, 6].map((i) => line(80, 22, 80 + i * 14, 0, c(1), 0.8, 'opacity="0.8"')).join("");
    const steps =
      rect(62, 28, 36, 62, c(0), `stroke="${c(1)}" stroke-width="1.2"`) + rect(54, 48, 52, 42, c(0), `stroke="${c(1)}" stroke-width="1.2"`) + rect(46, 68, 68, 22, c(0), `stroke="${c(1)}" stroke-width="1.2"`) +
      rect(72, 14, 16, 14, c(0), `stroke="${c(1)}" stroke-width="1.2"`) + line(80, 4, 80, 14, c(1), 1.2);
    const inner = [0, 1, 2, 3, 4].map((i) => line(66 + i * 7, 32, 66 + i * 7, 90, c(1), 0.6, 'opacity="0.8"')).join("");
    return svg(rect(0, 0, W, H, c(0)) + rays + steps + inner + rect(76, 60, 8, 16, c(2)) + rect(30, 90, 100, 4, c(1)) + stroke("M8 96 Q40 86 56 96 M152 96 Q120 86 104 96", c(2), 1.4));
  },
  "comic-book": (c) => {
    const look: Look = { bg: c(0), wall: c(2), win: c(3), cab: c(1), line: c(4), sun: c(1), ground: c(1), rx: 0, sw: 2.6, paintBg: false };
    const burst = poly([[122, 8], [128, 18], [140, 14], [137, 26], [150, 30], [138, 38], [146, 50], [132, 48], [126, 60], [120, 48], [106, 54], [112, 40], [100, 32], [114, 28], [110, 14], [120, 20]], c(1), `stroke="${c(4)}" stroke-width="2"`);
    return svg(
      rect(0, 0, W, H, c(0)) + rect(0, 0, W, H, "url(#hd)") + tower(look) + burst + text(116, 40, "POW", c(3), 9, `stroke="${c(4)}" stroke-width="0.8"`) +
        rect(6, 6, 42, 18, c(3), `rx="7" stroke="${c(4)}" stroke-width="2"`) + poly([[16, 24], [14, 32], [24, 24]], c(3), `stroke="${c(4)}" stroke-width="2"`) + text(22, 20, "!", c(4), 14),
      `<pattern id="hd" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.3" fill="${c(1)}" opacity="0.35"/></pattern>`,
    );
  },
  "terminal-code": (c) => {
    const code = [[0, 28, c(1)], [8, 40, c(3)], [8, 22, c(2)], [16, 34, c(1)], [16, 18, c(3)], [8, 30, c(1)], [0, 12, c(2)], [0, 36, c(3)]]
      .map(([ind, w, col], i) => rect(8 + (ind as number), 22 + i * 7.5, w as number, 3, col as string, 'opacity="0.9"')).join("");
    const rows = ["  .--.  ", " |[][]| ", " |[][]| ", " |[==]| ", " |[][]| ", " '----' "];
    return svg(
      rect(0, 0, W, H, c(0)) + rect(0, 0, W, 10, "#161616") + circ(6, 5, 1.6, c(2)) + circ(12, 5, 1.6, c(3)) + circ(18, 5, 1.6, c(1)) + mono(26, 7.6, "lift.sh", c(3), 6) +
        code + rows.map((r, i) => mono(98, 30 + i * 8, r, c(1), 7.5)).join("") +
        mono(8, 90, "&gt; run_", c(1), 8) + rect(46, 83, 5, 8, c(1)),
    );
  },
  "newspaper-print": (c) => {
    const cols = [0, 1, 2].map((i) => [0, 1, 2, 3, 4, 5, 6].map((j) => rect(8 + i * 22, 44 + j * 6, 18, 1.6, c(3), 'opacity="0.8"')).join("")).join("");
    return svg(
      rect(0, 0, W, H, c(0)) + rect(8, 8, 144, 8, c(1)) + line(8, 20, 152, 20, c(1), 1) + line(8, 22.5, 152, 22.5, c(1), 0.4) +
        rect(8, 28, 60, 10, c(2)) + cols +
        rect(80, 30, 72, 62, "#e4dcc6", `stroke="${c(1)}" stroke-width="1"`) +
        [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((j) => circ(86 + j * 6.4, 36 + i * 6.8, 0.5 + (j > 1 && j < 8 && i > 1 ? 1.1 : 0.3), c(1))).join("")).join("") +
        rect(8, 28, 60, 10, c(2)),
    );
  },
  "minimal-dark": (c) => {
    const look: Look = { bg: c(1), wall: "none", win: "none", cab: c(4), line: c(3), sun: "none", ground: "none", sw: 0.8, fill: false, rx: 3, paintBg: false };
    return svg(rect(0, 0, W, H, c(0)) + rect(18, 10, 124, 80, c(1), `rx="8" stroke="${c(2)}" stroke-width="1"`) + g(tower(look), 'transform="translate(0 0)"').replace(/<rect x="0" y="0"[^>]*\/>/, "") + rect(75, 54, 10, 14, c(4), 'rx="2"') + rect(28, 20, 22, 2.4, c(4)) + rect(28, 26, 14, 1.6, c(2)));
  },
};

// ---------------------------------------------------------------- genres: a scene or icon of each topic

const GENRE_ART: Record<string, Art> = {
  "animation-2d": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(0, 82, W, 18, c(4)) + stroke("M26 82 Q50 18 80 54", c(2), 1.4, 'stroke-dasharray="3 3"') +
        g(rect(70, 52, 20, 24, c(2), 'rx="6"') + circ(80, 42, 11, c(1)) + circ(76, 40, 1.8, c(4)) + circ(84, 40, 1.8, c(4)) + stroke("M75 46 Q80 50 85 46", c(4), 1.2) + line(72, 76, 68, 86, c(4), 3) + line(88, 76, 94, 86, c(4), 3) + line(70, 58, 60, 48, c(1), 3) + line(90, 58, 100, 50, c(1), 3), 'transform="rotate(-8 80 60)"') +
        star(120, 28, 7, c(1)) + star(36, 30, 5, c(3)) + circ(130, 60, 4, c(3)) + rect(0, 82, W, 2, c(4), 'opacity="0.6"'),
    ),
  "scene-3d": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + stroke("M16 74 Q80 104 144 74", c(2), 1, 'stroke-dasharray="3 3"') +
        poly([[80, 22], [112, 38], [80, 54], [48, 38]], c(4)) + poly([[48, 38], [80, 54], [80, 88], [48, 72]], c(1)) + poly([[112, 38], [80, 54], [80, 88], [112, 72]], c(2)) +
        line(80, 54, 80, 88, c(0), 0.8) + circ(122, 22, 6, c(3), 'opacity="0.9"') +
        rect(132, 72, 16, 10, c(4), 'rx="2"') + poly([[148, 74], [156, 70], [156, 84], [148, 80]], c(4)),
    ),
  explainer: (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(12, 36, 36, 26, c(1), 'rx="4"') + rect(112, 36, 36, 26, c(2), 'rx="4"') + circ(80, 20, 9, c(3)) + rect(77, 28, 6, 6, c(3)) + rect(78, 34, 4, 2, c(4)) +
        line(48, 49, 110, 49, c(4), 2) + poly([[110, 44], [118, 49], [110, 54]], c(4)) + line(80, 38, 80, 44, c(3), 2) +
        rect(18, 42, 24, 3, c(0)) + rect(18, 49, 16, 3, c(0)) + rect(118, 42, 24, 3, c(0)) + rect(118, 49, 16, 3, c(0)) + rect(30, 76, 100, 4, c(4), 'rx="2"') + rect(30, 76, 56, 4, c(2), 'rx="2"'),
    ),
  "post-fx": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + g(circ(80, 50, 28, c(1)), 'filter="url(#bl)"') +
        rect(42, 26, 76, 48, c(0), `stroke="${c(3)}" stroke-width="1.2"`) +
        g(circ(72, 52, 16, c(1), 'opacity="0.85"') + circ(88, 52, 16, c(2), 'opacity="0.85"'), 'style="mix-blend-mode:screen"') +
        star(118, 28, 9, c(3)) + star(40, 76, 6, c(3)) + [0, 1, 2].map((i) => rect(130, 40 + i * 8, 20 - i * 5, 2, c(1))).join("") + rect(10, 86, 140, 3, c(3), 'opacity="0.4"') + circ(120, 86, 3, c(1)),
      blur("bl", 9),
    ),
  tvc: (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(28, 20, 96, 60, c(2), `rx="6" stroke="${c(3)}" stroke-width="3"`) + rect(36, 28, 80, 44, c(1), 'rx="3"') +
        poly([[120, 10], [126, 22], [140, 16], [134, 30], [150, 34], [134, 40], [142, 54], [126, 48], [120, 62], [114, 46], [98, 50], [108, 36], [96, 26], [112, 28]], c(3), `stroke="${c(2)}" stroke-width="1.5"`) +
        text(104, 42, "NEW", c(2), 11, 'transform="rotate(-8 112 38)"') + play(70, 40, 14, c(0)) + line(54, 80, 44, 92, c(3), 2.4) + line(98, 80, 108, 92, c(3), 2.4) + text(12, 40, "%", c(3), 14),
    ),
  "product-demo": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(60, 22, 40, 56, c(2), 'rx="4"') + rect(66, 28, 28, 44, c(0), 'rx="2"') + rect(76, 46, 8, 26, c(3), 'rx="1"') + line(80, 28, 80, 46, c(2), 1) +
        line(100, 36, 126, 28, c(1), 1.4) + circ(100, 36, 2.6, c(3)) + rect(126, 22, 26, 12, c(1), 'rx="3"') + rect(130, 27, 18, 2, c(0)) +
        line(60, 62, 34, 70, c(1), 1.4) + circ(60, 62, 2.6, c(3)) + rect(8, 66, 26, 12, c(1), 'rx="3"') + rect(12, 71, 18, 2, c(0)) + rect(50, 84, 60, 4, c(2), 'opacity="0.5" rx="2"'),
    ),
  "kinetic-typography": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + text(10, 56, "TY", c(1), 42, 'transform="rotate(-6 40 40)"') + text(78, 66, "PE", c(2), 40, 'transform="rotate(5 100 50)"') +
        text(116, 24, "go!", c(3), 16, 'transform="rotate(-12 120 20)"') + line(8, 78, 60, 78, c(3), 2.4) + line(8, 84, 40, 84, c(3), 1.2) + line(100, 82, 150, 82, c(2), 2.4) + circ(150, 18, 4, c(2)),
    ),
  "data-viz": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + line(18, 14, 18, 84, c(4), 1, 'opacity="0.7"') + line(18, 84, 150, 84, c(4), 1, 'opacity="0.7"') +
        [[26, 40], [48, 28], [70, 52], [92, 20]].map(([x, h], i) => rect(x!, 84 - h!, 14, h!, c(1 + (i % 2) * 0), 'rx="1.5"')).join("") +
        stroke("M24 70 L50 52 L78 60 L102 34 L130 40 L148 18", c(3), 2) + [[24, 70], [50, 52], [78, 60], [102, 34], [130, 40], [148, 18]].map(([x, y]) => circ(x!, y!, 2.6, c(3))).join("") +
        circ(132, 62, 14, "none", `stroke="${c(2)}" stroke-width="7"`) + circ(132, 62, 14, "none", `stroke="${c(1)}" stroke-width="7" stroke-dasharray="26 62" transform="rotate(-90 132 62)"`),
    ),
  infographic: (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + circ(34, 36, 22, c(1)) + text(18, 44, "75%", c(0), 17) + rect(66, 18, 40, 16, c(2), 'rx="3"') + rect(66, 40, 40, 16, c(3), 'rx="3"') + rect(112, 18, 36, 38, c(1), 'rx="3"') +
        circ(130, 30, 6, c(0)) + rect(120, 42, 20, 3, c(0)) + circ(80, 74, 7, c(2)) + circ(110, 74, 7, c(3)) + circ(140, 74, 7, c(1)) + line(87, 74, 103, 74, c(3), 1.2) + line(117, 74, 133, 74, c(3), 1.2) +
        rect(72, 24, 22, 3, c(0)) + rect(72, 46, 28, 3, c(0)) + rect(14, 70, 40, 4, c(3), 'rx="2"') + rect(14, 78, 28, 4, c(2), 'rx="2"'),
    ),
  "tutorial-howto": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + [0, 1, 2].map((i) => circ(26, 24 + i * 26, 9, c(i === 2 ? 2 : 1)) + text(22.5, 28 + i * 26, String(i + 1), "#ffffff", 11) + rect(42, 20 + i * 26, 70 - i * 10, 4, c(3), 'rx="2" opacity="0.9"') + rect(42, 28 + i * 26, 46 - i * 6, 3, c(3), 'rx="1.5" opacity="0.45"')).join("") +
        line(26, 33, 26, 41, c(1), 1.4) + line(26, 59, 26, 67, c(1), 1.4) + rect(112, 18, 36, 58, c(3), 'rx="4" opacity="0.14"') + stroke("M120 50 L128 58 L142 36", c(2), 3.2),
    ),
  "lyric-video": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + circ(30, 28, 7, c(1)) + line(37, 28, 37, 8, c(1), 2) + stroke("M37 8 q8 2 8 9", c(1), 2) + circ(130, 70, 5, c(2)) + line(135, 70, 135, 52, c(2), 2) +
        rect(50, 24, 60, 5, c(3), 'rx="2.5" opacity="0.35"') + rect(36, 38, 88, 7, c(3), 'rx="3.5" opacity="0.5"') + rect(40, 54, 80, 9, c(1), 'rx="4.5"') + text(54, 61.5, "la la la", c(0), 8) +
        rect(48, 72, 64, 5, c(3), 'rx="2.5" opacity="0.3"') + stroke("M0 92 q20 -10 40 0 t40 0 t40 0 t40 0", c(2), 1.4, 'opacity="0.7"'),
    ),
  "logo-reveal": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + g(poly([[80, 22], [102, 35], [102, 61], [80, 74], [58, 61], [58, 35]], c(2)), 'filter="url(#gl)"') + poly([[80, 30], [95, 39], [95, 57], [80, 66], [65, 57], [65, 39]], c(0)) +
        poly([[74, 62], [74, 38], [92, 50]], c(1)) + poly([[40, 0], [58, 0], [88, 100], [70, 100]], "#ffffff", 'opacity="0.12"') + star(116, 28, 9, c(3)) + star(46, 70, 5, c(3)) + rect(50, 84, 60, 3, c(3), 'rx="1.5" opacity="0.8"'),
      glow("gl", 2.4),
    ),
  "social-short": (c) =>
    svg(
      rect(0, 0, W, H, c(2)) + rect(52, 6, 56, 88, c(0), `rx="9" stroke="${c(3)}" stroke-width="2"`) + rect(58, 16, 44, 62, c(1), 'rx="4"') + play(72, 38, 16, c(3)) +
        rect(70, 11, 20, 2.6, c(3), 'rx="1.3"') + path("M122 38 q-8 -8 -12 0 q0 8 12 14 q12 -6 12 -14 q-4 -8 -12 0Z", c(1)) + circ(122, 66, 7, c(3)) + rect(60, 84, 30, 3, c(3), 'rx="1.5" opacity="0.8"') + rect(136, 24, 10, 10, c(3), 'rx="2" opacity="0.8"'),
    ),
  testimonial: (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + text(14, 52, "&#8220;", c(1), 56) + rect(46, 22, 94, 5, c(2), 'rx="2.5"') + rect(46, 33, 82, 5, c(2), 'rx="2.5" opacity="0.7"') + rect(46, 44, 60, 5, c(2), 'rx="2.5" opacity="0.5"') +
        circ(54, 76, 10, c(1)) + circ(54, 73, 4, c(0)) + path("M46 84 q8 -10 16 0Z", c(0)) + rect(70, 69, 36, 4, c(2), 'rx="2"') + rect(70, 77, 24, 3, c(2), 'rx="1.5" opacity="0.6"') +
        [0, 1, 2, 3, 4].map((i) => star(112 + i * 9, 74, 4, c(3))).join(""),
    ),
  "event-promo": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(30, 18, 52, 56, c(3), 'rx="5"') + rect(30, 18, 52, 14, c(1), 'rx="5"') + rect(30, 26, 52, 6, c(1)) + circ(42, 18, 2.4, c(3)) + circ(70, 18, 2.4, c(3)) + text(41, 60, "24", c(0), 22) +
        path("M120 24 a12 12 0 1 1 0.1 0 Z M120 36 L112 54 L128 54Z", c(2)) + circ(120, 24, 4, c(0)) + [[96, 70, c(1)], [106, 78, c(2)], [140, 66, c(3)], [132, 82, c(1)], [150, 50, c(2)], [96, 86, c(3)]].map(([x, y, col]) => rect(x as number, y as number, 4, 4, col as string, `transform="rotate(30 ${x} ${y})"`)).join("") + rect(30, 82, 52, 3, c(3), 'rx="1.5"'),
    ),
  "real-estate-tour": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(0, 80, W, 20, c(1), 'opacity="0.5"') + rect(30, 34, 60, 48, c(3)) + poly([[24, 36], [60, 12], [96, 36]], c(2)) + rect(52, 56, 16, 26, c(1)) + rect(36, 44, 12, 12, c(0)) + rect(72, 44, 12, 12, c(0)) + circ(64, 70, 1.4, c(3)) +
        path("M120 20 a12 12 0 1 1 0.1 0 Z M120 32 L113 48 L127 48Z", "#ffffff") + circ(120, 20, 4.5, c(2)) + stroke("M104 84 Q122 62 146 84", c(3), 1.6, 'stroke-dasharray="3 3"') + rect(100, 86, 50, 3, c(3), 'rx="1.5" opacity="0.6"'),
    ),
  "photo-slideshow": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(38, 22, 80, 54, c(1), 'rx="2" transform="rotate(-6 78 49)" opacity="0.7"') + rect(36, 20, 84, 56, c(3), 'rx="2" transform="rotate(4 78 48)" opacity="0.85"') +
        rect(32, 16, 92, 60, c(2), 'rx="2"') + rect(37, 21, 82, 42, c(0), 'rx="1"') + circ(100, 32, 6, c(3)) + poly([[37, 63], [62, 36], [82, 56], [94, 46], [119, 63]], c(1)) + rect(37, 66, 40, 4, c(0), 'rx="2" opacity="0.7"') +
        [0, 1, 2, 3, 4].map((i) => circ(60 + i * 10, 88, i === 2 ? 3.2 : 2, i === 2 ? c(3) : c(1))).join("") + poly([[18, 44], [26, 38], [26, 50]], c(3)) + poly([[142, 44], [134, 38], [134, 50]], c(3)),
    ),
  "news-ticker": (c) =>
    svg(
      rect(0, 0, W, H, c(1)) + rect(12, 12, 136, 54, c(3), 'rx="3" opacity="0.14"') + circ(46, 38, 14, c(2), 'opacity="0.55"') + path("M32 56 q14 -22 28 0Z", c(2), 'opacity="0.55"') + rect(72, 22, 66, 6, c(2), 'rx="2"') + rect(72, 33, 54, 5, c(2), 'rx="2" opacity="0.7"') + rect(72, 43, 60, 5, c(2), 'rx="2" opacity="0.5"') +
        rect(0, 72, W, 16, c(0)) + rect(0, 72, 34, 16, c(3)) + text(5, 83, "LIVE", c(1), 9) + text(40, 83, "BREAKING NEWS &#8226; LIFT TOWER OPENS &#8226; ", c(2), 8) + rect(12, 12, 28, 10, c(0), 'rx="2"') + circ(20, 17, 2.6, c(3)),
    ),
  "countdown-teaser": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + circ(80, 50, 34, "none", `stroke="${c(1)}" stroke-width="3" opacity="0.4"`) + circ(80, 50, 34, "none", `stroke="${c(3)}" stroke-width="3.6" stroke-dasharray="130 90" transform="rotate(-90 80 50)" stroke-linecap="round"`) +
        text(66, 68, "3", c(1), 50) + circ(80, 50, 42, "none", `stroke="${c(2)}" stroke-width="0.8" stroke-dasharray="2 4"`) + [0, 1, 2].map((i) => circ(66 + i * 14, 92, 2.4, i < 2 ? c(3) : c(1))).join(""),
    ),
  "quote-card": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(16, 12, 128, 76, c(3), 'rx="6" opacity="0.18"') + text(22, 56, "&#8220;", c(2), 60) + rect(54, 30, 78, 6, c(1), 'rx="3"') + rect(54, 42, 66, 6, c(1), 'rx="3" opacity="0.8"') + rect(54, 54, 70, 6, c(1), 'rx="3" opacity="0.6"') +
        line(54, 72, 70, 72, c(2), 2) + rect(74, 70, 38, 3, c(3), 'rx="1.5" opacity="0.7"'),
    ),
  "music-visualizer": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + circ(80, 50, 17, c(4)) + circ(80, 50, 13, c(0)) + play(77, 45, 11, c(3)) +
        Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2;
          const len = 8 + ((i * 7) % 5) * 4 + (i % 3) * 3;
          return line(80 + Math.cos(a) * 21, 50 + Math.sin(a) * 21, 80 + Math.cos(a) * (21 + len * 0.8), 50 + Math.sin(a) * (21 + len * 0.8), c(1 + (i % 3)), 2.2, 'stroke-linecap="round"');
        }).join(""),
    ),
  "process-timeline": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + line(14, 50, 146, 50, c(3), 2.4, 'opacity="0.6"') + line(14, 50, 98, 50, c(1), 2.4) +
        [[24, 0], [58, 1], [92, 2], [126, 3]].map(([x, i]) => circ(x!, 50, 7, i! < 3 ? c(1) : c(0), `stroke="${c(1)}" stroke-width="2.4"`) + (i! < 3 ? stroke(`M${x! - 3} 50 l2.4 2.6 l4 -5`, c(0), 1.6) : "") + rect(x! - 12, i! % 2 ? 62 : 28, 24, 4, c(3), 'rx="2"') + rect(x! - 8, i! % 2 ? 70 : 20, 16, 3, c(2), 'rx="1.5" opacity="0.7"')).join("") + poly([[140, 44], [150, 50], [140, 56]], c(3), 'opacity="0.6"'),
    ),
  comparison: (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(10, 12, 68, 76, c(1), 'rx="5" opacity="0.14"') + rect(82, 12, 68, 76, c(2), 'rx="5" opacity="0.14"') + rect(10, 12, 68, 14, c(1), 'rx="5"') + rect(82, 12, 68, 14, c(2), 'rx="5"') + line(80, 12, 80, 88, c(4), 1.2) +
        [0, 1, 2].map((i) => stroke(`M18 ${40 + i * 16} l4 4 l8 -9`, c(3), 2.4) + rect(38, 38 + i * 16, 32 - i * 5, 4, c(4), 'rx="2" opacity="0.7"') + (i < 2 ? stroke(`M90 ${38 + i * 16} l8 8 m0 -8 l-8 8`, c(2), 2.2) : stroke("M90 70 l4 4 l8 -9", c(3), 2.4)) + rect(110, 38 + i * 16, 32 - i * 4, 4, c(4), 'rx="2" opacity="0.7"')).join("") + circ(80, 50, 8, c(4)) + text(75.5, 54, "VS", c(0), 8),
    ),
  "comic-story": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(8, 8, 66, 48, "#ffffff", `stroke="${c(3)}" stroke-width="3"`) + rect(80, 8, 72, 30, c(2), `stroke="${c(3)}" stroke-width="3"`) + rect(80, 44, 72, 48, c(1), `stroke="${c(3)}" stroke-width="3"`) + rect(8, 62, 66, 30, "#ffffff", `stroke="${c(3)}" stroke-width="3"`) +
        circ(30, 36, 9, c(0), `stroke="${c(3)}" stroke-width="2"`) + rect(18, 42, 24, 12, c(2)) + rect(36, 12, 34, 14, "#ffffff", `rx="6" stroke="${c(3)}" stroke-width="2"`) + poly([[44, 26], [42, 32], [50, 26]], "#ffffff", `stroke="${c(3)}" stroke-width="2"`) + text(48, 23, "?!", c(3), 10) +
        poly([[100, 62], [108, 70], [120, 62], [116, 76], [130, 80], [114, 84], [120, 92], [106, 86], [96, 90], [102, 78], [88, 72], [100, 70]], c(0), `stroke="${c(3)}" stroke-width="2"`) + rect(88, 14, 56, 5, c(3), 'opacity="0.5"') + rect(88, 24, 40, 5, c(3), 'opacity="0.5"') + stroke("M18 80 q14 -12 28 0 t24 0", c(2), 2.4),
    ),
  whiteboard: (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(8, 8, 144, 74, "#ffffff", `rx="3" stroke="${c(1)}" stroke-width="3"`) + rect(60, 82, 40, 5, c(1), 'rx="2"') +
        stroke("M20 24 q10 -8 20 0 t20 0", c(1), 2) + circ(36, 54, 11, "none", `stroke="${c(2)}" stroke-width="2.2"`) + stroke("M60 54 L84 54 M78 48 L84 54 L78 60", c(2), 2.2) + rect(92, 42, 24, 24, "none", `stroke="${c(3)}" stroke-width="2.2"`) +
        stroke("M96 56 L104 62 L120 40", c(3), 2.2) + stroke("M124 26 q8 10 16 0 q8 10 4 24", c(1), 2) +
        rect(120, 66, 22, 5, c(2), 'rx="2.5" transform="rotate(-24 130 68)"') + rect(139, 60, 6, 5, c(1), 'transform="rotate(-24 142 62)"'),
    ),
  "faq-qa": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(14, 12, 70, 34, c(1), 'rx="8"') + poly([[24, 46], [22, 58], [36, 46]], c(1)) + text(41, 38, "?", c(0), 28) + rect(76, 52, 70, 34, c(2), 'rx="8"') + poly([[136, 86], [140, 96], [124, 86]], c(2)) + text(104, 78, "!", c(0), 28) +
        rect(92, 20, 40, 4, c(3), 'rx="2" opacity="0.8"') + rect(92, 30, 28, 4, c(3), 'rx="2" opacity="0.5"') + rect(22, 62, 40, 4, c(3), 'rx="2" opacity="0.8"') + rect(22, 72, 28, 4, c(3), 'rx="2" opacity="0.5"'),
    ),
  "showcase-reel": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(50, 14, 44, 72, "none", `stroke="${c(3)}" stroke-width="1.4"`) + rect(66, 14, 12, 72, "none", `stroke="${c(1)}" stroke-width="1"`) + line(72, 14, 72, 48, c(3), 1) + rect(67, 48, 10, 14, c(2)) +
        [24, 40, 56, 72].map((y) => line(50, y, 94, y, c(1), 0.6, 'opacity="0.7"')).join("") +
        line(40, 14, 40, 86, c(2), 0.9) + line(37, 14, 43, 14, c(2), 0.9) + line(37, 86, 43, 86, c(2), 0.9) + mono(24, 52, "12m", c(2), 7) +
        circ(124, 34, 12, "none", `stroke="${c(1)}" stroke-width="3"`) + circ(124, 34, 4, c(1)) + [0, 1, 2, 3, 4, 5].map((i) => line(124 + Math.cos(i * 1.047) * 12, 34 + Math.sin(i * 1.047) * 12, 124 + Math.cos(i * 1.047) * 17, 34 + Math.sin(i * 1.047) * 17, c(1), 3)).join("") +
        rect(108, 64, 40, 4, c(3), 'rx="2"') + rect(108, 74, 28, 4, c(3), 'rx="2" opacity="0.6"'),
    ),
  "trailer-teaser": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + poly([[60, 0], [100, 0], [128, 100], [32, 100]], c(3), 'opacity="0.1"') + rect(0, 0, W, 14, "#000") + rect(0, 86, W, 14, "#000") +
        rect(42, 30, 76, 40, c(0), `stroke="${c(3)}" stroke-width="1.2"`) + text(50, 56, "TRAILER", c(3), 14, 'letter-spacing="1.6"') + rect(50, 62, 60, 2, c(2)) +
        [0, 1, 2, 3, 4, 5].map((i) => rect(4 + i * 8, 4, 5, 6, c(1), 'opacity="0.8"') + rect(4 + i * 8, 90, 5, 6, c(1), 'opacity="0.8"')).join("") + circ(138, 50, 5, c(2), 'opacity="0.9"'),
    ),
  "intro-outro": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(12, 22, 56, 56, c(1), 'rx="5"') + text(20, 58, "IN", c(2), 26) + rect(92, 22, 56, 56, c(2), 'rx="5"') + text(96, 58, "OUT", c(0), 24) +
        line(68, 50, 92, 50, c(3), 2.4) + poly([[86, 44], [94, 50], [86, 56]], c(3)) + rect(12, 84, 56, 3, c(3), 'rx="1.5" opacity="0.7"') + rect(92, 84, 56, 3, c(3), 'rx="1.5" opacity="0.7"'),
    ),
  "ui-walkthrough": (c) =>
    svg(
      rect(0, 0, W, H, c(0)) + rect(14, 12, 110, 76, "#ffffff", `rx="5" stroke="${c(2)}" stroke-width="1.2"`) + rect(14, 12, 110, 12, c(2), 'rx="5"') + rect(14, 20, 110, 4, c(2)) + circ(22, 18, 2, c(0)) + circ(29, 18, 2, c(0)) + circ(36, 18, 2, c(0)) +
        rect(22, 32, 30, 50, c(1), 'rx="3" opacity="0.2"') + rect(58, 32, 58, 8, c(1), 'rx="3" opacity="0.4"') + rect(58, 46, 58, 22, c(1), 'rx="3" opacity="0.2"') + rect(58, 74, 24, 9, c(3), 'rx="4"') +
        circ(78, 78, 10, "none", `stroke="${c(3)}" stroke-width="1.6" opacity="0.7"`) + poly([[84, 76], [84, 102], [91, 95], [96, 106], [100, 104], [95, 93], [104, 93]], c(2), `stroke="#ffffff" stroke-width="1"`),
    ),
};

// ---------------------------------------------------------------- public API

/** Plain placeholder for an id that has no drawing (never one picked by hashing). */
function unknown(c: Pal): string {
  return svg(rect(0, 0, W, H, c(0)) + rect(8, 8, 144, 84, "none", `stroke="${c(1)}" stroke-width="2" stroke-dasharray="6 4"`) + text(68, 66, "?", c(1), 48));
}

/** Ids that have a drawing, per kind (the tests compare them with the catalog). */
export function catalogArtIds(kind: CatalogArtKind): string[] {
  return Object.keys(kind === "genre" ? GENRE_ART : STYLE_ART);
}

/** SVG markup (viewBox 160x100) for a catalog card. */
export function catalogArtSvg(kind: CatalogArtKind, id: string, swatch: readonly string[]): string {
  const table = kind === "genre" ? GENRE_ART : STYLE_ART;
  const draw = Object.prototype.hasOwnProperty.call(table, id) ? table[id]! : unknown;
  return draw(palette(swatch));
}

/** The same SVG as a data URI for an <img src> (an image cannot run scripts). */
export function catalogArtUri(kind: CatalogArtKind, id: string, swatch: readonly string[]): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(catalogArtSvg(kind, id, swatch))}`;
}
