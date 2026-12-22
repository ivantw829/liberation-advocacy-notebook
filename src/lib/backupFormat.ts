/**
 * 備份檔的格式、驗證與合併（純函式，方便測試）。
 *
 * 新格式：{ format, version, appVersion, exportedAt, records, settings }
 * 舊格式（v0.6.x 以前）：直接是紀錄陣列，仍可匯入，只是沒有設定。
 *
 * 密碼鎖（含雜湊）不寫入備份檔，也不從備份檔讀取：雜湊只能存在本機（AGENTS.md 紅線 1）。
 */
import type { Preset, RecordEntry, Settings } from "@/types";
import { normalizeRecords, normalizeSettings } from "@/lib/normalize";

const FORMAT = "liberate-backup";
const FORMAT_VERSION = 1;

export interface ParsedBackup {
  records: RecordEntry[];
  /** 舊格式沒有設定 */
  settings?: Settings;
  /** 檔案中無法辨識而略過的筆數 */
  skipped: number;
}

export function serializeBackup(records: RecordEntry[], settings: Settings, appVersion: string, now = new Date()): string {
  const { lock: _localOnly, ...portable } = settings;
  return JSON.stringify(
    { format: FORMAT, version: FORMAT_VERSION, appVersion, exportedAt: now.toISOString(), records, settings: portable },
    null,
    2,
  );
}

/** 解析備份檔；不是本 App 的備份，或裡面有東西卻沒有任何有效紀錄時回傳 null */
export function parseBackup(text: string): ParsedBackup | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  let rawRecords: unknown;
  let settings: Settings | undefined;
  if (Array.isArray(data)) {
    rawRecords = data;
  } else if (data && typeof data === "object" && (data as { format?: unknown }).format === FORMAT) {
    const d = data as { records?: unknown; settings?: unknown };
    rawRecords = d.records;
    if (d.settings && typeof d.settings === "object") settings = normalizeSettings(d.settings);
  }
  if (!Array.isArray(rawRecords)) return null;
  const records = normalizeRecords(rawRecords);
  if (records.length === 0 && (rawRecords.length > 0 || !settings)) return null;
  return { records, settings, skipped: rawRecords.length - records.length };
}

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];

function mergePresets(a: Preset[], b: Preset[]): Preset[] {
  const ids = new Set(a.map((p) => p.id));
  const names = new Set(a.map((p) => p.name));
  return [...a, ...b.filter((p) => !ids.has(p.id) && !names.has(p.name))];
}

interface Data {
  records: RecordEntry[];
  settings: Settings;
}

/** 備份檔中有幾筆是目前沒有的 */
export function countNew(current: RecordEntry[], incoming: RecordEntry[]): number {
  const ids = new Set(current.map((r) => r.id));
  return new Set(incoming.filter((r) => !ids.has(r.id)).map((r) => r.id)).size;
}

/** 合併：同一筆（id 相同）保留本機版本；選項庫與快速組合取聯集；其他設定維持本機的 */
export function mergeBackup(current: Data, backup: ParsedBackup): Data {
  const seen = new Set(current.records.map((r) => r.id));
  const added: RecordEntry[] = [];
  for (const r of backup.records) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    added.push(r);
  }
  const s = current.settings;
  const b = backup.settings;
  return {
    records: [...current.records, ...added],
    settings: b
      ? {
          ...s,
          forms: union(s.forms, b.forms),
          tools: union(s.tools, b.tools),
          partners: union(s.partners, b.partners),
          acts: union(s.acts, b.acts),
          presets: mergePresets(s.presets, b.presets),
        }
      : s,
  };
}

/** 取代：紀錄與設定都換成備份檔的內容，密碼鎖維持本機的 */
export function replaceWithBackup(current: Data, backup: ParsedBackup): Data {
  const byId = new Map(backup.records.map((r) => [r.id, r]));
  return {
    records: [...byId.values()],
    settings: backup.settings ? { ...backup.settings, lock: current.settings.lock } : current.settings,
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const BACKUP_REMIND_DAYS = 30;

export interface BackupMeta {
  /** 上次匯出或匯入 JSON 備份的時間 */
  lastBackupAt: number | null;
  /** 使用者關閉提示的時間 */
  dismissedAt: number | null;
}

/** 距上次備份（從未備份則從第一筆紀錄的建立時間算起）超過 30 天，且之後有新紀錄 */
export function isBackupDue(records: RecordEntry[], meta: BackupMeta, now: number): boolean {
  if (records.length === 0) return false;
  const limit = BACKUP_REMIND_DAYS * DAY_MS;
  if (meta.dismissedAt !== null && now - meta.dismissedAt < limit) return false;
  if (meta.lastBackupAt === null) return now - Math.min(...records.map((r) => r.createdAt)) >= limit;
  const last = meta.lastBackupAt;
  return now - last >= limit && records.some((r) => r.createdAt > last);
}
