import { useMemo, useState } from "react";
import { pick } from "../../lib/lang";
import { catalogCards, filterCatalog, type CatalogKind } from "../../codevideo/catalogView";
import "./codevideo.css";

/** Grid of fixed catalog cards (genre or style): 5 per row, each with a generated picture, title and summary. */
export function CodeVideoCatalogTab(props: { kind: CatalogKind; selectedId: string | null; onSelect: (id: string | null) => void }) {
  const [query, setQuery] = useState("");
  const all = useMemo(() => catalogCards(props.kind), [props.kind]);
  const cards = useMemo(() => filterCatalog(all, query), [all, query]);
  return (
    <div className="cv-catalog">
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={pick("Tìm trong danh sách", "Search the list")} placeholder={pick("Tìm...", "Search...")} />
      <p className="muted cv-catalog-count">{pick(`${cards.length} / ${all.length} mục`, `${cards.length} / ${all.length} items`)}</p>
      {cards.length === 0 ? <p className="cv-empty">{pick("Không có mục nào khớp.", "No matching item.")}</p> : null}
      <div className="cv-catalog-grid">
        {cards.map((c) => {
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
    </div>
  );
}
