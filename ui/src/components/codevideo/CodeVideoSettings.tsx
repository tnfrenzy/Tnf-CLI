import { useEffect, useState } from "react";
import { pick } from "../../lib/lang";
import { ApiError } from "../../api";
import { codeVideoApi } from "../../codevideo/client";
import type { CvFloorView } from "../../codevideo/client";
import { friendlyError } from "../../codevideo/logic";
import { CV_FLOOR_LIMITS, CV_PRESET_IDS, estimateSizeMb, type CvPreset } from "../../../../src/core/codevideo/floor-settings";
import { CV_LIMITS } from "../../../../src/core/codevideo/types";
import "./codevideo.css";

type ColorKey = "primary" | "accent" | "bg" | "text";

function colorLabel(k: ColorKey): string {
  if (k === "primary") return pick("Màu chính", "Primary color");
  if (k === "accent") return pick("Màu nhấn", "Accent color");
  if (k === "bg") return pick("Màu nền", "Background color");
  return pick("Màu chữ", "Text color");
}

const COLOR_KEYS: readonly ColorKey[] = ["primary", "accent", "bg", "text"];
const SIZES: ReadonlyArray<{ w: number; h: number }> = [
  { w: 1080, h: 1920 },
  { w: 1920, h: 1080 },
  { w: 1080, h: 1080 },
  { w: 720, h: 1280 },
  { w: 1280, h: 720 },
];

function presetLabel(p: CvPreset): string {
  if (p === "fast") return pick("Nhanh (dựng nhanh nhất, chất lượng vừa)", "Fast (quickest, medium quality)");
  if (p === "balanced") return pick("Cân bằng (nhanh và đẹp)", "Balanced (quick and good-looking)");
  if (p === "quality") return pick("Chất lượng cao (mặc định)", "High quality (default)");
  return pick("Nhẹ tệp (dung lượng nhỏ nhất, dựng chậm hơn)", "Small file (smallest size, slower)");
}

/** Settings of ONE floor (this video project): frame size, fps, length, render options and brand kit. Nothing here is shared with other floors. */
export function CodeVideoSettings(props: { slug: string; onSaved?: (v: CvFloorView) => void }) {
  const { slug } = props;
  const [v, setV] = useState<CvFloorView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    codeVideoApi
      .getFloor(slug)
      .then((r) => {
        if (alive) setV(r);
      })
      .catch((e: unknown) => {
        if (alive) setLoadError(e instanceof ApiError ? e.message : friendlyError(undefined, undefined));
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  if (!v) {
    return loadError ? <p className="cv-error" role="alert">{loadError}</p> : <p className="muted" role="status">{pick("Đang tải cài đặt...", "Loading settings...")}</p>;
  }

  const edit = (fn: (d: CvFloorView) => CvFloorView) => {
    setSaved(false);
    setV((cur) => (cur ? fn(cur) : cur));
  };
  const setOpt = <K extends keyof CvFloorView["settings"]>(k: K, val: CvFloorView["settings"][K]) => edit((d) => ({ ...d, settings: { ...d.settings, [k]: val } }));
  const setBrand = <K extends keyof CvFloorView["brand"]>(k: K, val: CvFloorView["brand"][K]) => edit((d) => ({ ...d, brand: { ...d.brand, [k]: val } }));
  const num = (raw: string): number => (raw.trim() === "" ? Number.NaN : Number(raw));

  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const r = await codeVideoApi.putFloor(slug, { width: v.width, height: v.height, fps: v.fps, duration: v.duration, settings: v.settings, brand: v.brand });
      setV(r);
      setSaved(true);
      props.onSaved?.(r);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : friendlyError(undefined, undefined));
    } finally {
      setBusy(false);
    }
  };

  const s = v.settings;
  const sizeText = s.bitrateKbps ? `~${estimateSizeMb(s.bitrateKbps, v.duration)} MB` : null;

  return (
    <form
      className="cv-form cv-floor-settings"
      aria-label={pick("Cài đặt tầng", "Floor settings")}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className="muted">{pick("Cài đặt này chỉ áp dụng cho tầng (video) này, không ảnh hưởng tầng khác hay cả tòa nhà.", "These settings apply to this floor (video) only, not to other floors or the whole building.")}</p>
      {v.busy ? <p className="cv-warn" role="status">{pick("Tầng đang được xử lý, chưa thể lưu thay đổi.", "This floor is busy; changes cannot be saved yet.")}</p> : null}

      <h4>{pick("Khung hình", "Frame")}</h4>
      <div className="cv-chips" role="group" aria-label={pick("Kích thước có sẵn", "Size presets")}>
        {SIZES.map((z) => (
          <button key={`${z.w}x${z.h}`} type="button" className={v.width === z.w && v.height === z.h ? "cv-chip active" : "cv-chip"} onClick={() => edit((d) => ({ ...d, width: z.w, height: z.h }))}>
            {z.w}x{z.h}
          </button>
        ))}
      </div>
      <div className="cv-row">
        <label className="cv-field">
          <span>{pick("Rộng (px)", "Width (px)")}</span>
          <input type="number" min={CV_LIMITS.minSide} max={CV_LIMITS.maxSide} value={Number.isNaN(v.width) ? "" : v.width} onChange={(e) => edit((d) => ({ ...d, width: num(e.target.value) }))} />
        </label>
        <label className="cv-field">
          <span>{pick("Cao (px)", "Height (px)")}</span>
          <input type="number" min={CV_LIMITS.minSide} max={CV_LIMITS.maxSide} value={Number.isNaN(v.height) ? "" : v.height} onChange={(e) => edit((d) => ({ ...d, height: num(e.target.value) }))} />
        </label>
        <label className="cv-field">
          <span>{pick("Khung hình mỗi giây (fps)", "Frames per second (fps)")}</span>
          <select value={v.fps} onChange={(e) => edit((d) => ({ ...d, fps: Number(e.target.value) }))}>
            {CV_LIMITS.fps.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="cv-field">
          <span>{pick("Thời lượng (giây)", "Length (seconds)")}</span>
          <input type="number" min={CV_LIMITS.minDuration} max={CV_LIMITS.maxDuration} value={Number.isNaN(v.duration) ? "" : v.duration} onChange={(e) => edit((d) => ({ ...d, duration: num(e.target.value) }))} />
        </label>
      </div>

      <h4>{pick("Tối ưu khi dựng", "Render optimisation")}</h4>
      <label className="cv-field">
        <span>{pick("Mức chất lượng khi dựng bản cuối", "Quality of the final render")}</span>
        <select value={s.preset} onChange={(e) => setOpt("preset", e.target.value as CvPreset)}>
          {CV_PRESET_IDS.map((p) => (
            <option key={p} value={p}>{presetLabel(p)}</option>
          ))}
        </select>
      </label>
      <div className="cv-row">
        <label className="cv-field">
          <span>{pick("Bitrate mục tiêu (kbps, để trống = theo chất lượng)", "Target bitrate (kbps, empty = by quality)")}</span>
          <input
            type="number"
            min={CV_FLOOR_LIMITS.bitrateKbps[0]}
            max={CV_FLOOR_LIMITS.bitrateKbps[1]}
            value={s.bitrateKbps ?? ""}
            placeholder={pick("Tự động", "Auto")}
            onChange={(e) => setOpt("bitrateKbps", e.target.value.trim() === "" ? null : Number(e.target.value))}
          />
          {sizeText ? <span className="muted">{pick("Dung lượng ước tính (chưa tính âm thanh): ", "Estimated size (no audio): ")}{sizeText}</span> : null}
        </label>
        <label className="cv-field">
          <span>{pick("Số luồng dựng song song (mỗi luồng mở một trình duyệt, tốn RAM)", "Parallel render workers (each opens a browser, uses RAM)")}</span>
          <select value={s.workers} onChange={(e) => setOpt("workers", Number(e.target.value))}>
            {Array.from({ length: CV_FLOOR_LIMITS.workers[1] }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n === 1 ? pick("1 (nhẹ máy, mặc định)", "1 (light, default)") : String(n)}</option>
            ))}
          </select>
        </label>
        <label className="cv-field">
          <span>{pick("Kích thước bản nháp và xem nhanh", "Draft and quick-preview size")}</span>
          <select value={s.previewScale} onChange={(e) => setOpt("previewScale", Number(e.target.value))}>
            {[0.25, 0.5, 0.75, 1].map((n) => (
              <option key={n} value={n}>{Math.round(n * 100)}%</option>
            ))}
          </select>
        </label>
        <label className="cv-field">
          <span>{pick("Số vòng tự kiểm (Claude xem bảng khung rồi tự sửa)", "Self-review rounds (Claude looks at the frame sheet and fixes it)")}</span>
          <select value={s.reviewRounds} onChange={(e) => setOpt("reviewRounds", Number(e.target.value))}>
            {[0, 1, 2, 3].map((n) => (
              <option key={n} value={n}>{n === 0 ? pick("0 (không tự kiểm)", "0 (no self-review)") : String(n)}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="cv-check">
        <input type="checkbox" checked={s.frameCache} onChange={(e) => setOpt("frameCache", e.target.checked)} />
        <span>{pick("Bộ nhớ đệm khung hình: dựng lại nhanh khi trang không đổi (tốn ổ đĩa, vài trăm MB)", "Frame cache: re-render fast when the page is unchanged (uses disk, a few hundred MB)")}</span>
      </label>

      <h4>{pick("Bộ nhận diện thương hiệu của tầng", "Brand kit of this floor")}</h4>
      <div className="cv-row">
        <label className="cv-field">
          <span>{pick("Tên thương hiệu", "Brand name")}</span>
          <input type="text" maxLength={120} value={v.brand.name} onChange={(e) => setBrand("name", e.target.value)} />
        </label>
        <label className="cv-field">
          <span>{pick("Khẩu hiệu", "Tagline")}</span>
          <input type="text" maxLength={200} value={v.brand.tagline} onChange={(e) => setBrand("tagline", e.target.value)} />
        </label>
      </div>
      <div className="cv-row">
        <label className="cv-field">
          <span>{pick("Hotline", "Hotline")}</span>
          <input type="text" maxLength={40} value={v.brand.hotline} onChange={(e) => setBrand("hotline", e.target.value)} />
        </label>
        <label className="cv-field">
          <span>{pick("Website", "Website")}</span>
          <input type="text" maxLength={120} value={v.brand.website} onChange={(e) => setBrand("website", e.target.value)} />
        </label>
      </div>
      <div className="cv-row">
        {COLOR_KEYS.map((k) => (
          <label className="cv-field cv-color" key={k}>
            <span>{colorLabel(k)}</span>
            <span className="cv-color-in">
              <input type="color" value={v.brand.colors[k]} aria-label={colorLabel(k)} onChange={(e) => edit((d) => ({ ...d, brand: { ...d.brand, colors: { ...d.brand.colors, [k]: e.target.value } } }))} />
              <code>{v.brand.colors[k]}</code>
            </span>
          </label>
        ))}
      </div>
      <div className="cv-row">
        <label className="cv-field">
          <span>{pick("Phông tiêu đề", "Heading font")}</span>
          <input type="text" maxLength={80} value={v.brand.fonts.heading} onChange={(e) => edit((d) => ({ ...d, brand: { ...d.brand, fonts: { ...d.brand.fonts, heading: e.target.value } } }))} />
        </label>
        <label className="cv-field">
          <span>{pick("Phông nội dung", "Body font")}</span>
          <input type="text" maxLength={80} value={v.brand.fonts.body} onChange={(e) => edit((d) => ({ ...d, brand: { ...d.brand, fonts: { ...d.brand.fonts, body: e.target.value } } }))} />
        </label>
      </div>

      {error ? <p className="cv-error" role="alert">{error}</p> : null}
      {saved ? <p className="cv-ok" role="status">{pick("Đã lưu cho tầng này.", "Saved for this floor.")}</p> : null}
      <div className="cv-actions">
        <button type="submit" className="cv-primary" disabled={busy || v.busy}>
          {busy ? pick("Đang lưu...", "Saving...") : pick("Lưu cài đặt tầng", "Save floor settings")}
        </button>
      </div>
    </form>
  );
}
