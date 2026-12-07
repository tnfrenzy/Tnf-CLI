// Extra styles illustrations (see art.ts). One explicit drawing per id; no hashing, no randomness.
// Each style draws the same sample subject (a lift tower by day, see tower() in art-kit.ts) with its own look.
import { rect, circ, line, path, stroke, poly, mono, g, star, ink, svg, lin, glow, blur, shadow, tower, n, W, H, type Art, type Look } from "./art-kit.js";

type Pt = readonly [number, number];

/** Closed path "d" through the points. */
const dOf = (pts: readonly Pt[]): string => `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
/** Points along a line with a fixed zigzag offset (a torn edge); no randomness. */
const JAG = [0, 1.4, -0.9, 1.8, -1.2, 0.6, -1.6, 1.1, -0.4, 1.5];
const jag = (x1: number, y1: number, x2: number, y2: number, steps: number, amp: number): Pt[] => {
  const out: Pt[] = [];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const o = JAG[i % JAG.length]! * amp;
    out.push([x1 + dx * t + (-dy / len) * o, y1 + dy * t + (dx / len) * o]);
  }
  return out;
};
const rot = (inner: string, deg: number, cx: number, cy: number, extra = ""): string => g(inner, `transform="rotate(${deg} ${cx} ${cy})"${extra ? ` ${extra}` : ""}`);
const scl = (inner: string, s: number, x: number, y: number, extra = ""): string => g(inner, `transform="translate(${x} ${y}) scale(${s})"${extra ? ` ${extra}` : ""}`);
const heart = (x: number, y: number, s: number, fill: string): string =>
  path(`M${n(x)} ${n(y)}C${n(x - s)} ${n(y - s * 1.2)} ${n(x - s * 1.6)} ${n(y + s * 0.6)} ${n(x)} ${n(y + s * 1.4)}C${n(x + s * 1.6)} ${n(y + s * 0.6)} ${n(x + s)} ${n(y - s * 1.2)} ${n(x)} ${n(y)}Z`, fill);
const gear = (cx: number, cy: number, r: number, teeth: number, fill: string, edge: string): string => {
  const pts: Pt[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    for (const [k, rr] of [[0, 0.8], [0.15, 1], [0.45, 1], [0.6, 0.8]] as const) pts.push([cx + Math.cos(a + step * k) * r * rr, cy + Math.sin(a + step * k) * r * rr]);
  }
  return poly(pts, fill, `stroke="${edge}" stroke-width="1" stroke-linejoin="round"`) + circ(cx, cy, r * 0.28, edge) + circ(cx, cy, r * 0.12, fill);
};
const lookOf = (k: Partial<Look> & Pick<Look, "bg" | "wall" | "win" | "cab" | "line" | "sun" | "ground">): Look => k;

export const STYLE_ART_MORE: Record<string, Art> = {
  "ukiyo-e": (c) => {
    const look = lookOf({ bg: c(0), wall: c(3), win: c(0), cab: c(2), line: c(4), sun: c(2), ground: c(1), rx: 0, sw: 1.6 });
    const sg =
      `<pattern id="ue-sg" width="16" height="8" patternUnits="userSpaceOnUse">${rect(0, 0, 16, 8, c(1))}<g fill="none" stroke="${c(0)}" stroke-width="0.7">` +
      [[8, 8], [0, 0], [16, 0]].map(([x, y]) => [7, 4.5, 2].map((r) => circ(x!, y!, r, "none", `stroke="${c(0)}" stroke-width="0.7"`)).join("")).join("") +
      `</g></pattern>`;
    const cartouche = rect(8, 8, 10, 34, c(2), `stroke="${c(4)}" stroke-width="1"`) + [14, 22, 30].map((y) => rect(10.5, y, 5, 5, c(0))).join("");
    return svg(
      tower(look) + rect(0, 0, W, 16, "url(#ue-bk)", 'opacity="0.55"') + cartouche + rect(0, 78, W, 22, "url(#ue-sg)") + line(0, 78, W, 78, c(4), 1.4),
      sg + lin("ue-bk", [[0, c(2)], [1, c(0)]]),
    );
  },
  "anime-cel": (c) => {
    const rays: string[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i * 25.7 * Math.PI) / 180;
      const b = a + 0.07;
      rays.push(poly([[128, 21], [128 + Math.cos(a) * 130, 21 + Math.sin(a) * 130], [128 + Math.cos(b) * 130, 21 + Math.sin(b) * 130]], c(4), 'opacity="0.45"'));
    }
    const look = lookOf({ bg: c(3), wall: c(0), win: c(3), cab: c(2), line: c(1), sun: c(4), ground: c(2), rx: 3, sw: 1.6, paintBg: false });
    const cloud = (x: number, y: number): string => circ(x, y, 6, "#ffffff") + circ(x + 8, y - 2, 8, "#ffffff") + circ(x + 17, y, 6, "#ffffff");
    return svg(
      rect(0, 0, W, H, "url(#ac-sky)") + rays.join("") + cloud(8, 24) + cloud(112, 52) + tower(look) +
        poly([[80, 20], [108, 20], [108, 90], [80, 90]], c(1), 'opacity="0.26"') +
        line(60, 28, 64, 32, "#ffffff", 1) + line(60, 42, 64, 46, "#ffffff", 1) +
        star(36, 30, 8, c(4)) + star(24, 46, 4, c(4)) + star(142, 70, 5, c(2)),
      lin("ac-sky", [[0, c(3)], [1, c(0)]]),
    );
  },
  chalkboard: (c) => {
    const look = lookOf({ bg: c(0), wall: "none", win: "none", cab: "none", line: c(1), sun: c(2), ground: "none", sw: 1.4, fill: false, rx: 0, paintBg: false });
    const smudge = [[30, 30, 26, 8], [110, 70, 30, 9], [70, 50, 40, 6]].map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c(1)}" opacity="0.09" transform="rotate(-12 ${x} ${y})"/>`).join("");
    return svg(
      rect(0, 0, W, H, c(0)) + g(smudge, 'filter="url(#cb-b)"') +
        g(tower(look), 'stroke-dasharray="6 1.5 3 1.2" stroke-linecap="round"') +
        stroke("M128 21 a2 2 0 0 1 4 0 a4 4 0 0 1 -8 0 a6 6 0 0 1 12 0 a8 8 0 0 1 -16 0", c(2), 1.1, 'stroke-linecap="round"') +
        mono(8, 20, "a2+b2=c2", c(3), 7) + mono(8, 32, "E = mc2", c(4), 6) +
        stroke("M30 42 Q40 56 50 50", c(4), 1.1, 'stroke-linecap="round"') + poly([[50, 50], [45, 49], [48, 55]], c(4)) +
        rect(0, 96, W, 4, "#8a5a2b") + rect(120, 93.5, 10, 2.5, c(1), 'rx="1"') + rect(1, 1, 158, 98, "none", 'stroke="#8a5a2b" stroke-width="2"'),
      blur("cb-b", 3),
    );
  },
  "neon-sign": (c) => {
    const bricks: string[] = [];
    for (let y = 10; y < 90; y += 10) {
      bricks.push(line(0, y, W, y, c(4), 0.5, 'opacity="0.28"'));
      for (let x = (y / 10) % 2 === 0 ? 0 : 10; x < W; x += 20) bricks.push(line(x, y, x, y + 10, c(4), 0.5, 'opacity="0.28"'));
    }
    const tube = (sw: number, col: string, sun: string): Look => lookOf({ bg: c(0), wall: "none", win: "none", cab: "none", line: col, sun, ground: "none", sw, fill: false, rx: 2, paintBg: false });
    const wins = [58, 94].map((x) => [26, 40, 54, 68].map((y) => rect(x, y, 8, 8, "none", `stroke="${c(2)}" stroke-width="1.4" rx="2"`)).join("")).join("");
    const sign = rect(6, 60, 34, 17, "none", `stroke="${c(3)}" stroke-width="1.8" rx="8"`) + mono(11, 72, "OPEN", c(3), 8);
    return svg(
      rect(0, 0, W, H, c(0)) + bricks.join("") + line(15, 0, 15, 60, c(4), 0.8) + line(31, 0, 31, 60, c(4), 0.8) +
        g(tower(tube(3.4, c(1), c(3))) + wins + sign, 'opacity="0.6" filter="url(#ns-b)" stroke-linecap="round"') +
        g(tower(tube(1.1, "#ffffff", "#ffffff")) + sign.replace(/stroke="[^"]+"/, 'stroke="#ffffff"'), 'opacity="0.85" stroke-linecap="round"') +
        g(wins + rect(75, 54, 10, 14, "none", `stroke="${c(3)}" stroke-width="1.4" rx="2"`), 'filter="url(#ns-g)" stroke-linecap="round"'),
      blur("ns-b", 2.4) + glow("ns-g", 1.6),
    );
  },
  "pencil-sketch": (c) => {
    const ol = (col: string): Look => lookOf({ bg: c(0), wall: "none", win: "none", cab: "none", line: col, sun: col, ground: "none", sw: 0.9, fill: false, rx: 0, paintBg: false });
    const hatch =
      `<pattern id="ps-h" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${line(0, 0, 0, 3, c(2), 0.5)}</pattern>` +
      `<pattern id="ps-k" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(135)">${line(0, 0, 0, 3, c(1), 0.5)}</pattern>`;
    const guides =
      line(10, 20, 150, 20, c(3), 0.5) + line(10, 90, 150, 90, c(3), 0.5) + line(52, 4, 52, 98, c(3), 0.5) + line(108, 4, 108, 98, c(3), 0.5) + line(30, 96, 130, 8, c(3), 0.4);
    return svg(
      rect(0, 0, W, H, c(0)) + `<ellipse cx="22" cy="82" rx="16" ry="6" fill="${c(3)}" opacity="0.4" filter="url(#ps-b)"/>` + guides +
        rect(52, 20, 56, 70, "url(#ps-h)", 'opacity="0.55"') + rect(80, 20, 28, 70, "url(#ps-k)", 'opacity="0.5"') +
        circ(128, 21, 9, "url(#ps-h)", 'opacity="0.7"') +
        tower(ol(c(1))) + g(tower(ol(c(2))), 'transform="translate(0.9 -0.7)" opacity="0.6"') +
        rect(75, 54, 10, 14, c(4), 'opacity="0.75"') + line(74, 56, 86, 68, c(4), 0.6),
      hatch + blur("ps-b", 2.2),
    );
  },
  "sumi-e": (c) => {
    const far = path("M0 58 L22 36 L46 54 L70 24 L96 52 L124 30 L160 50 V90 H0Z", c(3), 'opacity="0.45" filter="url(#se-b)"');
    const near = path("M0 74 L30 46 L56 66 L88 40 L120 64 L146 48 L160 60 V90 H0Z", c(2), 'opacity="0.5" filter="url(#se-b)"');
    const brush = (d: string, w: number, col = c(1)): string => stroke(d, col, w, 'stroke-linecap="round" stroke-linejoin="round"');
    const mist = `<linearGradient id="se-m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c(0)}" stop-opacity="0"/><stop offset="0.5" stop-color="${c(0)}" stop-opacity="0.85"/><stop offset="1" stop-color="${c(0)}" stop-opacity="0"/></linearGradient>`;
    return svg(
      rect(0, 0, W, H, c(0)) + far + near + circ(128, 21, 8, c(4), 'opacity="0.85"') +
        rect(0, 58, W, 22, "url(#se-m)") +
        brush("M54 24 L53 88", 3.2) + brush("M107 22 L108 88", 2.4) + brush("M49 22 Q80 17 111 22", 4) +
        brush("M75 26 L74 86", 1.2, c(2)) + brush("M86 27 L86 87", 1.2, c(2)) +
        path("M76 56 L84 55 L85 66 L76 67Z", c(1), 'opacity="0.85"') +
        [[58, 28], [95, 30], [59, 56], [94, 70]].map(([x, y]) => path(`M${x} ${y} L${x! + 6} ${y! - 1} L${x! + 6} ${y! + 6} L${x! - 1} ${y! + 5}Z`, c(2), 'opacity="0.55"')).join("") +
        brush("M10 90 Q80 84 150 91", 2.6) +
        rect(136, 74, 13, 13, c(4)) + line(139, 77, 146, 77, c(0), 1.1) + line(142.5, 77, 142.5, 84, c(0), 1.1) + line(139, 82, 146, 82, c(0), 1.1),
      blur("se-b", 3) + mist,
    );
  },
  "stained-window": (c) => {
    const wedges: string[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i * 30 * Math.PI) / 180;
      const b = ((i + 1) * 30 * Math.PI) / 180;
      wedges.push(poly([[80, 48], [80 + Math.cos(a) * 100, 48 + Math.sin(a) * 100], [80 + Math.cos(b) * 100, 48 + Math.sin(b) * 100]], c(1 + (i % 4)), `fill-opacity="0.9" stroke="${c(0)}" stroke-width="2.4" stroke-linejoin="round"`));
    }
    const look = lookOf({ bg: c(0), wall: c(2), win: c(4), cab: c(1), line: c(0), sun: c(3), ground: c(3), rx: 0, sw: 2.2, paintBg: false });
    const arch = "M24 100 V46 A56 50 0 0 1 136 46 V100Z";
    return svg(
      rect(0, 0, W, H, c(0)) + g(wedges.join("") + tower(look) + poly([[30, 100], [70, 100], [130, 0], [90, 0]], "#ffffff", 'opacity="0.1"'), 'clip-path="url(#sg-a)"') +
        stroke(arch, c(0), 4.4, 'stroke-linejoin="round"'),
      `<clipPath id="sg-a"><path d="${arch}"/></clipPath>`,
    );
  },
  "mosaic-tile": (c) => {
    const tiles: string[] = [];
    for (let r = 0; r < 13; r++) {
      for (let cl = 0; cl < 20; cl++) {
        let fill = c(0);
        let op = 0.5 + ((cl * 7 + r * 5) % 5) * 0.1;
        if (cl >= 15 && cl <= 16 && r >= 1 && r <= 2) {
          fill = c(3);
          op = 0.8 + ((cl + r) % 3) * 0.1;
        } else if (cl >= 7 && cl <= 12 && r >= 3 && r <= 10) {
          op = 0.82 + ((cl * 3 + r) % 4) * 0.06;
          if (cl === 9 || cl === 10) fill = r >= 6 && r <= 7 ? c(2) : c(4);
          else if ((cl === 8 || cl === 11) && r % 2 === 0) fill = c(0);
          else fill = c(1);
        } else if (r >= 11) {
          fill = c(4);
          op = 0.75 + ((cl + r) % 3) * 0.1;
        }
        tiles.push(rect(cl * 8 + 0.5, r * 8 + 0.5, 7, 7, fill, `rx="1" fill-opacity="${op.toFixed(2)}"`));
      }
    }
    return svg(rect(0, 0, W, H, "#fbf8ef") + tiles.join(""));
  },
  "cross-stitch": (c) => {
    const bag = new Map<string, string>();
    const put = (col: string, x: number, y: number): void => {
      bag.set(col, (bag.get(col) ?? "") + `M${x} ${y}l4 4M${x + 4} ${y}l-4 4`);
    };
    for (let r = 0; r < 25; r++) {
      for (let cl = 0; cl < 40; cl++) {
        const x = cl * 4;
        const y = r * 4;
        if (Math.hypot(cl - 32, r - 5) <= 2.3) put(c(3), x, y);
        else if (cl >= 13 && cl <= 26 && r >= 5 && r <= 21) {
          if (cl >= 19 && cl <= 20) put(r >= 14 && r <= 16 ? c(1) : c(4), x, y);
          else if ((cl === 14 || cl === 15 || cl === 23 || cl === 24) && r % 4 >= 2 && r >= 6 && r <= 19) put(c(3), x, y);
          else put(c(2), x, y);
        } else if (r >= 22) put(c(4), x, y);
      }
    }
    const stitches = [...bag.entries()].map(([col, d]) => stroke(d, col, 1.5, 'stroke-linecap="round"')).join("");
    return svg(
      rect(0, 0, W, H, c(0)) + rect(0, 0, W, H, "url(#cs-a)") + stitches + stroke("M150 92 C140 80 156 70 146 58", c(1), 1.2, 'stroke-linecap="round"'),
      `<pattern id="cs-a" width="4" height="4" patternUnits="userSpaceOnUse">${circ(2, 2, 0.35, c(2), 'fill-opacity="0.35"')}</pattern>`,
    );
  },
  "knitted-wool": (c) => {
    const pat = (id: string, col: string): string =>
      `<pattern id="${id}" width="5" height="4" patternUnits="userSpaceOnUse">${rect(0, 0, 5, 4, col)}` +
      `<path d="M0.4 0L2.5 3.2L4.6 0" fill="none" stroke="#000000" stroke-opacity="0.25" stroke-width="2.2"/>` +
      `<path d="M0.4 0L2.5 3.2L4.6 0" fill="none" stroke="${col}" stroke-width="1.5" stroke-linecap="round"/></pattern>`;
    const defs = pat("kw-0", c(0)) + pat("kw-1", c(1)) + pat("kw-2", c(2)) + pat("kw-3", c(3)) + pat("kw-4", c(4)) +
      `<pattern id="kw-r" width="3" height="10" patternUnits="userSpaceOnUse">${line(1.5, 0, 1.5, 10, "#000000", 1.2, 'stroke-opacity="0.22"')}</pattern>`;
    return svg(
      rect(0, 0, W, H, "url(#kw-0)") + circ(128, 21, 9, "url(#kw-3)") +
        rect(52, 20, 56, 70, "url(#kw-1)", 'rx="5"') +
        [58, 94].map((x) => [26, 40, 54, 68].map((y) => rect(x, y, 8, 8, "url(#kw-3)", 'rx="2"')).join("")).join("") +
        rect(74, 20, 12, 70, "url(#kw-0)", `stroke="${c(4)}" stroke-width="1"`) + rect(75, 54, 10, 14, "url(#kw-2)", 'rx="2"') +
        line(80, 20, 80, 54, c(4), 1.4) + rect(0, 90, W, 10, "url(#kw-4)") + rect(0, 90, W, 10, "url(#kw-r)") +
        circ(22, 76, 11, c(1)) + stroke("M12 72 Q22 66 32 74M12 78 Q22 72 32 80M14 84 Q22 78 30 88", c(0), 1, 'stroke-opacity="0.55"') +
        stroke("M33 80 Q45 94 52 84", c(1), 1.4, 'stroke-linecap="round"'),
      defs,
    );
  },
  origami: (c) => {
    const shade = (pts: readonly Pt[], fill: string, dark: boolean): string => poly(pts, fill) + (dark ? poly(pts, "#000000", 'opacity="0.22"') : "");
    const win = [58, 94].map((x) => [26, 40, 54, 68].map((y) => shade([[x, y], [x + 8, y], [x, y + 8]], c(0), false) + shade([[x + 8, y], [x + 8, y + 8], [x, y + 8]], c(0), true)).join("")).join("");
    const zig: Pt[] = [[0, 100], [0, 90]];
    for (let x = 20; x <= 160; x += 20) zig.push([x, x % 40 === 0 ? 92 : 87]);
    zig.push([160, 100]);
    const crane =
      shade([[16, 50], [34, 44], [44, 52], [34, 58]], c(1), false) + shade([[26, 48], [34, 34], [38, 50]], c(1), true) +
      shade([[16, 50], [10, 42], [14, 49]], c(1), true) + shade([[44, 52], [53, 57], [40, 57]], c(1), true);
    return svg(
      rect(0, 0, W, H, c(0)) +
        g(
          shade([[52, 20], [108, 20], [52, 90]], c(2), false) + shade([[108, 20], [108, 90], [52, 90]], c(2), true) + win +
            shade([[75, 54], [85, 54], [75, 68]], c(3), false) + shade([[85, 54], [85, 68], [75, 68]], c(3), true) +
            shade([[128, 10], [139, 21], [128, 32]], c(3), false) + shade([[128, 10], [128, 32], [117, 21]], c(3), true) +
            poly(zig, c(4)) + crane,
          'filter="url(#og-s)"',
        ) +
        line(52, 90, 108, 20, c(0), 0.7, 'opacity="0.6"') + line(74, 20, 74, 90, c(0), 0.6, 'opacity="0.5"') + line(86, 20, 86, 90, c(0), 0.6, 'opacity="0.5"'),
      shadow("og-s", 1.5, 2.5, 1.2, "#000000", 0.25),
    );
  },
  "brick-toy": (c) => {
    const cols = [c(1), c(2), c(0)];
    const bricks: string[] = [];
    for (let r = 0; r < 10; r++) {
      const y = 83 - 7 * r;
      const off = (r % 2) * 7;
      for (let i = 0; i < 6; i++) {
        const x = 38 + off + 14 * i;
        bricks.push(rect(x, y, 14, 7, cols[r % 3]!, 'stroke="#000000" stroke-opacity="0.28" stroke-width="0.6"'));
        if (r === 9) bricks.push(circ(x + 3.5, y - 1, 2, cols[r % 3]!, 'stroke="#000000" stroke-opacity="0.28" stroke-width="0.5"') + circ(x + 10.5, y - 1, 2, cols[r % 3]!, 'stroke="#000000" stroke-opacity="0.28" stroke-width="0.5"'));
      }
    }
    const studs = Array.from({ length: 20 }, (_, i) => circ(4 + i * 8, 92, 2, "#ffffff", 'fill-opacity="0.28"')).join("");
    return svg(
      rect(0, 0, W, H, c(4)) + circ(128, 21, 9, c(0), 'stroke="#000000" stroke-opacity="0.25" stroke-width="0.6"') + circ(128, 21, 4.5, c(0), 'stroke="#000000" stroke-opacity="0.25" stroke-width="0.6"') +
        g(bricks.join(""), 'clip-path="url(#bt-c)"') +
        [58, 94].map((x) => [26, 40, 54, 68].map((y) => rect(x, y, 8, 8, c(4), 'fill-opacity="0.9" stroke="#000000" stroke-opacity="0.3" stroke-width="0.6"')).join("")).join("") +
        rect(74, 20, 12, 70, c(4), 'fill-opacity="0.45"') + line(80, 20, 80, 54, c(2), 1) +
        rect(75, 54, 10, 14, c(3), 'stroke="#000000" stroke-opacity="0.3" stroke-width="0.6"') + circ(78, 53, 1.6, c(3)) + circ(82, 53, 1.6, c(3)) +
        rect(0, 90, W, 10, c(3)) + studs,
      `<clipPath id="bt-c"><rect x="52" y="12" width="56" height="78"/></clipPath>`,
    );
  },
  voxel: (c) => {
    const cube = (sx: number, sy: number, s: number, top: string, lf: string, rt: string, win = false): string => {
      const h = s / 2;
      const T = poly([[sx, sy - h], [sx + s, sy], [sx, sy + h], [sx - s, sy]], top);
      const L = poly([[sx - s, sy], [sx, sy + h], [sx, sy + h + s], [sx - s, sy + s]], lf) + poly([[sx - s, sy], [sx, sy + h], [sx, sy + h + s], [sx - s, sy + s]], "#000000", 'opacity="0.12"');
      const R = poly([[sx + s, sy], [sx, sy + h], [sx, sy + h + s], [sx + s, sy + s]], rt) + poly([[sx + s, sy], [sx, sy + h], [sx, sy + h + s], [sx + s, sy + s]], "#000000", 'opacity="0.28"');
      let w = "";
      if (win) {
        const wl = (t0: number, t1: number): Pt[] => [[sx - s + t0 * s, sy + t0 * h + 0.3 * s], [sx - s + t1 * s, sy + t1 * h + 0.3 * s], [sx - s + t1 * s, sy + t1 * h + 0.7 * s], [sx - s + t0 * s, sy + t0 * h + 0.7 * s]];
        const wr = (t0: number, t1: number): Pt[] => [[sx + t0 * s, sy + h - t0 * h + 0.3 * s], [sx + t1 * s, sy + h - t1 * h + 0.3 * s], [sx + t1 * s, sy + h - t1 * h + 0.7 * s], [sx + t0 * s, sy + h - t0 * h + 0.7 * s]];
        w = poly(wl(0.25, 0.75), c(4), 'opacity="0.9"') + poly(wr(0.25, 0.75), c(4), 'opacity="0.75"');
      }
      return T + L + R + w;
    };
    const body: string[] = [];
    const order: Array<[number, number]> = [];
    for (let gx = 0; gx < 5; gx++) for (let gy = 0; gy < 5; gy++) order.push([gx, gy]);
    order.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
    for (const [gx, gy] of order) {
      const sx = 80 + (gx - gy) * 8;
      const sy = 38 + (gx + gy) * 4;
      body.push(cube(sx, sy, 8, c(1), c(2), c(2)));
      if (gx === 2 && gy === 2) for (let z = 1; z <= 5; z++) body.push(cube(sx, sy - z * 8, 8, z === 5 ? c(4) : c(3), c(3), c(3), z >= 2 && z <= 4));
      if (gx === 4 && gy === 1) body.push(cube(sx, sy - 8, 8, c(1), c(2), c(2)));
    }
    return svg(rect(0, 0, W, H, c(0)) + body.join("") + cube(132, 24, 6, c(4), c(4), c(4)));
  },
  "wireframe-3d": (c) => {
    const E = (pts: string, col: string, w = 1, extra = ""): string => stroke(pts, col, w, `stroke-linejoin="round"${extra ? ` ${extra}` : ""}`);
    const dash = 'stroke-dasharray="3 2"';
    const sq = (x: number, y: number): string => rect(x - 1.6, y - 1.6, 3.2, 3.2, c(3));
    const el = (cx: number, cy: number, rx: number, ry: number): string => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${c(1)}" stroke-width="0.8"/>`;
    return svg(
      rect(0, 0, W, H, c(0)) +
        [1, 2, 3, 4].map((k) => line(44 + k * 14, 90, 60 + k * 14, 78, c(2), 0.6)).join("") + line(49.3, 86, 105.3, 86, c(2), 0.6) + line(54.6, 82, 110.6, 82, c(2), 0.6) +
        E("M60 14V78H116", c(2), 1, dash) + E("M44 90L60 78", c(2), 1, dash) +
        E("M44 26H100V90H44Z", c(1), 1.1) + E("M60 14H116V78", c(1), 1.1) + E("M44 26L60 14M100 26L116 14M100 90L116 78", c(1), 1.1) +
        [50, 87].map((x) => [32, 46, 60, 74].map((y) => rect(x, y, 8, 8, "none", `stroke="${c(2)}" stroke-width="0.9"`)).join("")).join("") +
        line(66, 26, 66, 90, c(2), 0.8) + line(78, 26, 78, 90, c(2), 0.8) + line(72, 26, 72, 56, c(1), 0.8) + rect(67, 56, 10, 14, "none", `stroke="${c(4)}" stroke-width="1"`) +
        [[44, 26], [100, 26], [44, 90], [100, 90], [60, 14], [116, 14], [116, 78]].map(([x, y]) => sq(x!, y!)).join("") +
        circ(132, 24, 10, "none", `stroke="${c(1)}" stroke-width="0.8"`) + el(132, 24, 10, 3.5) + el(132, 24, 3.5, 10) +
        line(14, 88, 30, 88, c(4), 1) + line(14, 88, 14, 72, c(1), 1) + line(14, 88, 22, 82, c(3), 1) +
        mono(31, 90, "X", c(4), 5) + mono(11, 70, "Y", c(1), 5) + mono(23, 81, "Z", c(3), 5) + mono(8, 10, "VERTS 16", c(2), 5),
    );
  },
  topographic: (c) => {
    const blob = (cx: number, cy: number, rx: number, ry: number, k: number): string => {
      const pts: Pt[] = [];
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const m = 1 + 0.12 * Math.sin(3 * a + k * 0.7) + 0.07 * Math.sin(5 * a - k);
        pts.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
      }
      return dOf(pts);
    };
    const contours = Array.from({ length: 9 }, (_, i) => i + 1).map((k) => stroke(blob(80, 58, 9 * k, 5.5 * k, k), c(1), k % 3 === 0 ? 1.2 : 0.6, `stroke-linejoin="round" opacity="${k % 3 === 0 ? 0.9 : 0.5}"`)).join("");
    const look = lookOf({ bg: c(0), wall: c(0), win: c(0), cab: c(2), line: c(2), sun: "none", ground: "none", sw: 1.2, rx: 0, paintBg: false });
    return svg(
      rect(0, 0, W, H, c(0)) + path(blob(140, 70, 14, 9, 2), c(4), 'opacity="0.3"') + path(blob(22, 78, 14, 8, 5), c(3), 'opacity="0.45"') + contours +
        stroke("M0 30 C30 40 20 60 46 68 S70 90 58 100", c(3), 1.6, 'stroke-linecap="round"') +
        g(tower(look), 'opacity="0.95"') +
        circ(132, 22, 9, c(0), `stroke="${c(1)}" stroke-width="0.8"`) + poly([[132, 14], [134, 22], [132, 30], [130, 22]], c(2)) + mono(130.2, 12.6, "N", c(1), 5) + mono(138, 94, "428m", c(1), 5),
    );
  },
  "star-map": (c) => {
    const bg: Pt[] = [[10, 12], [24, 30], [38, 8], [18, 60], [30, 86], [12, 92], [46, 70], [60, 8], [66, 96], [92, 6], [100, 98], [120, 50], [146, 10], [152, 40], [150, 78], [136, 92], [118, 78], [44, 44], [8, 40], [114, 8], [90, 96], [30, 14]];
    const stars = bg.map(([x, y], i) => circ(x, y, i % 4 === 0 ? 1 : 0.6, c(1), 'opacity="0.8"')).join("");
    const win: Pt[] = [];
    for (const y of [30, 44, 58, 72]) for (const x of [62, 98]) win.push([x, y]);
    const lines =
      stroke("M52 20H108V90H52Z", c(3), 0.8) + stroke("M80 20V54M80 61V90", c(3), 0.8) +
      [62, 98].map((x) => line(x, 30, x, 72, c(3), 0.5, 'opacity="0.7"')).join("") + line(62, 30, 98, 72, c(3), 0.3, 'opacity="0.5"');
    const ticks = Array.from({ length: 24 }, (_, i) => {
      const a = (i * 15 * Math.PI) / 180;
      return line(80 + Math.cos(a) * 48, 50 + Math.sin(a) * 48, 80 + Math.cos(a) * 51, 50 + Math.sin(a) * 51, c(3), 0.5);
    }).join("");
    return svg(
      rect(0, 0, W, H, c(0)) + `<ellipse cx="80" cy="50" rx="95" ry="14" transform="rotate(-25 80 50)" fill="${c(4)}" opacity="0.28" filter="url(#sm-b)"/>` +
        stars + circ(80, 50, 48, "none", `stroke="${c(3)}" stroke-width="0.5" stroke-dasharray="2 2"`) + ticks + lines +
        win.map(([x, y]) => circ(x!, y!, 1.2, c(2))).join("") + [[52, 20], [108, 20], [52, 90], [108, 90], [80, 20], [80, 61]].map(([x, y]) => circ(x!, y!, 2, c(1))).join("") +
        circ(128, 21, 12, "none", `stroke="${c(2)}" stroke-width="0.5" opacity="0.5"`) + star(128, 21, 9, c(2)) + mono(8, 96, "LIFT  ALT 90", c(3), 4),
      blur("sm-b", 4),
    );
  },
  "holo-foil": (c) => {
    const grad = `<linearGradient id="hf-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c(1)}"/><stop offset="0.33" stop-color="${c(2)}"/><stop offset="0.66" stop-color="${c(3)}"/><stop offset="1" stop-color="${c(1)}"/></linearGradient>`;
    const look = lookOf({ bg: c(0), wall: "url(#hf-g)", win: c(0), cab: c(4), line: c(4), sun: "url(#hf-g)", ground: "url(#hf-g)", rx: 3, sw: 0.8, paintBg: false });
    return svg(
      rect(0, 0, W, H, c(0)) + rect(-20, -20, 200, 140, "url(#hf-g)", 'opacity="0.28"') + tower(look) +
        poly([[30, 100], [70, 100], [130, 0], [90, 0]], c(4), 'opacity="0.2"') +
        rect(4, 4, 152, 92, "none", `stroke="${c(4)}" stroke-width="1" stroke-opacity="0.6" rx="8"`) +
        star(40, 30, 6, c(4)) + star(118, 62, 5, c(4)) + star(70, 12, 3, c(4)) + star(144, 84, 4, c(4)),
      grad,
    );
  },
  "gradient-mesh": (c) => {
    const blobs: Array<[number, number, number]> = [[20, 16, 1], [80, 8, 2], [142, 18, 3], [14, 54, 3], [78, 52, 1], [146, 56, 2], [22, 92, 2], [84, 96, 3], [140, 94, 1]];
    const look = lookOf({ bg: c(0), wall: c(4), win: c(0), cab: c(1), line: c(4), sun: "none", ground: c(4), rx: 6, paintBg: false });
    return svg(
      rect(0, 0, W, H, c(0)) + g(blobs.map(([x, y, k]) => circ(x, y, 36, c(k))).join(""), 'filter="url(#gm-b)"') +
        circ(128, 21, 10, c(0), 'fill-opacity="0.85"') + tower(look),
      blur("gm-b", 14),
    );
  },
  "grain-gradient": (c) => {
    const look = lookOf({ bg: c(3), wall: c(3), win: c(4), cab: c(2), line: c(3), sun: "none", ground: c(3), rx: 1, paintBg: false });
    const rad = `<radialGradient id="gg-s"><stop offset="0" stop-color="${c(4)}"/><stop offset="1" stop-color="${c(4)}" stop-opacity="0"/></radialGradient>`;
    const noise = `<filter id="gg-n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/></filter>`;
    return svg(
      rect(0, 0, W, H, "url(#gg-sky)") + circ(128, 60, 34, "url(#gg-s)") + circ(128, 60, 10, c(4), 'fill-opacity="0.9"') + tower(look) +
        rect(0, 0, W, H, "#ffffff", 'filter="url(#gg-n)" opacity="0.35" style="mix-blend-mode:overlay"'),
      lin("gg-sky", [[0, c(3)], [0.45, c(2)], [0.75, c(1)], [1, c(0)]]) + rad + noise,
    );
  },
  "win95-ui": (c) => {
    const bevel = (x: number, y: number, w: number, h: number, fill: string, sunk = false): string =>
      rect(x, y, w, h, fill) + line(x, y + 0.5, x + w, y + 0.5, sunk ? c(4) : c(3), 1) + line(x + 0.5, y, x + 0.5, y + h, sunk ? c(4) : c(3), 1) +
      line(x, y + h - 0.5, x + w, y + h - 0.5, sunk ? c(3) : c(4), 1) + line(x + w - 0.5, y, x + w - 0.5, y + h, sunk ? c(3) : c(4), 1);
    const look = lookOf({ bg: c(3), wall: c(1), win: c(0), cab: c(2), line: c(4), sun: c(2), ground: c(4), rx: 0, paintBg: true });
    return svg(
      rect(0, 0, W, H, c(0)) + rect(3, 8, 8, 8, c(3), `stroke="${c(2)}" stroke-width="1"`) +
        bevel(14, 4, 132, 84, c(1)) + rect(17, 7, 126, 9, "url(#w9-t)") + mono(20, 14, "TOWER.EXE", c(3), 5) +
        [0, 1, 2].map((i) => bevel(127 + i * 5.6, 8.5, 5, 6.5, c(1))).join("") +
        bevel(16.5, 17.5, 127, 69, c(3), true) + g(scl(tower(look), 0.68, 25, 18), 'clip-path="url(#w9-c)"') +
        bevel(0, 90, W, 10, c(1)) + bevel(2, 91.5, 24, 7, c(1)) + mono(5, 97, "Start", ink(c(1)), 4.5) + bevel(136, 91.5, 22, 7, c(1), true),
      lin("w9-t", [[0, c(2)], [1, "#1084d0"]], false) + `<clipPath id="w9-c"><rect x="17" y="18" width="126" height="68"/></clipPath>`,
    );
  },
  "ascii-art": (c) => {
    const rows = 18;
    const wall: string[] = [];
    const edge: string[] = [];
    const glass: string[] = [];
    const sunL: string[] = [];
    const dots: string[] = [];
    const ground: string[] = [];
    for (let r = 0; r < rows; r++) {
      const w = Array(40).fill(" ") as string[];
      const e = Array(40).fill(" ") as string[];
      const o = Array(40).fill(" ") as string[];
      const s = Array(40).fill(" ") as string[];
      const d = Array(40).fill(" ") as string[];
      for (let cl = 0; cl < 40; cl++) {
        const inTower = cl >= 13 && cl <= 26 && r >= 3 && r <= 15;
        if (inTower) {
          if (cl === 13 || cl === 26 || r === 3) e[cl] = r === 3 ? "=" : "|";
          else if (cl >= 18 && cl <= 21) {
            if (cl === 18 || cl === 21) e[cl] = "|";
            else if (r >= 9 && r <= 11) e[cl] = "H";
            else if (r <= 8) e[cl] = "!";
          } else if ((cl === 15 || cl === 16 || cl === 23 || cl === 24) && [4, 6, 9, 11].includes(r)) o[cl] = "O";
          else w[cl] = "#";
        } else if (r < 16 && (cl * 3 + r * 7) % 11 === 0) d[cl] = ".";
        if ((r === 1 && cl >= 31 && cl <= 32) || (r === 2 && cl >= 30 && cl <= 33) || (r === 3 && cl >= 31 && cl <= 32)) s[cl] = "@";
      }
      wall.push(w.join(""));
      edge.push(e.join(""));
      glass.push(o.join(""));
      sunL.push(s.join(""));
      dots.push(d.join(""));
      ground.push(r >= 16 ? "=".repeat(40) : " ".repeat(40));
    }
    const layer = (list: string[], col: string): string =>
      list.map((s, r) => (s.trim() ? mono(0, 6 + r * 5.4, s, col, 5.5, 'textLength="160" lengthAdjust="spacing"') : "")).join("");
    return svg(
      rect(0, 0, W, H, c(0)) + layer(dots, c(3)) + layer(ground, c(2)) + layer(wall, c(2)) + layer(edge, c(1)) + layer(glass, c(4)) + layer(sunL, c(4)) + rect(150, 92, 3, 5, c(1)),
    );
  },
  "led-dot-matrix": (c) => {
    const lit: string[] = [];
    const dot = (cl: number, r: number, col: string): void => {
      lit.push(circ(cl * 5 + 2.5, r * 5 + 2.5, 1.7, col));
    };
    for (let r = 4; r <= 17; r++) for (let cl = 11; cl <= 21; cl++) if (cl === 11 || cl === 21 || r === 4 || r === 17) dot(cl, r, c(1));
    for (const r0 of [5, 8, 11, 14]) for (const cl of [12, 13, 18, 19]) for (const dr of [0, 1]) dot(cl, r0 + dr, c(2));
    for (let r = 5; r <= 10; r++) for (const cl of [15, 16]) dot(cl, r, c(4));
    for (let r = 11; r <= 13; r++) for (const cl of [15, 16]) dot(cl, r, c(2));
    for (let r = 1; r <= 7; r++) for (let cl = 22; cl <= 28; cl++) if (Math.hypot(cl - 25, r - 4) <= 2.2) dot(cl, r, c(2));
    for (let cl = 0; cl < 32; cl++) for (const r of [18, 19]) dot(cl, r, c(1));
    return svg(
      rect(0, 0, W, H, c(0)) + rect(0, 0, W, H, "url(#led-d)") + g(lit.join(""), 'filter="url(#led-g)"'),
      `<pattern id="led-d" width="5" height="5" patternUnits="userSpaceOnUse">${circ(2.5, 2.5, 1.6, c(3))}</pattern>` + glow("led-g", 1.2),
    );
  },
  "sticker-die-cut": (c) => {
    const look = lookOf({ bg: c(4), wall: c(1), win: c(4), cab: c(2), line: c(2), sun: c(1), ground: c(3), rx: 6 });
    const bordered = (inner: string): string => g(inner, 'stroke="#ffffff" stroke-width="4" stroke-linejoin="round"');
    return svg(
      rect(0, 0, W, H, c(0)) + g(rect(9, 5, 142, 92, "#ffffff", 'rx="16"'), 'filter="url(#sd-s)"') +
        g(tower(look), 'clip-path="url(#sd-c)"') +
        bordered(star(18, 20, 9, c(2))) + star(18, 20, 9, c(2)) + bordered(heart(138, 14, 5, c(1))) + heart(138, 14, 5, c(1)) +
        poly([[151, 70], [151, 98], [124, 98]], c(0)) + g(poly([[151, 70], [124, 98], [136, 78]], "#ffffff"), 'filter="url(#sd-s)"') + line(151, 70, 124, 98, c(3), 0.5, 'opacity="0.5"'),
      shadow("sd-s", 1.5, 2.5, 1.6, "#000000", 0.3) + `<clipPath id="sd-c"><rect x="13" y="9" width="134" height="85" rx="12"/></clipPath>`,
    );
  },
  "torn-paper-collage": (c) => {
    const sh = 'filter="url(#tp-s)"';
    const piece = (pts: readonly Pt[], fill: string): string => poly(pts, fill);
    const sun: Pt[] = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      const r = 9 + JAG[i % JAG.length]! * 0.8;
      return [128 + Math.cos(a) * r, 21 + Math.sin(a) * r] as Pt;
    });
    const stripes = Array.from({ length: 4 }, (_, i) => line(0, 2 + i * 2, 16, 2 + i * 2, "#ffffff", 0.6, 'opacity="0.6"')).join("");
    return svg(
      rect(0, 0, W, H, c(0)) +
        g(piece([...jag(0, 62, 160, 56, 14, 1.4), [160, 100], [0, 100]], c(2)), sh) +
        g(piece([...jag(0, 82, 160, 86, 16, 1.2), [160, 100], [0, 100]], c(1)), sh) +
        g(piece(sun, c(1)), sh) +
        g(rot(rect(8, 10, 32, 24, "#f7f1e1") + [16, 21, 26].map((y) => line(12, y, 36, y, c(4), 0.8, 'opacity="0.5"')).join("") + mono(11, 15, "NEWS", c(4), 5), -6, 24, 22), sh) +
        g(piece([...jag(52, 20, 108, 23, 8, 1.2), [108, 90], [52, 90]], c(3)), sh) +
        g(piece([...jag(74, 24, 86, 22, 4, 0.8), [86, 90], [74, 90]], c(4)), sh) +
        [58, 94].map((x) => [28, 42, 56, 70].map((y, i) => g(rot(rect(x, y, 8, 8, c(0)), i % 2 ? 3 : -3, x + 4, y + 4), sh)).join("")).join("") +
        g(rot(rect(75, 56, 10, 13, c(1)), 2, 80, 62), sh) +
        rot(g(rect(0, 0, 16, 8, "#ffffff", 'opacity="0.55"') + stripes, 'transform="translate(44 12)"'), -20, 52, 16),
      shadow("tp-s", 1, 1.5, 0.8, "#000000", 0.45),
    );
  },
  "polaroid-tape": (c) => {
    const look = lookOf({ bg: c(4), wall: c(0), win: c(2), cab: c(3), line: c(2), sun: c(3), ground: c(2), rx: 1, sw: 0.8 });
    const planks = Array.from({ length: 14 }, (_, i) => line(0, 3 + i * 7, W, 3 + i * 7, c(2), 0.5, 'opacity="0.07"')).join("");
    const tape = (x: number, y: number, a: number): string => rot(rect(x, y, 24, 8, c(3), 'opacity="0.75"') + line(x + 6, y, x + 6, y + 8, "#ffffff", 0.8, 'opacity="0.5"') + line(x + 12, y, x + 12, y + 8, "#ffffff", 0.8, 'opacity="0.5"') + line(x + 18, y, x + 18, y + 8, "#ffffff", 0.8, 'opacity="0.5"'), a, x + 12, y + 4);
    return svg(
      rect(0, 0, W, H, c(0)) + planks +
        g(rot(rect(70, 8, 66, 80, c(1)) + rect(75, 13, 56, 52, c(4), 'opacity="0.5"'), 8, 103, 48), 'filter="url(#pt-s)"') +
        g(rot(rect(34, 6, 92, 90, c(1), `stroke="${c(2)}" stroke-opacity="0.3" stroke-width="0.4"`), -4, 80, 52), 'filter="url(#pt-s)"') +
        rot(g(tower(look), 'clip-path="url(#pt-p)" transform="translate(29 11) scale(0.64)"') + rect(39, 11, 82, 64, c(0), 'opacity="0.14"') + rect(39, 11, 82, 64, "none", `stroke="${c(2)}" stroke-opacity="0.35" stroke-width="0.5"`) +
          `<text x="48" y="88" fill="${c(2)}" font-size="8" font-family="cursive" font-style="italic" font-weight="700">lift no.7</text>`, -4, 80, 52) +
        tape(22, 4, -35) + tape(112, 2, 30),
      shadow("pt-s", 1, 2, 1.6, "#000000", 0.35) + `<clipPath id="pt-p"><rect x="15.6" y="0" width="128.1" height="100"/></clipPath>`,
    );
  },
  "sticky-note": (c) => {
    const small = (x: number, y: number, s: number, fill: string, a: number): string =>
      g(rot(rect(x, y, s, s, fill) + stroke(`M${x + 4} ${y + 9}q4 -3 8 0t8 0`, c(4), 1, 'stroke-opacity="0.6" stroke-linecap="round"') + line(x + 4, y + 15, x + s - 5, y + 15, c(4), 1, 'stroke-opacity="0.5" stroke-linecap="round"'), a, x + s / 2, y + s / 2), 'filter="url(#sn-s)"');
    const look = lookOf({ bg: c(0), wall: "none", win: "none", cab: "none", line: c(4), sun: c(1), ground: "none", sw: 1.4, fill: false, rx: 2, paintBg: false });
    return svg(
      rect(0, 0, W, H, c(4)) + small(6, 56, 28, c(1), 8) + small(128, 8, 26, c(2), -7) + small(126, 56, 28, c(3), 5) +
        g(
          rot(
            rect(32, 10, 96, 76, c(0)) + poly([[128, 66], [128, 86], [108, 86]], "#000000", 'opacity="0.12"') + poly([[128, 66], [108, 86], [118, 72]], c(0)) +
              g(tower(look) + rect(76.5, 55.5, 10, 14, c(1), 'opacity="0.7"'), 'transform="translate(33.5 15) scale(0.58)" stroke-linecap="round" stroke-linejoin="round"'),
            -2,
            80,
            48,
          ),
          'filter="url(#sn-s)"',
        ) +
        circ(80, 14, 3.2, c(1)) + circ(79, 13, 1, "#ffffff", 'opacity="0.6"'),
      shadow("sn-s", 1, 2, 1.2, "#000000", 0.4),
    );
  },
  "mono-line": (c) => {
    const look = lookOf({ bg: c(0), wall: "none", win: "none", cab: "none", line: c(1), sun: c(1), ground: "none", sw: 3, fill: false, rx: 5, paintBg: false });
    const plus = (x: number, y: number): string => stroke(`M${x - 3} ${y}H${x + 3}M${x} ${y - 3}V${y + 3}`, c(4), 2);
    return svg(
      rect(0, 0, W, H, c(0)) + rect(30, 10, 100, 84, c(3), 'rx="18"') + circ(132, 25, 9, c(2)) + rect(79, 58, 10, 14, c(2), 'rx="3"') +
        tower(look) + plus(18, 20) + plus(144, 76) + plus(22, 78) + circ(28, 46, 3, "none", `stroke="${c(2)}" stroke-width="2"`),
      "",
      'stroke-linejoin="round" stroke-linecap="round"',
    );
  },
  "kawaii-pastel": (c) => {
    const look = lookOf({ bg: c(0), wall: c(2), win: c(3), cab: c(1), line: c(4), sun: c(3), ground: c(1), rx: 12, sw: 1.2, paintBg: false });
    const face = (x: number, y: number, s: number): string =>
      circ(x - 2.5 * s, y, 0.9 * s, c(4)) + circ(x + 2.5 * s, y, 0.9 * s, c(4)) + stroke(`M${n(x - 1.6 * s)} ${n(y + 2.4 * s)}Q${n(x)} ${n(y + 4.4 * s)} ${n(x + 1.6 * s)} ${n(y + 2.4 * s)}`, c(4), 0.8, 'stroke-linecap="round"') +
      `<ellipse cx="${n(x - 4.4 * s)}" cy="${n(y + 2 * s)}" rx="${n(1.4 * s)}" ry="${n(0.9 * s)}" fill="${c(1)}"/><ellipse cx="${n(x + 4.4 * s)}" cy="${n(y + 2 * s)}" rx="${n(1.4 * s)}" ry="${n(0.9 * s)}" fill="${c(1)}"/>`;
    const cloud = (x: number, y: number): string => circ(x, y, 6, "#ffffff") + circ(x + 8, y - 2, 8, "#ffffff") + circ(x + 17, y, 6, "#ffffff") + face(x + 8, y, 1);
    return svg(
      rect(0, 0, W, H, c(0)) + rect(0, 0, W, H, "url(#kw-d)", 'opacity="0.5"') + cloud(8, 26) + cloud(112, 56) + tower(look) +
        face(128, 20.5, 1.1) + face(80, 61, 0.9) + heart(30, 56, 4, "#ff7a9e") + heart(142, 40, 3, "#ff7a9e") + star(40, 14, 5, c(3)) + star(150, 90, 4, c(3)) + star(20, 84, 3, c(3)),
      `<pattern id="kw-d" width="12" height="12" patternUnits="userSpaceOnUse">${circ(3, 3, 1.8, c(1))}${circ(9, 9, 1.8, c(1))}</pattern>`,
    );
  },
  "steampunk-brass": (c) => {
    const look = lookOf({ bg: c(0), wall: c(1), win: c(1), cab: c(3), line: c(2), sun: "none", ground: c(2), rx: 0, sw: 0.9, paintBg: false });
    const ports = [58, 94].map((x) => [26, 40, 54, 68].map((y) => circ(x + 4, y + 4, 5.4, c(3), `stroke="${c(2)}" stroke-width="0.8"`) + circ(x + 4, y + 4, 3.6, c(4))).join("")).join("");
    const rivets = [[55, 23], [105, 23], [55, 87], [105, 87]].map(([x, y]) => circ(x!, y!, 1.1, c(3))).join("");
    const ticks = Array.from({ length: 7 }, (_, i) => {
      const a = ((200 + i * 23) * Math.PI) / 180;
      return line(128 + Math.cos(a) * 6.4, 21 + Math.sin(a) * 6.4, 128 + Math.cos(a) * 8, 21 + Math.sin(a) * 8, c(3), 0.7);
    }).join("");
    return svg(
      rect(0, 0, W, H, c(0)) + gear(28, 70, 26, 12, c(2), c(1)) + gear(132, 72, 20, 10, c(2), c(1)) + gear(26, 24, 12, 8, c(1), c(2)) +
        tower(look) + ports + rivets +
        circ(128, 21, 10, c(3), `stroke="${c(2)}" stroke-width="1.2"`) + circ(128, 21, 8, c(0)) + ticks + line(128, 21, 132, 16, c(1), 1) + circ(128, 21, 1.4, c(3)) +
        stroke("M108 34H122V46H142", c(2), 3.2, 'stroke-linejoin="round"') + stroke("M108 34H122V46H142", c(3), 0.8, 'stroke-linejoin="round"') + circ(122, 40, 2.4, c(1)) +
        circ(145, 40, 3, c(3), 'opacity="0.4"') + circ(150, 34, 4, c(3), 'opacity="0.3"'),
    );
  },
  "art-nouveau": (c) => {
    const leaf = (x: number, y: number, a: number): string => path("M0 0Q4 -6 8 0Q4 6 0 0Z", c(1), `transform="translate(${x} ${y}) rotate(${a})"`);
    const vine =
      stroke("M10 100C2 76 28 66 18 44S34 18 24 0", c(1), 2.2, 'stroke-linecap="round"') + leaf(14, 72, -50) + leaf(22, 56, 20) + leaf(22, 34, -40) + leaf(26, 16, 10) + circ(24, 4, 2.6, c(3));
    const wins = [58, 94].map((x) => [38, 50, 62, 74].map((y) => path(`M${x} ${y + 9}V${y + 3}Q${x + 4} ${y - 3} ${x + 8} ${y + 3}V${y + 9}Z`, c(0), `stroke="${c(4)}" stroke-width="0.8"`)).join("")).join("");
    const petals = Array.from({ length: 8 }, (_, i) => `<ellipse cx="128" cy="14" rx="2.6" ry="5" fill="${c(3)}" opacity="0.9" transform="rotate(${i * 45} 128 21)"/>`).join("");
    return svg(
      rect(0, 0, W, H, c(0)) + vine + g(vine, 'transform="translate(160 0) scale(-1 1)"') +
        path("M0 90Q20 84 40 90T80 90T120 90T160 90V100H0Z", c(1)) +
        petals + circ(128, 21, 3, c(2)) +
        path("M52 90V36Q52 26 80 12Q108 26 108 36V90Z", c(2), `stroke="${c(4)}" stroke-width="1.4" stroke-linejoin="round"`) + wins +
        path("M75 90V30Q80 22 85 30V90Z", c(3), `fill-opacity="0.5" stroke="${c(4)}" stroke-width="0.8"`) + line(80, 30, 80, 56, c(4), 1) + rect(76, 56, 8, 12, c(3), 'rx="4"') +
        rect(3, 3, 154, 94, "none", `stroke="${c(4)}" stroke-width="1.2" rx="6"`) + rect(6, 6, 148, 88, "none", `stroke="${c(2)}" stroke-width="0.6" rx="4"`),
    );
  },
  constructivism: (c) => {
    const look = lookOf({ bg: c(1), wall: c(2), win: c(1), cab: c(0), line: c(2), sun: c(0), ground: c(2), rx: 0, sunSquare: true, paintBg: false });
    return svg(
      rect(0, 0, W, H, c(1)) + circ(44, 46, 34, c(0)) + poly([[0, 70], [160, 30], [160, 44], [0, 84]], c(2)) +
        rot(tower(look), -8, 80, 55) +
        poly([[10, 12], [44, 6], [44, 24], [10, 20]], c(2)) + poly([[118, 62], [154, 72], [118, 82]], c(4)) +
        rot(rect(104, 84, 48, 6, c(2)) + rect(104, 92, 30, 3, c(3)), -8, 128, 90) + line(0, 96, 160, 60, c(3), 0.6),
    );
  },
  "psychedelic-60s": (c) => {
    const rings: string[] = [];
    for (let i = 0; i < 11; i++) rings.push(circ(80, 50, 92 - 9 * i, c(1 + (i % 4))));
    const look = lookOf({ bg: c(0), wall: c(0), win: c(2), cab: c(1), line: c(2), sun: c(2), ground: c(0), rx: 4, sw: 1.6, paintBg: false });
    const warp = (id: string, f: number, scale: number, seed: number): string =>
      `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="turbulence" baseFrequency="${f}" numOctaves="1" seed="${seed}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    return svg(
      rect(0, 0, W, H, c(0)) + g(rings.join(""), 'filter="url(#ps-w)"') + g(tower(look), 'filter="url(#ps-v)"'),
      warp("ps-w", 0.018, 9, 3) + warp("ps-v", 0.03, 4, 5),
    );
  },
};
