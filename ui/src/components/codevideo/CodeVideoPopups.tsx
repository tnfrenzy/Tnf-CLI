import { useState } from "react";
import { pick } from "../../lib/lang";
import { Modal } from "../common/Modal";
import { INITIAL_CATALOG_VIEW, type CatalogViewState } from "../../codevideo/pagination";
import { CodeVideoCatalogTab } from "./CodeVideoCatalogTab";
import { CodeVideoCreate } from "./CodeVideoCreate";
import { CodeVideoRoom } from "./CodeVideoRoom";

/** Popup "new video" (ground floor / add floor of tower 5). */
type CreateTab = "create" | "genre" | "style";

export function CodeVideoCreatePopup(props: { onCreated: (slug: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<CreateTab>("create");
  const [genre, setGenre] = useState<string | null>(null);
  const [style, setStyle] = useState<string | null>(null);
  // The page and search of each grid are kept here, so switching tabs does not reset them.
  const [genreView, setGenreView] = useState<CatalogViewState>(INITIAL_CATALOG_VIEW);
  const [styleView, setStyleView] = useState<CatalogViewState>(INITIAL_CATALOG_VIEW);
  const tabs: Array<{ id: CreateTab; label: string }> = [
    { id: "create", label: pick("Tạo video", "Create video") },
    { id: "genre", label: pick("Thể loại", "Genre") },
    { id: "style", label: pick("Phong cách", "Style") },
  ];
  return (
    <Modal title={pick("Xưởng Dựng Video - Tạo video mới", "Video Studio - New video")} size="large" onClose={props.onClose}>
      <div className="cv-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? "cv-tab cv-tab-active" : "cv-tab"} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === "create" ? (
        <CodeVideoCreate onCreated={props.onCreated} onClose={props.onClose} genre={genre} style={style} onGenreChange={setGenre} onStyleChange={setStyle} />
      ) : tab === "genre" ? (
        <CodeVideoCatalogTab kind="genre" selectedId={genre} onSelect={setGenre} view={genreView} onViewChange={setGenreView} />
      ) : (
        <CodeVideoCatalogTab kind="style" selectedId={style} onSelect={setStyle} view={styleView} onViewChange={setStyleView} />
      )}
    </Modal>
  );
}

/** Project room popup, titled with the project name. */
export function CodeVideoRoomPopup(props: { slug: string; title?: string | undefined; onDeleted: () => void; onClose: () => void; onChanged?: () => void }) {
  return (
    <Modal title={props.title || pick("Xưởng Dựng Video", "Video Studio")} size="large" onClose={props.onClose}>
      <CodeVideoRoom slug={props.slug} onDeleted={props.onDeleted} {...(props.onChanged ? { onChanged: props.onChanged } : {})} />
    </Modal>
  );
}
