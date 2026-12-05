// Pure view helpers over the fixed genre/style catalog (shown in the Video Studio pickers).
// Names and summaries go through pick(vi, en) when built, so the English UI never shows Vietnamese.
import { pick } from "../lib/lang";
import { foldText } from "../palette";
import { catalogArtUri } from "../../../src/core/codevideo/art";
import { CV_GENRES, CV_STYLES, getGenre, getStyle } from "../../../src/core/codevideo/catalog";

export type CatalogKind = "genre" | "style";

export interface CatalogCard {
  id: string;
  name: string;
  summary: string;
  swatch: string[];
  /** Generated picture (SVG data URI), never a downloaded image. */
  art: string;
}

export function catalogCards(kind: CatalogKind): CatalogCard[] {
  const items = kind === "genre" ? CV_GENRES : CV_STYLES;
  return items.map((i) => ({ id: i.id, name: pick(i.name.vi, i.name.en), summary: pick(i.summary.vi, i.summary.en), swatch: [...i.swatch], art: catalogArtUri(kind, i.id, i.swatch) }));
}

/** Cards whose name, summary or id contains the query (ignores case and Vietnamese accents); an empty query keeps all. */
export function filterCatalog(cards: readonly CatalogCard[], query: string): CatalogCard[] {
  const q = foldText(query).trim();
  if (!q) return [...cards];
  return cards.filter((c) => foldText(`${c.name} ${c.summary} ${c.id}`).includes(q));
}

/** Display name of a chosen genre/style, or "not chosen" for an empty or unknown id. */
export function catalogLabel(kind: CatalogKind, id: string | null | undefined): string {
  const item = id ? (kind === "genre" ? getGenre(id) : getStyle(id)) : null;
  return item ? pick(item.name.vi, item.name.en) : pick("Chưa chọn", "Not chosen");
}
