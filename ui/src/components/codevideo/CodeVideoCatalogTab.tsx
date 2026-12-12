import { useMemo, useState } from "react";
import { pick } from "../../lib/lang";
import { catalogCards, filterCatalog, type CatalogKind } from "../../codevideo/catalogView";
import { INITIAL_CATALOG_VIEW, pageNumbers, paginate, type CatalogViewState } from "../../codevideo/pagination";
import "./codevideo.css";

/**
 * Grid of fixed catalog cards (genre or style): 5 per row, 3 rows per page, each with a generated picture, title and summary.
 * The page and the search text live in `view` (kept by the popup) so switching tabs does not lose them.
 */
export function CodeVideoCatalogTab(props: {
  kind: CatalogKind;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  view?: CatalogViewState;
  onViewChange?: (v: CatalogViewState) => void;
}) {
  const [local, setLocal] = useState<CatalogViewState>(INITIAL_CATALOG_VIEW);
  const view = props.view ?? local;
  const setView = props.onViewChange ?? setLocal;
  const all = useMemo(() => catalogCards(props.kind), [props.kind]);
  const cards = useMemo(() => filterCatalog(all, view.query), [all, view.query]);
  const pg = useMemo(() => paginate(cards, view.page), [cards, view.page]);
  const goto = (page: number) => setView({ ...view, page });
  return (
    <div className="cv-catalog">
      <input type="search" value={view.query} onChange={(e) => setView({ query: e.target.value, page: 1 })} aria-label={pick("Tìm trong danh sách", "Search the list")} placeholder={pick("Tìm...", "Search...")} />
      <p className="muted cv-catalog-count">
        {pick(`${cards.length} / ${all.length} mục`, `${cards.length} / ${all.length} items`)}
        {pg.total > 0 ? pick(` (đang xem ${pg.from}-${pg.to})`, ` (showing ${pg.from}-${pg.to})`) : ""}
      </p>
      {cards.length === 0 ? <p className="cv-empty">{pick("Không có mục nào khớp.", "No matching item.")}</p> : null}
      <div className="cv-catalog-grid">
        {pg.items.map((c) => {
          const active = c.id === props.selectedId;
          return (
            <button
              type="button"
              key={c.id}
              className={active ? "cv-card cv-card-active" : "cv-card"}
              aria-pressed={active}
              title={active ? pick("Bấm để bỏ chọn", "Click to deselect") : pick("Bấm để chọn", "Click to select")}
              onClick={() => props.onSelect(active ? null : c.id)}
            >
              <img className="cv-card-art" src={c.art} alt="" draggable={false} />
              <strong className="cv-card-title">{c.name}</strong>
              <span className="muted cv-card-desc">{c.summary}</span>
              {active ? <span className="cv-card-tick">{pick("Đã chọn", "Selected")}</span> : null}
            </button>
          );
        })}
      </div>
      {pg.pageCount > 1 ? (
        <nav className="cv-pager" aria-label={pick("Chuyển trang", "Pages")}>
          <button type="button" className="cv-secondary" disabled={!pg.hasPrev} onClick={() => goto(pg.page - 1)} aria-label={pick("Trang trước", "Previous page")}>
            {pick("Trước", "Prev")}
          </button>
          {pageNumbers(pg.page, pg.pageCount).map((p, i) =>
            p === "gap" ? (
              <span key={`gap-${i}`} className="muted" aria-hidden="true">…</span>
            ) : (
              <button key={p} type="button" className={p === pg.page ? "cv-chip active" : "cv-chip"} aria-current={p === pg.page ? "page" : undefined} aria-label={pick(`Trang ${p}`, `Page ${p}`)} onClick={() => goto(p)}>
                {p}
              </button>
            ),
          )}
          <button type="button" className="cv-secondary" disabled={!pg.hasNext} onClick={() => goto(pg.page + 1)} aria-label={pick("Trang sau", "Next page")}>
            {pick("Sau", "Next")}
          </button>
          <span className="muted cv-pager-info">{pick(`Trang ${pg.page} / ${pg.pageCount}`, `Page ${pg.page} of ${pg.pageCount}`)}</span>
        </nav>
      ) : null}
    </div>
  );
}
