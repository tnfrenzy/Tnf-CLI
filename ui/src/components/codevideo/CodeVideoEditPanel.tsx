import { useCallback, useEffect, useState } from "react";
import { pick } from "../../lib/lang";
import { codeVideoApi } from "../../codevideo/client";
import type { CvDetail, CvScene, CvVersionMeta } from "../../codevideo/client";
import { catalogCards } from "../../codevideo/catalogView";
import { useBlobUrl } from "../../codevideo/useBlobUrl";
import "./codevideo.css";

const GENRES = catalogCards("genre");
const STYLES = catalogCards("style");

function reasonLabel(r: CvVersionMeta["reason"]): string {
  switch (r) {
    case "generate": return pick("Trước khi dựng lại từ đầu", "Before a full rebuild");
    case "revise": return pick("Trước khi Claude sửa", "Before Claude's revision");
    case "restyle": return pick("Trước khi đổi thể loại/phong cách", "Before changing genre/style");
    case "scene-edit": return pick("Trước khi chỉnh cảnh", "Before a scene edit");
    default: return pick("Trước khi khôi phục", "Before a restore");
  }
}

function ClipBox(props: { slug: string; id: string; stamp: string }) {
  const { url, status } = useBlobUrl(props.slug, [`out/scene-${props.id}.mp4`], props.stamp);
  if (status === "missing") return <p className="muted" role="status">{pick("Chưa có đoạn xem thử của cảnh này.", "No preview clip of this scene yet.")}</p>;
  if (!url) return <p className="muted" role="status">{pick("Đang tải đoạn xem thử...", "Loading the clip...")}</p>;
  return <video className="cv-player cv-clip" src={url} controls preload="metadata" aria-label={pick(`Xem thử cảnh ${props.id}`, `Preview of scene ${props.id}`)} />;
}

/**
 * Editing tools of a built video, none of which needs a full rebuild by Claude: scene length and order, one-scene
 * preview, genre/style swap (Claude re-applies the look, footage kept), version history, title and brief, copy.
 * Every action goes through `onAction` (the room's busy flag and error line).
 */
export function CodeVideoEditPanel(props: {
  slug: string;
  detail: CvDetail;
  /** A job runs or an action is in flight: every button is disabled. */
  locked: boolean;
  onChanged: () => void;
  onAction: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const { slug, detail, locked } = props;
  const [scenes, setScenes] = useState<CvScene[]>([]);
  const [versions, setVersions] = useState<CvVersionMeta[]>([]);
  const [secs, setSecs] = useState<Record<string, string>>({});
  const [clipId, setClipId] = useState<string | null>(null);
  const [genre, setGenre] = useState(detail.genre ?? "");
  const [style, setStyle] = useState(detail.style ?? "");
  const [title, setTitle] = useState(detail.title);
  const [brief, setBrief] = useState(detail.brief);
  const [copyTitle, setCopyTitle] = useState(pick(`${detail.title} (bản sao)`, `${detail.title} (copy)`));

  const stamp = `${detail.updatedAt}|${detail.state}|${detail.duration}`;
  const reload = useCallback(async () => {
    try {
      const [s, v] = await Promise.all([codeVideoApi.scenes(slug), codeVideoApi.versions(slug)]);
      setScenes(s.scenes);
      setVersions(v.versions);
      setSecs({});
    } catch {
      /* the room shows its own load error */
    }
  }, [slug]);
  useEffect(() => {
    void reload();
  }, [reload, stamp]);
  useEffect(() => {
    setGenre(detail.genre ?? "");
    setStyle(detail.style ?? "");
  }, [detail.genre, detail.style]);

  const run = (fn: () => Promise<unknown>) => props.onAction(async () => { await fn(); await reload(); });
  const restyleChanged = (genre && genre !== (detail.genre ?? "")) || (style && style !== (detail.style ?? ""));
  const dirtyMeta = title.trim() !== detail.title || brief.trim() !== detail.brief;

  return (
    <section className="cv-edit" aria-label={pick("Chỉnh sửa video đã tạo", "Edit the created video")}>
      <h4>{pick("Chỉnh sửa nhanh (không cần dựng lại từ đầu)", "Quick edits (no full rebuild)")}</h4>

      <details className="cv-edit-box" open>
        <summary>{pick("Cảnh: thời lượng và thứ tự", "Scenes: length and order")}</summary>
        {scenes.length === 0 ? (
          <p className="muted">{pick("Chưa có cảnh ở dạng chuẩn. Hãy dựng video trước.", "No standard scenes yet. Build the video first.")}</p>
        ) : (
          <>
            <ul className="cv-scenes">
              {scenes.map((s, i) => {
                const len = Math.round((s.end - s.start) * 100) / 100;
                const val = secs[s.id] ?? String(len);
                return (
                  <li key={s.id}>
                    <span className="cv-name" title={s.file}>{i + 1}. {s.id}</span>
                    <span className="muted">{s.start}s - {s.end}s</span>
                    <input type="number" min={0.5} step={0.5} value={val} disabled={locked} aria-label={pick(`Thời lượng cảnh ${s.id} (giây)`, `Length of scene ${s.id} (seconds)`)} onChange={(e) => setSecs({ ...secs, [s.id]: e.target.value })} />
                    <button type="button" className="cv-secondary" disabled={locked || Number(val) === len || !(Number(val) > 0)} onClick={() => void run(() => codeVideoApi.editScene(slug, { op: "duration", id: s.id, seconds: Number(val) }))}>{pick("Đặt", "Set")}</button>
                    <button type="button" className="cv-secondary" disabled={locked || i === 0} aria-label={pick(`Đưa cảnh ${s.id} lên`, `Move scene ${s.id} up`)} onClick={() => void run(() => codeVideoApi.editScene(slug, { op: "move", id: s.id, dir: "up" }))}>↑</button>
                    <button type="button" className="cv-secondary" disabled={locked || i === scenes.length - 1} aria-label={pick(`Đưa cảnh ${s.id} xuống`, `Move scene ${s.id} down`)} onClick={() => void run(() => codeVideoApi.editScene(slug, { op: "move", id: s.id, dir: "down" }))}>↓</button>
                    <button type="button" className="cv-secondary" disabled={locked} onClick={() => { setClipId(s.id); void run(() => codeVideoApi.sceneClip(slug, s.id)); }}>{pick("Xem cảnh", "Preview scene")}</button>
                  </li>
                );
              })}
            </ul>
            <small className="muted">
              {pick(
                "Đổi thời lượng thì các cảnh sau dời theo; đổi thứ tự thì các cảnh xếp nối nhau (mất phần chồng chéo). Cảnh dùng mốc thời gian tuyệt đối có thể cần nhờ Claude chỉnh. Mỗi lần sửa có lưu phiên bản để hoàn tác; sau đó bấm Dựng lại.",
                "Changing a length shifts the later scenes; moving a scene lays them end to end (overlaps are lost). A scene that uses absolute times may need Claude to adjust it. Every edit saves a version to undo; then press Render again.",
              )}
            </small>
            {clipId && !locked ? <ClipBox slug={slug} id={clipId} stamp={stamp} /> : null}
          </>
        )}
      </details>

      <details className="cv-edit-box">
        <summary>{pick("Đổi thể loại hoặc phong cách (giữ nguyên tư liệu)", "Change genre or style (footage kept)")}</summary>
        <div className="cv-row">
          <label className="cv-field">
            <span>{pick("Thể loại", "Genre")}</span>
            <select value={genre} disabled={locked} onChange={(e) => setGenre(e.target.value)}>
              <option value="">{pick("Giữ như hiện tại", "Keep current")}</option>
              {GENRES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <label className="cv-field">
            <span>{pick("Phong cách", "Style")}</span>
            <select value={style} disabled={locked} onChange={(e) => setStyle(e.target.value)}>
              <option value="">{pick("Giữ như hiện tại", "Keep current")}</option>
              {STYLES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
        </div>
        <div className="cv-actions">
          <button type="button" className="cv-primary" disabled={locked || !restyleChanged} onClick={() => void run(() => codeVideoApi.restyle(slug, { ...(genre && genre !== detail.genre ? { genre } : {}), ...(style && style !== detail.style ? { style } : {}) }))}>
            {pick("Đổi và để Claude áp dụng", "Change and let Claude apply it")}
          </button>
        </div>
      </details>

      <details className="cv-edit-box">
        <summary>{pick(`Phiên bản đã lưu (${versions.length})`, `Saved versions (${versions.length})`)}</summary>
        {versions.length === 0 ? (
          <p className="muted">{pick("Chưa có phiên bản nào. Phiên bản được lưu trước mỗi lần Claude sửa, đổi phong cách hoặc chỉnh cảnh.", "No versions yet. One is saved before each Claude revision, style change or scene edit.")}</p>
        ) : (
          <ul className="cv-scenes">
            {versions.map((v) => (
              <li key={v.id}>
                <span className="cv-name" title={v.note}>{reasonLabel(v.reason)}{v.note ? `: ${v.note}` : ""}</span>
                <span className="muted">{new Date(v.createdAt).toLocaleString()}</span>
                <button type="button" className="cv-secondary" disabled={locked} onClick={() => void run(() => codeVideoApi.restoreVersion(slug, v.id))}>{pick("Khôi phục", "Restore")}</button>
              </li>
            ))}
          </ul>
        )}
      </details>

      <details className="cv-edit-box">
        <summary>{pick("Tiêu đề, mô tả và bản sao", "Title, description and copy")}</summary>
        <label className="cv-field">
          <span>{pick("Tiêu đề", "Title")}</span>
          <input type="text" value={title} maxLength={120} disabled={locked} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="cv-field">
          <span>{pick("Mô tả (Claude đọc lần dựng sau)", "Description (Claude reads it on the next build)")}</span>
          <textarea rows={4} value={brief} maxLength={8000} disabled={locked} onChange={(e) => setBrief(e.target.value)} />
        </label>
        <div className="cv-actions">
          <button type="button" className="cv-secondary" disabled={locked || !dirtyMeta || !title.trim() || !brief.trim()} onClick={() => void run(() => codeVideoApi.updateMeta(slug, { title: title.trim(), brief: brief.trim() }))}>{pick("Lưu tiêu đề và mô tả", "Save title and description")}</button>
        </div>
        <div className="cv-row">
          <label className="cv-field">
            <span>{pick("Nhân bản dự án (giữ trang, tư liệu, cài đặt)", "Duplicate the project (page, footage, settings)")}</span>
            <input type="text" value={copyTitle} maxLength={120} disabled={locked} onChange={(e) => setCopyTitle(e.target.value)} />
          </label>
          <button type="button" className="cv-secondary" disabled={locked || !copyTitle.trim()} onClick={() => void run(() => codeVideoApi.duplicate(slug, copyTitle.trim()))}>{pick("Nhân bản", "Duplicate")}</button>
        </div>
      </details>
    </section>
  );
}
