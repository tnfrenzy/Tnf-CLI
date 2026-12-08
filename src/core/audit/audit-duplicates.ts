/**
 * Smarter reading of identical files. Raw hash groups are noisy (one scenario folder copied into another gives a
 * dozen groups), so groups are clustered by the folders they sit in, classified (vendor / fixture / asset / config /
 * code) and given a way to merge that fits the kind, plus the wasted size. Pure.
 */
import path from "node:path";

export interface DupGroup {
  size: number;
  rels: string[];
}
export type DupKind = "vendor" | "fixture" | "asset" | "config" | "code" | "other";

export interface DupCluster {
  /** The folders involved (sorted), e.g. ["fixtures/workshop3d/fix", "fixtures/workshop3d/ok"]. */
  dirs: string[];
  groups: DupGroup[];
  kind: DupKind;
  /** Bytes that disappear when each group keeps one copy. */
  wasted: number;
}

const ASSET_EXT = new Set([".ico", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".woff", ".woff2", ".ttf", ".otf", ".glb", ".gltf", ".stl", ".usdz", ".mp4", ".webm", ".mp3", ".wav"]);
const CODE_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".ps1", ".css", ".scss", ".html"]);
const CONFIG_EXT = new Set([".json", ".yml", ".yaml", ".toml", ".ini"]);

export function kindOfPath(rel: string): DupKind {
  const ext = path.posix.extname(rel).toLowerCase();
  if (/(^|\/)(vendor|third[_-]?party|node_modules)\//i.test(rel)) return "vendor";
  if (/(^|\/)(fixtures?|__fixtures__|testdata|snapshots|__snapshots__)\//i.test(rel) || /\.stream\.jsonl$/i.test(rel)) return "fixture";
  if (ASSET_EXT.has(ext)) return "asset";
  if (CONFIG_EXT.has(ext)) return "config";
  if (CODE_EXT.has(ext)) return "code";
  return "other";
}

/** The kind most of the group's files have (the first file's kind breaks ties). */
export function dupKind(rels: readonly string[]): DupKind {
  const count = new Map<DupKind, number>();
  for (const r of rels) count.set(kindOfPath(r), (count.get(kindOfPath(r)) ?? 0) + 1);
  let best: DupKind = kindOfPath(rels[0] ?? "");
  let n = 0;
  for (const [k, c] of count) {
    if (c > n) {
      best = k;
      n = c;
    }
  }
  return best;
}

const LESS_CANONICAL = /(^|\/)(tests?|fixtures?|spike|archive|backup|bak|old|tmp|dist|build|examples?)(?=\/)/gi;
const penalty = (rel: string): number => (rel.match(LESS_CANONICAL) ?? []).length;

/** The copy to keep: the one in the fewest test/fixture/spike/backup folders, then the shortest path. */
export function pickKeep(rels: readonly string[]): string {
  return [...rels].sort((a, b) => penalty(a) - penalty(b) || a.length - b.length || a.localeCompare(b))[0]!;
}

const dirOf = (rel: string): string => path.posix.dirname(rel);

export function clusterDupGroups(groups: readonly DupGroup[]): DupCluster[] {
  const byDirs = new Map<string, DupGroup[]>();
  for (const g of groups) {
    const key = [...new Set(g.rels.map(dirOf))].sort().join("|");
    const list = byDirs.get(key);
    if (list) list.push(g);
    else byDirs.set(key, [g]);
  }
  const out: DupCluster[] = [];
  for (const [key, gs] of byDirs) {
    const wasted = gs.reduce((n, g) => n + (g.rels.length - 1) * g.size, 0);
    out.push({ dirs: key.split("|"), groups: gs, kind: dupKind(gs[0]!.rels), wasted });
  }
  return out.sort((a, b) => b.wasted - a.wasted);
}

export const kb = (bytes: number): string => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`);

const STRATEGY: Record<DupKind, string> = {
  vendor:
    "Thư viện bên thứ ba đặt ở nhiều nơi. Giữ một bản làm nguồn; các nơi khác lấy bản đó bằng bước sao chép lúc build/đóng gói (thêm vào script tương ứng) hoặc trỏ đường dẫn tới nó. Không sửa nội dung thư viện.",
  fixture:
    "Dữ liệu test lặp giữa các thư mục kịch bản. Đưa phần chung vào một thư mục dùng chung (ví dụ fixtures/shared) và cho bộ nạp fixture đọc theo thứ tự (kịch bản riêng trước, chung sau), hoặc sinh bản còn lại trong bước chuẩn bị test. Giữ test xanh.",
  asset:
    "Tệp nhị phân hoặc biểu tượng dùng ở nhiều nơi. Dùng chung một tệp (trỏ các nơi dùng về cùng đường dẫn) hoặc sinh bản còn lại lúc build. Kiểm tra bộ cài (setup.iss) và bước đóng gói không đọc đường dẫn cũ.",
  config:
    "Cấu hình giống hệt nhau. Gộp thành một tệp. Nếu bản kia chỉ là lịch sử hay thử nghiệm không còn được nạp thì xóa, nhưng chỉ sau khi tìm hết tham chiếu (code, script, tài liệu).",
  code: "Mã trùng nguyên văn. Giữ một bản và import lại ở chỗ khác; xóa bản không ai dùng.",
  other: "Tệp trùng nội dung. Giữ một bản và cho các nơi dùng chung đường dẫn, hoặc xóa bản không ai tham chiếu.",
};
export const strategyFor = (k: DupKind): string => STRATEGY[k];

export function clusterTitle(c: DupCluster): string {
  const wasted = `thừa ${kb(c.wasted)}`;
  if (c.groups.length === 1) {
    const g = c.groups[0]!;
    return `Tệp trùng ${path.posix.basename(pickKeep(g.rels))} (${g.rels.length} bản, ${wasted})`;
  }
  const where = c.dirs.length <= 3 ? c.dirs.join(" ↔ ") : `${c.dirs.length} thư mục`;
  return `${c.groups.length} tệp trùng giữa ${where} (${wasted})`;
}

export function clusterEvidence(c: DupCluster): string[] {
  const lines = c.groups.slice(0, 8).map((g) => {
    const keep = pickKeep(g.rels);
    return `giữ ${keep} · trùng ${g.rels.filter((r) => r !== keep).join(", ")} (${kb(g.size)} mỗi bản)`;
  });
  if (c.groups.length > 8) lines.push(`... và ${c.groups.length - 8} nhóm nữa`);
  lines.push(`Tổng dung lượng thừa: ${kb(c.wasted)}`);
  return lines;
}
