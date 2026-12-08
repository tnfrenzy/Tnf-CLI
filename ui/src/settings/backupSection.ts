import { formatSize } from "./releaseFlow";

/** Local shape, compatible with the BackupItem that ui/src/types.ts will export. */
export interface BackupItem {
  name: string;
  size: number;
  createdAt: number;
  kind: "backup" | "prerestore";
}

export interface BackupRow {
  name: string;
  date: string;
  size: string;
  kind: "backup" | "prerestore";
  isPrerestore: boolean;
  /** i18n key of the kind label. */
  kindKey: string;
  item: BackupItem;
}

/** Newest first; prerestore copies are flagged. */
export function backupRows(list: BackupItem[], lang: string): BackupRow[] {
  const locale = lang === "vi" ? "vi-VN" : "en-US";
  return [...list]
    .sort((a, b) => b.createdAt - a.createdAt || (a.name < b.name ? 1 : a.name > b.name ? -1 : 0))
    .map((item) => ({
      name: item.name,
      date: new Date(item.createdAt).toLocaleString(locale),
      size: formatSize(item.size),
      kind: item.kind,
      isPrerestore: item.kind === "prerestore",
      kindKey: item.kind === "prerestore" ? "backup.prerestore" : "backup.kindBackup",
      item,
    }));
}

const ERROR_KEYS: Record<string, string> = {
  still_running: "backup.stillRunning",
  schema_newer: "backup.schemaNewer",
  bad_name: "backup.badName",
  confirm_required: "backup.confirmRequired",
};

/** Maps a server error code to a backup.* i18n key; unknown codes get the generic key. */
export function restoreErrorKey(code: string): string {
  const key = Object.prototype.hasOwnProperty.call(ERROR_KEYS, code) ? ERROR_KEYS[code] : undefined;
  return key ?? "backup.restoreFailed";
}

export function canRestore(item: BackupItem, busy: boolean): boolean {
  return !busy && item.name.length > 0;
}
