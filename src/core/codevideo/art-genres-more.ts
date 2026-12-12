// Extra genres illustrations (see art.ts). One explicit drawing per id; no hashing, no randomness.
// Each genre is drawn as a scene or icon of its own topic, coloured only from the item's swatch via c(i).
import { rect, circ, line, path, stroke, poly, text, mono, g, star, ink, svg, lin, n, W, H, type Art } from "./art-kit.js";

type Pt = ReadonlyArray<readonly [number, number]>;
const bg = (col: string): string => rect(0, 0, W, H, col);
const rot = (a: number, cx: number, cy: number): string => `transform="rotate(${a} ${cx} ${cy})"`;
const bars = (xs: Pt, base: number, col: string, w: number, extra = ""): string => xs.map(([x, h]) => rect(x, base - h / 2, w, h, col, `rx="${n(w / 2)}"${extra ? ` ${extra}` : ""}`)).join("");

export const GENRE_ART_MORE: Record<string, Art> = {
  // microphone in the middle, sound waves of different heights on both sides, caption bars below
  "podcast-audiogram": (c) => {
    const left: Pt = [[10, 10], [17, 22], [24, 34], [31, 18], [38, 40], [45, 26], [52, 12]];
    const right: Pt = [[108, 12], [115, 28], [122, 40], [129, 20], [136, 34], [143, 22], [150, 10]];
    return svg(
      bg(c(0)) +
        bars(left, 44, c(2), 4) +
        bars(right, 44, c(2), 4) +
        rect(70, 14, 20, 34, c(1), 'rx="10"') +
        [22, 28, 34, 40].map((y) => line(72, y, 88, y, c(0), 1, 'opacity="0.6"')).join("") +
        stroke("M62 40 Q62 62 80 62 Q98 62 98 40", c(3), 2.2, 'stroke-linecap="round"') +
        line(80, 62, 80, 72, c(3), 2.2) +
        line(68, 72, 92, 72, c(3), 2.6, 'stroke-linecap="round"') +
        rect(24, 82, 112, 5, c(4), 'rx="2.5" opacity="0.9"') +
        rect(44, 91, 72, 4, c(4), 'rx="2" opacity="0.5"'),
    );
  },

  // open cardboard box with tape, the product rising out of it and sparkles
  unboxing: (c) =>
    svg(
      bg(c(0)) +
        rect(64, 16, 32, 44, c(3), 'rx="6"') +
        rect(70, 22, 20, 8, c(0), 'rx="2" opacity="0.5"') +
        circ(80, 42, 5, c(0), 'opacity="0.5"') +
        poly([[44, 52], [34, 34], [80, 36], [80, 52]], c(1), 'opacity="0.85"') +
        poly([[116, 52], [126, 34], [80, 36], [80, 52]], c(1), 'opacity="0.7"') +
        rect(44, 52, 72, 38, c(1)) +
        rect(76, 52, 8, 38, c(2)) +
        line(44, 52, 116, 52, c(4), 1.5) +
        star(48, 20, 7, c(2)) +
        star(114, 22, 6, c(3)) +
        star(100, 8, 4, c(4)) +
        star(30, 54, 4, c(3)),
    ),

  // split frame: messy grey half on the left, tidy ticked half on the right, slider with handle
  "before-after": (c) => {
    const mess = ["M8 24 L30 18 L22 34 L50 28", "M10 50 L40 44 L28 62 L66 54", "M12 76 L36 70 L30 86 L62 80"].map((d) => stroke(d, c(1), 2, 'stroke-linecap="round" stroke-linejoin="round"')).join("");
    const tidy = [22, 42, 62].map((y) => rect(92, y, 56, 8, c(3), 'rx="4" opacity="0.9"') + poly([[86, y + 1], [89, y + 7], [91, y + 1]], c(4))).join("");
    return svg(
      rect(0, 0, 80, H, c(0)) +
        rect(80, 0, 80, H, c(2), 'opacity="0.35"') +
        rect(0, 0, 80, H, c(1), 'opacity="0.18"') +
        mess +
        tidy +
        text(8, 94, "BEFORE", c(1), 7) +
        text(100, 94, "AFTER", c(2), 7) +
        line(80, 0, 80, H, c(3), 2) +
        circ(80, 50, 8, c(3)) +
        poly([[75, 50], [79, 46], [79, 54]], c(0)) +
        poly([[85, 50], [81, 46], [81, 54]], c(0)),
    );
  },

  // frying pan seen from above with tomato, broccoli, carrot slices and an egg; steam above
  "recipe-cooking": (c) =>
    svg(
      bg(c(0)) +
        rect(104, 52, 46, 8, c(4), 'rx="4"') +
        circ(78, 56, 34, c(4)) +
        circ(78, 56, 29, c(4), 'opacity="0.55" stroke="#ffffff" stroke-opacity="0.25" stroke-width="1"') +
        circ(64, 50, 9, c(1)) +
        stroke("M60 44 L64 40 L68 44", c(2), 2) +
        circ(88, 44, 6, c(2)) +
        circ(95, 49, 5, c(2)) +
        circ(86, 52, 5, c(2)) +
        rect(86, 54, 3, 8, c(2)) +
        circ(60, 68, 5, c(3)) +
        circ(72, 72, 5, c(3)) +
        circ(98, 68, 5, c(3)) +
        circ(80, 62, 8, "#ffffff", 'opacity="0.95"') +
        circ(80, 62, 4, c(3)) +
        stroke("M58 22 Q52 14 58 8 M78 24 Q72 16 78 10 M98 22 Q92 14 98 8", c(4), 2, 'stroke-linecap="round" opacity="0.5"'),
    ),

  // suitcase, location pin on mountains, dashed route and a plane under the sun
  "travel-vlog": (c) =>
    svg(
      bg(c(0)) +
        circ(130, 22, 9, c(2)) +
        poly([[0, 80], [32, 44], [58, 70], [86, 36], [122, 76], [160, 52], [160, 100], [0, 100]], c(4), 'opacity="0.85"') +
        poly([[86, 36], [78, 48], [86, 44], [92, 48]], "#ffffff", 'opacity="0.9"') +
        rect(0, 82, W, 18, c(1)) +
        stroke("M34 84 Q60 56 94 70 T126 42", c(3), 2, 'stroke-dasharray="4 3"') +
        path("M126 22 a9 9 0 0 1 9 9 c0 8 -9 18 -9 18 s-9 -10 -9 -18 a9 9 0 0 1 9 -9z", c(3)) +
        circ(126, 31, 3.4, c(0)) +
        poly([[30, 20], [48, 26], [30, 32], [34, 26]], "#ffffff") +
        rect(14, 62, 32, 24, c(3), 'rx="3"') +
        stroke("M24 62 V57 H36 V62", c(4), 2) +
        rect(18, 62, 3, 24, c(4), 'opacity="0.6"') +
        rect(39, 62, 3, 24, c(4), 'opacity="0.6"'),
    ),

  // barbell/dumbbell with plates, rep counter and a progress bar
  "fitness-workout": (c) =>
    svg(
      bg(c(0)) +
        rect(32, 46, 96, 8, c(3)) +
        rect(26, 30, 10, 40, c(1), 'rx="3"') +
        rect(36, 36, 8, 28, c(1), 'rx="2" opacity="0.8"') +
        rect(124, 30, 10, 40, c(1), 'rx="3"') +
        rect(116, 36, 8, 28, c(1), 'rx="2" opacity="0.8"') +
        rect(66, 44, 28, 12, c(4), 'rx="3" opacity="0.9"') +
        [70, 75, 80, 85, 90].map((x) => line(x, 45, x, 55, c(0), 1)).join("") +
        text(60, 20, "x12", c(2), 16) +
        poly([[130, 10], [140, 10], [134, 20], [142, 20], [128, 34], [132, 24], [126, 24]], c(1)) +
        rect(14, 82, 132, 7, c(3), 'rx="3.5"') +
        rect(14, 82, 84, 7, c(2), 'rx="3.5"'),
    ),

  // game pad with d-pad, four buttons, two sticks, a health bar and a score star
  "game-trailer": (c) =>
    svg(
      bg(c(0)) +
        rect(10, 10, 60, 7, c(3), 'rx="3.5" opacity="0.35"') +
        rect(10, 10, 40, 7, c(3), 'rx="3.5"') +
        star(138, 14, 8, c(4)) +
        circ(44, 66, 15, c(1)) +
        circ(116, 66, 15, c(1)) +
        rect(36, 36, 88, 34, c(1), 'rx="16"') +
        rect(44, 53, 18, 6, c(0)) +
        rect(50, 47, 6, 18, c(0)) +
        circ(108, 46, 4, c(2)) +
        circ(116, 54, 4, c(3)) +
        circ(100, 54, 4, c(4)) +
        circ(108, 62, 4, c(2), 'opacity="0.7"') +
        circ(70, 64, 5.5, c(0)) +
        circ(90, 64, 5.5, c(0)) +
        circ(70, 64, 2.4, c(1)) +
        circ(90, 64, 2.4, c(1)) +
        rect(48, 29, 20, 6, c(1), 'rx="3"') +
        rect(92, 29, 20, 6, c(1), 'rx="3"') +
        line(0, 90, W, 90, c(2), 1.2, 'opacity="0.6"'),
    ),

  // yellow hard hat, triangle warning sign, green tick circle and a hazard stripe band
  "safety-training": (c) => {
    const stripes = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => poly([[i * 14 - 4, 100], [i * 14 + 3, 100], [i * 14 + 11, 88], [i * 14 + 4, 88]], c(3))).join("");
    return svg(
      bg(c(0)) +
        rect(0, 88, W, 12, c(1)) +
        stripes +
        path("M46 64 A34 34 0 0 1 114 64 Z", c(1), `stroke="${c(3)}" stroke-width="2"`) +
        rect(76, 28, 8, 36, c(1), `stroke="${c(3)}" stroke-width="1.6"`) +
        rect(38, 64, 84, 9, c(1), `rx="4" stroke="${c(3)}" stroke-width="2"`) +
        poly([[22, 6], [40, 38], [4, 38]], c(1), `stroke="${c(3)}" stroke-width="2.4" stroke-linejoin="round"`) +
        rect(20.5, 16, 3, 12, c(3), 'rx="1.5"') +
        circ(22, 32, 2, c(3)) +
        circ(136, 28, 14, c(4)) +
        stroke("M129 28 L134 34 L144 22", "#ffffff", 3.4, 'stroke-linecap="round" stroke-linejoin="round"') +
        circ(136, 66, 10, "none", `stroke="${c(2)}" stroke-width="3"`) +
        line(129, 59, 143, 73, c(2), 3),
    );
  },

  // document with rising bars and trend line, magnifier and a big result number
  "case-study": (c) =>
    svg(
      bg(c(0)) +
        rect(20, 8, 64, 84, "#ffffff", `rx="4" stroke="${c(4)}" stroke-width="1.5"`) +
        rect(20, 8, 64, 12, c(1), 'rx="4"') +
        rect(28, 12, 28, 4, "#ffffff", 'opacity="0.9"') +
        rect(28, 52, 8, 22, c(2)) +
        rect(40, 44, 8, 30, c(2)) +
        rect(52, 36, 8, 38, c(3)) +
        rect(64, 28, 8, 46, c(3)) +
        stroke("M26 62 L44 50 L58 42 L74 30", c(1), 1.8, 'stroke-linecap="round"') +
        line(26, 78, 78, 78, c(4), 1) +
        rect(28, 83, 40, 3, c(4), 'opacity="0.5"') +
        circ(112, 66, 13, "none", `stroke="${c(1)}" stroke-width="4"`) +
        line(121, 76, 134, 90, c(1), 5, 'stroke-linecap="round"') +
        text(94, 34, "+40%", c(3), 16) +
        poly([[96, 42], [110, 42], [103, 50]], c(3), 'transform="rotate(180 103 46)"'),
    ),

  // dark recap card: huge year, three ranked bars with rank medals, confetti
  "year-in-review": (c) => {
    const rows: ReadonlyArray<readonly [number, number, number, string]> = [[46, 112, 2, "1"], [60, 82, 3, "2"], [74, 54, 1, "3"]];
    return svg(
      bg(c(0)) +
        text(14, 36, "2026", c(1), 28) +
        rows.map(([y, w, ci, r]) => rect(32, y, w, 9, c(ci), 'rx="4.5"') + circ(22, y + 4.5, 7, c(4)) + text(19.5, y + 7.5, r, c(0), 8)).join("") +
        star(140, 18, 8, c(2)) +
        star(120, 10, 4, c(3)) +
        circ(146, 40, 3, c(1)) +
        rect(132, 56, 6, 3, c(3), `rx="1" ${rot(30, 135, 57)}`) +
        rect(144, 70, 6, 3, c(2), `rx="1" ${rot(-30, 147, 71)}`) +
        circ(140, 86, 2.5, c(4)),
    );
  },

  // dark code-style window: version pill, list with plus / tilde / dot markers
  "release-notes": (c) => {
    const items: ReadonlyArray<readonly [number, string, string, number]> = [[42, "+", c(2), 84], [56, "~", c(3), 70], [70, "*", c(1), 92]];
    return svg(
      bg(c(0)) +
        rect(12, 8, 136, 84, c(0), `rx="5" stroke="${c(4)}" stroke-opacity="0.5" stroke-width="1.2"`) +
        rect(12, 8, 136, 12, c(4), 'rx="5" opacity="0.14"') +
        circ(20, 14, 2.2, c(3)) +
        circ(27, 14, 2.2, c(2)) +
        circ(34, 14, 2.2, c(1)) +
        rect(20, 26, 36, 11, c(1), 'rx="5.5"') +
        mono(26, 34, "v2.1", c(0), 8) +
        rect(62, 29, 50, 4, c(4), 'rx="2" opacity="0.5"') +
        items.map(([y, mk, col, w]) => mono(22, y + 7, mk, col, 10) + rect(36, y + 1, w, 5, col, 'rx="2.5" opacity="0.75"')).join("") +
        rect(20, 84, 50, 3, c(4), 'rx="1.5" opacity="0.3"'),
    );
  },

  // greeting speech bubble, three checklist rows (two ticked) and a progress bar
  "onboarding-welcome": (c) => {
    const rowsY = [46, 60, 74];
    return svg(
      bg(c(0)) +
        rect(12, 8, 66, 26, c(1), 'rx="11"') +
        poly([[24, 33], [20, 42], [34, 33]], c(1)) +
        text(24, 26, "Hi!", "#ffffff", 14) +
        circ(130, 22, 9, c(3)) +
        circ(130, 19, 3.2, c(0), 'opacity="0.9"') +
        path("M122 31 Q130 22 138 31Z", c(0), 'opacity="0.9"') +
        rowsY.map((y, i) => rect(14, y, 11, 11, i < 2 ? c(2) : "none", `rx="3" stroke="${c(2)}" stroke-width="1.6"`) + (i < 2 ? stroke(`M16.5 ${y + 5.5} L19.5 ${y + 8.5} L23 ${y + 3}`, "#ffffff", 1.8, 'stroke-linecap="round" stroke-linejoin="round"') : "") + rect(32, y + 3, 70 - i * 10, 5, c(4), 'rx="2.5" opacity="0.55"')).join("") +
        rect(14, 90, 132, 5, c(4), 'rx="2.5" opacity="0.18"') +
        rect(14, 90, 88, 5, c(1), 'rx="2.5"'),
    );
  },

  // job card with a person silhouette, role lines, perk badge and apply button
  "recruiting-job": (c) =>
    svg(
      bg(c(0)) +
        rect(18, 10, 124, 80, c(1), `rx="7" stroke="${c(2)}" stroke-width="1.4"`) +
        circ(50, 38, 11, c(4)) +
        path("M30 74 Q50 48 70 74Z", c(4)) +
        rect(80, 22, 50, 6, c(4), 'rx="3"') +
        rect(80, 33, 38, 4, c(2), 'rx="2"') +
        rect(80, 43, 28, 4, c(4), 'rx="2" opacity="0.4"') +
        rect(80, 53, 52, 12, c(3), 'rx="6"') +
        text(88, 62, "HIRING", ink(c(3), c(0), "#ffffff"), 7) +
        rect(80, 71, 52, 11, c(2), 'rx="5.5"') +
        rect(92, 75.5, 28, 2.4, "#ffffff", 'rx="1.2"') +
        star(130, 16, 4, c(3)),
    ),

  // laptop with a speaker in the video call, red LIVE pill and a calendar chip
  "webinar-promo": (c) =>
    svg(
      bg(c(0)) +
        rect(24, 12, 112, 62, c(4), 'rx="5"') +
        rect(30, 18, 100, 50, c(1), 'rx="3" opacity="0.35"') +
        poly([[12, 82], [148, 82], [140, 74], [20, 74]], c(1)) +
        rect(16, 80, 128, 5, c(1), 'rx="2.5"') +
        circ(80, 38, 10, c(3)) +
        path("M62 66 Q80 44 98 66Z", c(3)) +
        rect(36, 22, 28, 10, c(2), 'rx="5"') +
        circ(42, 27, 2.4, "#ffffff") +
        text(47, 30, "LIVE", "#ffffff", 6.5) +
        rect(104, 26, 20, 12, c(3), 'rx="2" opacity="0.7"') +
        rect(104, 42, 20, 12, c(3), 'rx="2" opacity="0.45"') +
        rect(108, 52, 38, 34, "#ffffff", `rx="4" stroke="${c(1)}" stroke-width="1.6"`) +
        rect(108, 52, 38, 10, c(2), 'rx="4"') +
        text(120, 80, "12", c(1), 15),
    ),

  // editor window with traffic dots, syntax-coloured lines, one highlighted line and a callout
  "code-walkthrough": (c) => {
    const lines: ReadonlyArray<readonly [number, number, number, number]> = [
      [0, 30, 1, 0], [8, 46, 2, 1], [8, 34, 3, 2], [16, 40, 1, 3], [16, 24, 4, 4], [8, 28, 2, 5], [0, 12, 1, 6],
    ];
    return svg(
      bg(c(0)) +
        rect(10, 8, 140, 84, c(0), `rx="5" stroke="${c(1)}" stroke-opacity="0.6" stroke-width="1.2"`) +
        circ(18, 15, 2.2, c(4)) +
        circ(25, 15, 2.2, c(3)) +
        circ(32, 15, 2.2, c(2)) +
        rect(12, 44, 136, 9, c(1), 'opacity="0.22"') +
        lines.map(([ind, w, ci, r]) => rect(16, 24 + r * 9.2, 3, 3, c(1), 'opacity="0.35"') + rect(26 + ind, 24 + r * 9.2, w, 3.4, c(ci), 'rx="1.7" opacity="0.9"')).join("") +
        rect(98, 24, 46, 16, c(3), 'rx="4"') +
        poly([[104, 40], [108, 40], [102, 46]], c(3)) +
        rect(103, 29, 36, 3, c(0), 'rx="1.5" opacity="0.7"') +
        rect(103, 34, 24, 3, c(0), 'rx="1.5" opacity="0.5"'),
    );
  },

  // rocket flying up with flame, round window, fins, stars and a countdown digit
  "product-launch": (c) => {
    const stars = ([[18, 14], [40, 40], [126, 14], [142, 58], [24, 70], [112, 82], [58, 10]] as Pt).map(([x, y]) => circ(x, y, 1.4, c(4))).join("");
    return svg(
      bg(c(0)) +
        stars +
        poly([[72, 60], [80, 94], [88, 60]], c(1)) +
        poly([[75, 60], [80, 80], [85, 60]], c(2)) +
        poly([[64, 46], [50, 68], [66, 62]], c(1)) +
        poly([[96, 46], [110, 68], [94, 62]], c(1)) +
        path("M80 8 Q99 26 98 62 L62 62 Q61 26 80 8Z", c(4)) +
        circ(80, 34, 7, c(3)) +
        circ(78, 32, 2.2, "#ffffff", 'opacity="0.7"') +
        rect(62, 52, 36, 5, c(1)) +
        text(124, 40, "3", c(3), 24),
    );
  },

  // starburst with a giant percentage, lightning bolt and a countdown clock chip
  "flash-sale": (c) => {
    const pts: Array<readonly [number, number]> = [];
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      const r = i % 2 === 0 ? 40 : 30;
      pts.push([80 + Math.cos(a) * r, 46 + Math.sin(a) * r * 0.85]);
    }
    return svg(
      bg(c(0)) +
        poly(pts, c(1), `stroke="${c(2)}" stroke-width="1.6"`) +
        text(54, 52, "50%", c(3), 22) +
        text(66, 64, "OFF", c(0), 9) +
        poly([[130, 8], [144, 8], [136, 26], [146, 26], [124, 54], [130, 34], [122, 34]], c(4)) +
        poly([[22, 70], [32, 70], [27, 82], [34, 82], [16, 98], [21, 86], [15, 86]], c(4), 'opacity="0.9"') +
        rect(50, 84, 60, 13, c(3), 'rx="6.5"') +
        mono(64, 93.5, "00:59", c(2), 9),
    );
  },

  // fir tree of three tiers with baubles, star on top, falling snow and gift box
  "holiday-greeting": (c) =>
    svg(
      bg(c(0)) +
        ([[14, 12], [30, 30], [46, 8], [122, 14], [140, 34], [150, 60], [18, 56], [128, 70], [10, 80]] as Pt).map(([x, y]) => circ(x, y, 1.6, c(4), 'opacity="0.9"')).join("") +
        rect(74, 78, 12, 12, c(2), 'opacity="0.7"') +
        poly([[80, 28], [102, 52], [58, 52]], "#ffffff", `fill-opacity="0.16" stroke="${c(3)}" stroke-width="1.4"`) +
        poly([[80, 40], [108, 68], [52, 68]], "#ffffff", `fill-opacity="0.16" stroke="${c(3)}" stroke-width="1.4"`) +
        poly([[80, 52], [114, 82], [46, 82]], "#ffffff", `fill-opacity="0.16" stroke="${c(3)}" stroke-width="1.4"`) +
        star(80, 22, 8, c(2)) +
        circ(72, 58, 3.4, c(1)) +
        circ(88, 48, 3.2, c(2)) +
        circ(92, 70, 3.6, c(1)) +
        circ(68, 76, 3.2, c(2)) +
        circ(80, 66, 3, c(3)) +
        rect(118, 74, 20, 16, c(1)) +
        rect(126, 74, 4, 16, c(2)) +
        rect(118, 80, 20, 4, c(2)) +
        stroke("M128 74 Q122 66 128 68 Q134 66 128 74", c(2), 1.4),
    ),

  // envelope with open flap, a card with a heart and two interlocked rings rising out of it
  "wedding-invitation": (c) =>
    svg(
      bg(c(0)) +
        poly([[28, 46], [132, 46], [80, 14]], c(4), 'opacity="0.85"') +
        rect(42, 22, 76, 56, "#ffffff", `rx="3" stroke="${c(1)}" stroke-width="1.2"`) +
        circ(72, 56, 7, "none", `stroke="${c(1)}" stroke-width="2.4"`) +
        circ(88, 56, 7, "none", `stroke="${c(1)}" stroke-width="2.4"`) +
        path("M80 42 C74 33 64 38 70 44 L80 50 L90 44 C96 38 86 33 80 42Z", c(2), 'transform="translate(0 -8)"') +
        rect(58, 68, 44, 3, c(3), 'rx="1.5" opacity="0.5"') +
        rect(28, 46, 104, 46, c(2)) +
        stroke("M28 92 L80 62 L132 92", c(4), 1.6) +
        stroke("M28 46 L80 76 L132 46", c(4), 1.6) +
        circ(80, 70, 5, c(1)) +
        path("M80 67.6 c-1.6 -2 -4 -.6 -2.6 1 l2.6 2.2 l2.6 -2.2 c1.4 -1.6 -1 -3 -2.6 -1z", "#ffffff"),
    ),

  // lit candle with radial glow, wax drip, rising sparks and a base plate
  "memorial-tribute": (c) =>
    svg(
      bg(c(0)) +
        rect(0, 0, W, H, "url(#mt-glow)"),
      `<radialGradient id="mt-glow" cx="0.5" cy="0.42" r="0.5"><stop offset="0" stop-color="${c(1)}" stop-opacity="0.6"/><stop offset="1" stop-color="${c(1)}" stop-opacity="0"/></radialGradient>`,
    ).replace(
      "</svg>",
      rect(72, 52, 16, 34, c(3), 'rx="2"') +
        rect(88, 54, 2.5, 12, c(3), 'rx="1.2" opacity="0.8"') +
        circ(89.2, 67, 1.8, c(3), 'opacity="0.8"') +
        line(80, 52, 80, 46, c(4), 1.4) +
        path("M80 20 Q92 34 80 48 Q68 34 80 20Z", c(1)) +
        path("M80 32 Q85 40 80 47 Q75 40 80 32Z", c(3)) +
        rect(58, 86, 44, 5, c(4), 'rx="2.5"') +
        ([[50, 40], [112, 30], [60, 18], [104, 52], [36, 66], [128, 70]] as Pt).map(([x, y], i) => circ(x, y, 1.2 + (i % 2) * 0.6, c(2), 'opacity="0.8"')).join("") +
        "</svg>",
    ),

  // pitch slide with a bulb, a hockey-stick growth line ending in a dot, a dollar sign
  "startup-pitch": (c) =>
    svg(
      bg(c(0)) +
        rect(12, 8, 136, 84, "#ffffff", `rx="5" stroke="${c(3)}" stroke-width="1.8"`) +
        circ(34, 34, 9, c(4), `stroke="${c(3)}" stroke-width="1"`) +
        rect(30, 43, 8, 5, c(3), 'rx="1"') +
        line(34, 14, 34, 18, c(4), 1.6) +
        line(18, 34, 22, 34, c(4), 1.6) +
        line(46, 34, 50, 34, c(4), 1.6) +
        rect(62, 18, 50, 5, c(3), 'rx="2.5"') +
        rect(62, 28, 34, 3, c(3), 'rx="1.5" opacity="0.4"') +
        path("M22 84 L52 80 L82 72 Q106 62 128 28 L128 84Z", c(1), 'opacity="0.14"') +
        stroke("M22 84 L52 80 L82 72 Q106 62 128 28", c(1), 2.6, 'stroke-linecap="round"') +
        circ(128, 28, 5, c(2)) +
        text(112, 56, "$", c(2), 12) +
        line(22, 84, 138, 84, c(3), 1, 'opacity="0.5"'),
    ),

  // winding road with centre dashes and four flags for the quarters
  "roadmap-quarters": (c) => {
    const d = "M12 88 C44 88 44 62 76 62 C108 62 100 34 148 30";
    const flags: ReadonlyArray<readonly [number, number, string, string]> = [[44, 75, "Q1", c(2)], [76, 62, "Q2", c(2)], [106, 47.5, "Q3", c(3)], [148, 30, "Q4", c(3)]];
    return svg(
      bg(c(0)) +
        stroke(d, c(4), 10, 'stroke-linecap="round"') +
        stroke(d, "#ffffff", 1.4, 'stroke-dasharray="5 4" stroke-linecap="round"') +
        flags.map(([x, y, q, col], i) => line(x, y, x, y - 22, c(4), 1.4) + poly([[x, y - 22], [x + 14, y - 18], [x, y - 14]], col, i > 1 ? 'opacity="0.55"' : "") + text(x - 6, y + 12, q, c(4), 6.5)).join("") +
        circ(12, 88, 3, c(1)),
    );
  },

  // org chart: boss on top, three leads, five team members, connecting lines
  "team-intro": (c) => {
    const l2: ReadonlyArray<readonly [number, number]> = [[34, 2], [80, 3], [126, 1]];
    const l3: ReadonlyArray<readonly [number, number, number]> = [[22, 34, 2], [46, 34, 2], [80, 80, 3], [114, 126, 1], [138, 126, 1]];
    return svg(
      bg(c(0)) +
        stroke("M80 28 V38 M34 38 H126 M34 38 V46 M80 38 V46 M126 38 V46", c(4), 1.4) +
        l3.map(([x, px, ci]) => line(x, 76, px, 64, c(4), 1.2) + circ(x, 82, 6, c(ci))).join("") +
        l2.map(([x, ci]) => circ(x, 54, 9, c(ci))).join("") +
        circ(80, 20, 11, c(1)) +
        circ(80, 17, 4, "#ffffff") +
        path("M72 28 Q80 20 88 28Z", "#ffffff") +
        l2.map(([x]) => circ(x, 52, 3, "#ffffff") + path(`M${n(x - 6)} 60 Q${n(x)} 53 ${n(x + 6)} 60Z`, "#ffffff")).join("") +
        l3.map(([x]) => circ(x, 80, 2, "#ffffff")).join(""),
    );
  },

  // flat map: river, park, blocks, street grid; dashed route from a start dot to a red pin
  "map-route": (c) =>
    svg(
      bg(c(0)) +
        stroke("M-4 24 Q40 40 70 20 T164 38", c(1), 12, 'opacity="0.8"') +
        rect(98, 60, 44, 30, "#ffffff", 'rx="3" opacity="0.4"') +
        circ(112, 74, 6, c(4), 'opacity="0.35"') +
        circ(126, 70, 5, c(4), 'opacity="0.35"') +
        [[12, 58, 22, 14], [40, 62, 18, 12], [12, 80, 16, 12], [34, 82, 24, 10], [70, 76, 20, 14]].map(([x, y, w, h]) => rect(x!, y!, w!, h!, "#ffffff", 'rx="1.5" opacity="0.5"')).join("") +
        [[0, 52, 160, 52], [0, 76, 160, 76], [64, 40, 64, 100], [94, 40, 94, 100]].map(([a, b, d, e]) => line(a!, b!, d!, e!, "#ffffff", 2.6, 'opacity="0.7"')).join("") +
        stroke("M20 82 Q50 74 60 56 T110 46 T136 34", c(3), 3, 'stroke-dasharray="1 5" stroke-linecap="round"') +
        circ(20, 82, 4, c(4)) +
        circ(20, 82, 1.6, "#ffffff") +
        path("M136 12 a9 9 0 0 1 9 9 c0 8 -9 13 -9 13 s-9 -5 -9 -13 a9 9 0 0 1 9 -9z", c(2)) +
        circ(136, 21, 3.4, "#ffffff"),
    ),

  // sun behind a cloud with rain drops, a big temperature and four forecast cells
  "weather-report": (c) => {
    const rays = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => line(46, 34, 46, 14, c(2), 2.4, `stroke-linecap="round" ${rot(a, 46, 34)}`)).join("");
    return svg(
      bg(c(0)) +
        rays +
        circ(46, 34, 12, c(2)) +
        rect(40, 34, 56, 22, c(1), 'rx="11"') +
        circ(60, 34, 15, c(1)) +
        circ(80, 36, 12, c(1)) +
        [50, 62, 74, 86].map((x) => line(x, 60, x - 3, 68, c(4), 2, 'stroke-linecap="round"')).join("") +
        text(106, 30, "24°", c(1), 20) +
        [14, 46, 78, 110].map((x, i) => rect(x, 76, 32, 18, c(1), 'rx="4" opacity="0.28"') + (i % 2 === 0 ? circ(x + 16, 85, 4.4, c(2)) : rect(x + 8, 82, 16, 6, c(1), 'rx="3"'))).join(""),
    );
  },

  // pitch with white markings, a scoreboard and a football
  "sports-score": (c) =>
    svg(
      bg(c(0)) +
        rect(8, 28, 144, 66, c(1), `rx="2" stroke="${c(3)}" stroke-width="1.4"`) +
        line(80, 28, 80, 94, c(3), 1.4) +
        circ(80, 61, 13, "none", `stroke="${c(3)}" stroke-width="1.4"`) +
        rect(8, 48, 16, 26, "none", `stroke="${c(3)}" stroke-width="1.2"`) +
        rect(136, 48, 16, 26, "none", `stroke="${c(3)}" stroke-width="1.2"`) +
        rect(46, 4, 68, 20, c(0), `rx="4" stroke="${c(3)}" stroke-width="1.4"`) +
        mono(52, 18.5, "RED", c(4), 7) +
        mono(88, 18.5, "2:1", c(2), 9) +
        circ(112, 76, 8, c(3)) +
        poly([[112, 72], [116, 75], [114.5, 80], [109.5, 80], [108, 75]], c(0)) +
        line(112, 68, 112, 72, c(0), 1) +
        line(120, 76, 116, 75, c(0), 1) +
        stroke("M88 86 Q100 70 106 74", c(2), 1.4, 'stroke-dasharray="2 2"'),
    ),

  // candlestick chart with green up and pink down candles, grid and a ticker strip
  "market-ticker": (c) => {
    const candles: ReadonlyArray<readonly [number, number, number, number]> = [
      [0, 52, 18, 1], [1, 48, 14, 1], [2, 54, 12, 0], [3, 46, 16, 1], [4, 40, 18, 1], [5, 44, 12, 0], [6, 36, 16, 1], [7, 30, 14, 1], [8, 34, 10, 0], [9, 24, 18, 1],
    ];
    return svg(
      bg(c(0)) +
        [20, 38, 56, 74].map((y) => line(8, y, 152, y, c(3), 0.6, 'opacity="0.35"')).join("") +
        candles.map(([i, top, h, up]) => { const x = 12 + i * 14; const col = up ? c(1) : c(2); return line(x + 4, top - 6, x + 4, top + h + 6, col, 1.2) + rect(x, top, 8, h, col); }).join("") +
        rect(0, 86, W, 14, c(3), 'opacity="0.25"') +
        mono(6, 95, "ABC +1.2", c(1), 6.5) +
        mono(52, 95, "XYZ -0.8", c(2), 6.5) +
        mono(98, 95, "QRS +0.4", c(1), 6.5) +
        mono(10, 12, "DEMO", c(4), 7),
    );
  },

  // atom: nucleus, three tilted orbits with electrons and a lab flask
  "science-lesson": (c) => {
    const orbit = (a: number): string => `<ellipse cx="68" cy="50" rx="40" ry="14" fill="none" stroke="${c(1)}" stroke-width="1.2" ${rot(a, 68, 50)}/>`;
    const electron = (a: number, t: number, col: string): string => {
      const ex = 40 * Math.cos(t);
      const ey = 14 * Math.sin(t);
      const r = (a * Math.PI) / 180;
      return circ(68 + ex * Math.cos(r) - ey * Math.sin(r), 50 + ex * Math.sin(r) + ey * Math.cos(r), 3.2, col);
    };
    return svg(
      bg(c(0)) +
        orbit(0) + orbit(60) + orbit(120) +
        circ(68, 50, 7, c(2)) +
        circ(68, 50, 3, "#ffffff", 'opacity="0.6"') +
        electron(0, 0.6, c(3)) +
        electron(60, 2.4, c(1)) +
        electron(120, 4.2, c(3)) +
        path("M126 52 V68 L114 90 H142 L132 68 V52Z", c(4), 'fill-opacity="0.18"') +
        stroke("M126 52 V68 L114 90 H142 L132 68 V52 M123 52 H135", c(4), 1.6, 'stroke-linejoin="round"') +
        path("M118 82 L138 82 L142 90 H114Z", c(3), 'opacity="0.85"') +
        circ(128, 74, 2, c(4)) +
        circ(133, 66, 1.4, c(4)),
    );
  },

  // horizontal axis with year markers, event cards above and a stone temple
  "history-timeline": (c) => {
    const xs: ReadonlyArray<readonly [number, string]> = [[28, "476"], [62, "1066"], [96, "1492"], [130, "1789"]];
    return svg(
      bg(c(0)) +
        rect(0, 0, W, H, c(4), 'opacity="0.25"') +
        poly([[12, 24], [60, 24], [36, 8]], c(1)) +
        [16, 26, 36, 46, 56].map((x) => rect(x - 1.6, 24, 3.2, 20, c(3))).join("") +
        rect(10, 44, 52, 4, c(1)) +
        line(6, 72, 154, 72, c(1), 3.4, 'stroke-linecap="round"') +
        xs.map(([x, y]) => line(x, 72, x, 58, c(1), 1.2) + rect(x - 14, 50, 28, 8, "#ffffff", `rx="2" stroke="${c(1)}" stroke-width="1"`) + rect(x - 10, 53, 20, 2, c(3), 'opacity="0.5"') + circ(x, 72, 4.4, c(2)) + mono(x - 9, 86, y, c(3), 7)).join("") +
        rect(76, 14, 36, 5, c(3), 'rx="2.5" opacity="0.5"') +
        rect(76, 23, 52, 3, c(3), 'rx="1.5" opacity="0.3"'),
    );
  },

  // chalkboard: Pythagoras formula, right triangle with square corner, circle with radius and a pi sign
  "math-formula": (c) =>
    svg(
      bg(c(0)) +
        rect(4, 4, 152, 92, "none", `rx="3" stroke="${c(3)}" stroke-width="1.4" stroke-opacity="0.5"`) +
        text(12, 28, "a²+b²=c²", c(1), 12) +
        poly([[16, 84], [64, 84], [16, 48]], "none", `stroke="${c(3)}" stroke-width="2" stroke-linejoin="round"`) +
        rect(16, 76, 8, 8, "none", `stroke="${c(2)}" stroke-width="1.4"`) +
        mono(36, 93, "b", c(1), 7) +
        mono(8, 68, "a", c(1), 7) +
        mono(44, 62, "c", c(2), 7) +
        circ(116, 34, 16, "none", `stroke="${c(3)}" stroke-width="1.8"`) +
        line(116, 34, 132, 34, c(2), 1.6) +
        circ(116, 34, 1.8, c(2)) +
        mono(120, 31, "r", c(2), 7) +
        text(104, 88, "π", c(2), 30),
    ),

  // flashcard that flips (two cards), a word with its translation and two speech bubbles
  "language-flashcard": (c) =>
    svg(
      bg(c(0)) +
        rect(40, 14, 84, 58, "#ffffff", `rx="6" stroke="${c(4)}" stroke-opacity="0.35" stroke-width="1.4" ${rot(7, 82, 43)}`) +
        g(rect(36, 12, 88, 58, "#ffffff", `rx="6" stroke="${c(4)}" stroke-width="1.6"`) + text(52, 40, "Hello", c(1), 17) + line(52, 46, 108, 46, c(2), 1.4) + text(52, 60, "Xin chào", c(2), 9), rot(-4, 80, 41)) +
        stroke("M138 14 Q150 22 142 34", c(2), 2, 'stroke-linecap="round"') +
        poly([[142, 34], [137, 30], [147, 29]], c(2)) +
        rect(10, 76, 46, 16, c(2), 'rx="8"') +
        poly([[18, 91], [16, 97], [26, 91]], c(2)) +
        text(22, 88, "Hi", "#ffffff", 9) +
        rect(104, 78, 46, 16, c(3), 'rx="8"') +
        poly([[140, 93], [144, 99], [134, 93]], c(3)) +
        text(116, 90, "Chào", "#ffffff", 9),
    ),

  // lotus of five petals on water, expanding breathing rings and a moon
  "meditation-relax": (c) => {
    const petal = (a: number, col: string, op: number): string => path("M80 74 Q66 56 80 38 Q94 56 80 74Z", col, `opacity="${op}" ${rot(a, 80, 74)}`);
    return svg(
      rect(0, 0, W, H, "url(#mr-sky)") +
        circ(120, 22, 10, c(4)) +
        circ(125, 19, 9, c(0), 'opacity="0.55"') +
        circ(80, 74, 20, "none", `stroke="${c(2)}" stroke-width="1.2" stroke-opacity="0.7"`) +
        circ(80, 74, 34, "none", `stroke="${c(2)}" stroke-width="1" stroke-opacity="0.45"`) +
        circ(80, 74, 48, "none", `stroke="${c(2)}" stroke-width="0.8" stroke-opacity="0.25"`) +
        petal(-60, c(2), 0.8) + petal(60, c(2), 0.8) +
        petal(-30, c(1), 0.95) + petal(30, c(1), 0.95) +
        petal(0, c(3), 1) +
        circ(80, 74, 2.4, c(4)) +
        rect(0, 76, W, 24, c(0), 'opacity="0.35"') +
        stroke("M0 80 Q20 77 40 80 T80 80 T120 80 T160 80", c(2), 1, 'opacity="0.6"'),
      lin("mr-sky", [[0, c(0)], [1, c(1)]]),
    );
  },
};
