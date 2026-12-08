// Pure pagination helpers for the catalog grids (genre / style tabs). No React, no i18n: easy to test.

/** The grid shows 5 cards per row and 3 rows per page. */
export const CATALOG_COLUMNS = 5;
const CATALOG_ROWS_PER_PAGE = 3;
export const CATALOG_PAGE_SIZE = CATALOG_COLUMNS * CATALOG_ROWS_PER_PAGE;

export interface Page<T> {
  items: T[];
  /** 1-based page actually shown (clamped into range). */
  page: number;
  pageCount: number;
  total: number;
  /** 1-based position of the first and last item on this page (0 when empty). */
  from: number;
  to: number;
  hasPrev: boolean;
  hasNext: boolean;
}

/** Keeps a requested page inside 1..pageCount (NaN and fractions become 1 / the floor). */
export function clampPage(page: number, pageCount: number): number {
  const last = Math.max(1, Math.floor(pageCount));
  if (!Number.isFinite(page)) return 1;
  return Math.min(last, Math.max(1, Math.floor(page)));
}

export function pageCountOf(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, Math.floor(pageSize))));
}

export function paginate<T>(items: readonly T[], page: number, pageSize: number = CATALOG_PAGE_SIZE): Page<T> {
  const size = Math.max(1, Math.floor(pageSize));
  const pageCount = pageCountOf(items.length, size);
  const p = clampPage(page, pageCount);
  const start = (p - 1) * size;
  const slice = items.slice(start, start + size);
  return {
    items: slice,
    page: p,
    pageCount,
    total: items.length,
    from: slice.length ? start + 1 : 0,
    to: slice.length ? start + slice.length : 0,
    hasPrev: p > 1,
    hasNext: p < pageCount,
  };
}

/** The page that holds the item at `index` (0-based); -1 or beyond the list gives page 1. */
export function pageOfIndex(index: number, pageSize: number = CATALOG_PAGE_SIZE): number {
  return index < 0 ? 1 : Math.floor(index / Math.max(1, Math.floor(pageSize))) + 1;
}

/** Page buttons to draw: always the first and last page, the current one with neighbours, "gap" for skipped runs. */
export function pageNumbers(page: number, pageCount: number, slots = 7): Array<number | "gap"> {
  const last = Math.max(1, Math.floor(pageCount));
  const cur = clampPage(page, last);
  const room = Math.max(5, Math.floor(slots));
  if (last <= room) return Array.from({ length: last }, (_, i) => i + 1);
  const inner = room - 2;
  let start = Math.max(2, cur - Math.floor((inner - 1) / 2));
  const end = Math.min(last - 1, start + inner - 1);
  start = Math.max(2, end - inner + 1);
  const out: Array<number | "gap"> = [1];
  if (start > 2) out.push("gap");
  for (let i = start; i <= end; i += 1) out.push(i);
  if (end < last - 1) out.push("gap");
  out.push(last);
  // A gap that hides exactly one page is cheaper as that page.
  return out.flatMap((v, i) => (v === "gap" && typeof out[i - 1] === "number" && typeof out[i + 1] === "number" && (out[i + 1] as number) - (out[i - 1] as number) === 2 ? [(out[i - 1] as number) + 1] : [v]));
}

/** Remembered view of one catalog tab (kept by the popup so switching tabs keeps the page and the search). */
export interface CatalogViewState {
  page: number;
  query: string;
}
export const INITIAL_CATALOG_VIEW: CatalogViewState = { page: 1, query: "" };
