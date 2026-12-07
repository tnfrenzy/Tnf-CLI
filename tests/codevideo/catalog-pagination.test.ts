import { describe, expect, it } from "vitest";
import {
  CATALOG_COLUMNS,
  CATALOG_PAGE_SIZE,
  clampPage,
  pageCountOf,
  pageNumbers,
  pageOfIndex,
  paginate,
} from "../../ui/src/codevideo/pagination";
import { catalogCards, filterCatalog } from "../../ui/src/codevideo/catalogView";
import { CV_GENRES, CV_STYLES } from "../../src/core/codevideo/catalog";

const list = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe("catalog pagination", () => {
  it("5 columns, 3 rows per page", () => {
    expect(CATALOG_COLUMNS).toBe(5);
    expect(CATALOG_PAGE_SIZE).toBe(15);
  });
  it("slices pages and reports the range", () => {
    const p1 = paginate(list(62), 1);
    expect(p1.items).toHaveLength(15);
    expect([p1.page, p1.pageCount, p1.from, p1.to, p1.hasPrev, p1.hasNext]).toEqual([1, 5, 1, 15, false, true]);
    const last = paginate(list(62), 5);
    expect(last.items).toEqual([61, 62]);
    expect([last.from, last.to, last.hasNext]).toEqual([61, 62, false]);
  });
  it("clamps out-of-range and odd pages", () => {
    expect(paginate(list(62), 99).page).toBe(5);
    expect(paginate(list(62), 0).page).toBe(1);
    expect(paginate(list(62), -3).page).toBe(1);
    expect(paginate(list(62), Number.NaN).page).toBe(1);
    expect(clampPage(2.9, 5)).toBe(2);
  });
  it("an empty list is one empty page", () => {
    const p = paginate([], 3);
    expect([p.items.length, p.page, p.pageCount, p.from, p.to, p.hasPrev, p.hasNext]).toEqual([0, 1, 1, 0, 0, false, false]);
    expect(pageCountOf(0, 15)).toBe(1);
    expect(pageCountOf(15, 15)).toBe(1);
    expect(pageCountOf(16, 15)).toBe(2);
  });
  it("finds the page of an item", () => {
    expect(pageOfIndex(0)).toBe(1);
    expect(pageOfIndex(14)).toBe(1);
    expect(pageOfIndex(15)).toBe(2);
    expect(pageOfIndex(-1)).toBe(1);
  });
  it("draws page buttons with gaps", () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageNumbers(1, 20)).toEqual([1, 2, 3, 4, 5, 6, "gap", 20]);
    expect(pageNumbers(10, 20)).toEqual([1, "gap", 8, 9, 10, 11, 12, "gap", 20]);
    expect(pageNumbers(20, 20)).toEqual([1, "gap", 15, 16, 17, 18, 19, 20]);
    for (let c = 1; c <= 30; c += 1) {
      const nums = pageNumbers(c, 30).filter((x): x is number => x !== "gap");
      expect(nums).toContain(c);
      expect(nums[0]).toBe(1);
      expect(nums[nums.length - 1]).toBe(30);
    }
  });
  it("the real catalog has more than 60 items per tab and pages cover every card once", () => {
    for (const [kind, items] of [["genre", CV_GENRES], ["style", CV_STYLES]] as const) {
      expect(items.length, kind).toBeGreaterThan(60);
      const cards = catalogCards(kind);
      const seen: string[] = [];
      const count = paginate(cards, 1).pageCount;
      for (let p = 1; p <= count; p += 1) seen.push(...paginate(cards, p).items.map((c) => c.id));
      expect(seen).toEqual(cards.map((c) => c.id));
    }
  });
  it("a search narrows the list before paging", () => {
    const hits = filterCatalog(catalogCards("style"), "pixel");
    expect(paginate(hits, 3).page).toBe(paginate(hits, 3).pageCount);
  });
});
