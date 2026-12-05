import { useMemo, useState } from "react";
import { pick } from "../../lib/lang";
import { catalogCards, filterCatalog, type CatalogKind } from "../../codevideo/catalogView";
import "./codevideo.css";

/** Grid of fixed catalog cards (genre or style) with search, colour swatches and select / deselect. */
export function CodeVideoCatalogTab(props: { kind: CatalogKind; selectedId: string | null; onSelect: (id: string | null) => void }) {
  const [query, setQuery] = useState("");
  const all = useMemo(() => catalogCards(props.kind), [props.kind]);
  const cards = useMemo(() => filterCatalog(all, query), [all, query]);
  return (
    <div className="cv-catalog">
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={pick("Tìm trong danh sách", "Search the list")} placeholder={pick("Tìm...", "Search...")} />
      {cards.length === 0 ? <p className="cv-empty">{pick("Không có mục nào khớp.", "No matching item.")}</p> : null}
      {cards.map((c) => {
        const active = c.id === props.selectedId;
        return (
          <div key={c.id} className={active ? "cv-card cv-card-active" : "cv-card"}>
            <strong>{c.name}</strong>
            <span className="muted">{c.summary}</span>
            <span className="cv-swatch" aria-hidden="true">
              {c.swatch.map((hex) => (
                <i key={hex} style={{ background: hex, display: "inline-block", width: 16, height: 16 }} />
              ))}
            </span>
            <button type="button" className={active ? "cv-secondary" : "cv-primary"} aria-pressed={active} onClick={() => props.onSelect(active ? null : c.id)}>
              {active ? pick("Bỏ chọn", "Deselect") : pick("Chọn", "Select")}
            </button>
          </div>
        );
      })}
    </div>
  );
}
