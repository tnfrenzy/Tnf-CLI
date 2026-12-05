// Illustration of a catalog item, generated from code (no image files, no network).
// Pure and deterministic: the same (kind, id, swatch) always gives the same SVG, so the UI imports it directly.
// Shapes come from a motif picked by the id and the item's own swatch colours.

export type CatalogArtKind = "genre" | "style";

const W = 160;
const H = 100;
const MOTIFS = 12;

/** FNV-1a 32-bit hash of a string. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Small seeded generator (mulberry32) so positions are stable for an id. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v: number): string => String(Math.round(v * 10) / 10);

function motif(index: number, c: (i: number) => string, r: () => number): string {
  const out: string[] = [];
  switch (index) {
    case 0: // waves
      for (let k = 0; k < 4; k++) {
        const y = 30 + k * 16;
        const a = 6 + r() * 6;
        out.push(`<path d="M0 ${n(y)} Q40 ${n(y - a)} 80 ${n(y)} T160 ${n(y)} V100 H0Z" fill="${c(k + 1)}" opacity="0.55"/>`);
      }
      break;
    case 1: // dot grid
      for (let x = 0; x < 8; x++) for (let y = 0; y < 5; y++) out.push(`<circle cx="${n(12 + x * 19)}" cy="${n(12 + y * 19)}" r="${n(3 + r() * 5)}" fill="${c(1 + ((x + y) % 3))}"/>`);
      break;
    case 2: // bars
      for (let k = 0; k < 8; k++) {
        const h = 18 + r() * 52;
        out.push(`<rect x="${n(10 + k * 18)}" y="${n(92 - h)}" width="12" height="${n(h)}" rx="2" fill="${c(1 + (k % 3))}"/>`);
      }
      break;
    case 3: // mountains
      for (let k = 0; k < 3; k++) {
        const x = 10 + k * 45 + r() * 12;
        const h = 30 + r() * 40;
        out.push(`<path d="M${n(x)} 92 L${n(x + 36)} ${n(92 - h)} L${n(x + 72)} 92Z" fill="${c(1 + k)}" opacity="0.8"/>`);
      }
      break;
    case 4: // diagonal stripes
      for (let k = -2; k < 9; k++) out.push(`<path d="M${n(k * 22)} 100 L${n(k * 22 + 36)} 0 H${n(k * 22 + 50)} L${n(k * 22 + 14)} 100Z" fill="${c(1 + (k & 1) + ((k + 2) % 3 === 0 ? 1 : 0))}" opacity="0.7"/>`);
      break;
    case 5: // rings
      for (let k = 5; k >= 1; k--) out.push(`<circle cx="${n(80 + (r() - 0.5) * 10)}" cy="50" r="${k * 10}" fill="none" stroke="${c(k)}" stroke-width="5"/>`);
      break;
    case 6: // mosaic blocks
      for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) out.push(`<rect x="${n(8 + x * 24)}" y="${n(6 + y * 23)}" width="21" height="20" rx="3" fill="${c(1 + Math.floor(r() * 4))}" opacity="${n(0.5 + r() * 0.5)}"/>`);
      break;
    case 7: // sun and horizon lines
      out.push(`<circle cx="80" cy="46" r="26" fill="${c(1)}"/>`);
      for (let k = 0; k < 5; k++) out.push(`<rect x="0" y="${n(62 + k * 8)}" width="160" height="${n(1.5 + k)}" fill="${c(2 + (k % 2))}"/>`);
      break;
    case 8: // radial sparks
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        out.push(`<line x1="${n(80 + Math.cos(a) * 12)}" y1="${n(50 + Math.sin(a) * 12)}" x2="${n(80 + Math.cos(a) * (28 + r() * 22))}" y2="${n(50 + Math.sin(a) * (22 + r() * 18))}" stroke="${c(1 + (k % 3))}" stroke-width="3" stroke-linecap="round"/>`);
      }
      break;
    case 9: // halftone
      for (let x = 0; x < 11; x++) for (let y = 0; y < 7; y++) out.push(`<circle cx="${n(8 + x * 14.4)}" cy="${n(8 + y * 14)}" r="${n(0.8 + (x / 10) * 5)}" fill="${c(1 + (y % 2))}"/>`);
      break;
    case 10: // isometric cubes
      for (let k = 0; k < 3; k++) {
        const x = 30 + k * 42;
        const y = 40 + (k % 2) * 14;
        out.push(`<path d="M${x} ${y} l16 -9 l16 9 l-16 9Z" fill="${c(1)}"/><path d="M${x} ${y} l16 9 v18 l-16 -9Z" fill="${c(2)}"/><path d="M${x + 32} ${y} l-16 9 v18 l16 -9Z" fill="${c(3)}"/>`);
      }
      break;
    default: // zigzag lines
      for (let k = 0; k < 5; k++) {
        const y = 18 + k * 15;
        let d = `M0 ${y}`;
        for (let x = 10; x <= 160; x += 20) d += ` L${x} ${y + ((x / 20) % 2 === 0 ? -7 : 7)}`;
        out.push(`<path d="${d}" fill="none" stroke="${c(1 + (k % 3))}" stroke-width="4" stroke-linejoin="round"/>`);
      }
  }
  return out.join("");
}

/** SVG markup (viewBox 160x100) for a catalog card. Genres also get a small play-frame badge. */
export function catalogArtSvg(kind: CatalogArtKind, id: string, swatch: readonly string[]): string {
  const colors = swatch.length > 0 ? swatch : ["#222222", "#888888", "#cccccc"];
  const c = (i: number): string => colors[i % colors.length]!;
  const h = hash(`${kind}:${id}`);
  const r = rng(h);
  const body = motif(h % MOTIFS, c, r);
  const badge =
    kind === "genre"
      ? `<rect x="10" y="68" width="34" height="22" rx="5" fill="${c(0)}" opacity="0.85" stroke="${c(colors.length - 1)}" stroke-width="2"/><path d="M23 74 L34 79 L23 84Z" fill="${c(colors.length - 1)}"/>`
      : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><rect width="${W}" height="${H}" fill="${c(0)}"/>${body}${badge}</svg>`;
}

/** The same SVG as a data URI for an <img src> (an image cannot run scripts). */
export function catalogArtUri(kind: CatalogArtKind, id: string, swatch: readonly string[]): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(catalogArtSvg(kind, id, swatch))}`;
}
