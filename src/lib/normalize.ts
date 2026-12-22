/**
 * 紀錄與設定的預設值、正規化與版本遷移（純函式，不碰 localStorage，方便測試）。
 * 資料來源有兩種：舊版持久化資料、使用者匯入的備份檔，欄位型別都不可信，逐一驗證。
 */
import type { LockConfig, Preset, RecordEntry, RecordKind, Settings } from "@/types";
import { genId } from "@/lib/id";

/** localStorage 內 zwba_store 的結構版本；調整欄位時 +1 並在 normalizeSettings / normalizeRecord 補預設值 */
export const STORE_VERSION = 10;

/** 自動上鎖的可選秒數：0 = 立即，null = 只在重新開啟 App 時 */
export const AUTO_LOCK_OPTIONS: readonly (number | null)[] = [0, 60, 300, null];
export const DEFAULT_AUTO_LOCK_SECONDS = 60;

const DEFAULT_FORMS = ["影片", "圖片", "文字", "音訊", "想像"];
const DEFAULT_TOOLS = ["手", "玩具", "其他"];
/** 親熱紀錄的預設行為選項（對象庫預設為空，由使用者自行新增暱稱） */
const DEFAULT_ACTS = ["親吻", "愛撫", "口交", "插入", "戴套"];

const DEFAULT_PRESETS: Preset[] = [
  { id: "p1", name: "影片 + 手", forms: ["影片"], tools: ["手"] },
  { id: "p2", name: "音訊 + 玩具", forms: ["音訊"], tools: ["玩具"] },
  { id: "p3", name: "小說 + 手", forms: ["文字"], tools: ["手"] },
];

/**
 * v8：舊版預設標籤為簡體字，升級與匯入時換成臺灣用語。
 * 鍵以 Unicode 跳脫表示，原樣比對舊資料中的簡體字串。
 * 只對應舊預設值，使用者自訂的標籤不動。
 */
const LEGACY_TAG_MAP: Record<string, string> = {
  "\u89c6\u9891": "影片", // 影片（簡體舊值）
  "\u56fe\u7247": "圖片", // 圖片（簡體舊值）
  "\u97f3\u9891": "音訊", // 音訊（簡體舊值）
  "\u60f3\u8c61": "想像", // 想像（簡體舊值）
  "\u89c6\u9891 + \u624b": "影片 + 手", // 影片 + 手（簡體舊值）
  "\u97f3\u9891 + \u73a9\u5177": "音訊 + 玩具", // 音訊 + 玩具（簡體舊值）
  "\u5c0f\u8bf4 + \u624b": "小說 + 手", // 小說 + 手（簡體舊值）
};

const mapLegacyTag = (name: string): string => LEGACY_TAG_MAP[name] ?? name;
const mapLegacyTags = (list: string[]): string[] => [...new Set(list.map(mapLegacyTag))];

export const DEFAULT_SETTINGS: Settings = {
  forms: [...DEFAULT_FORMS],
  tools: [...DEFAULT_TOOLS],
  partners: [],
  acts: [...DEFAULT_ACTS],
  presets: DEFAULT_PRESETS,
  reminder: {
    enabled: false,
    sound: true,
    mode: "daily",
    time: "22:00",
    weekdays: [1, 2, 3, 4, 5],
    intervalHours: 24,
  },
  lock: { enabled: false, autoLockSeconds: DEFAULT_AUTO_LOCK_SECONDS },
  showFloatingTimer: true,
  overlayTimer: true,
};

// 舊材料 → 形式 / 道具 的最佳映射
const KNOWN_FORMS = new Set([...DEFAULT_FORMS, ...Object.keys(LEGACY_TAG_MAP)]);

function classifyOldMaterial(name: string): "form" | "tool" {
  if (KNOWN_FORMS.has(name)) return "form";
  // 含"玩具""手""棒""環""杯""丹""藥""其他" → tool
  if (/玩具|手|其他|棒|環|\u73af|杯|丹|藥|\u836f/.test(name)) return "tool"; // \u73af、\u836f：舊資料的簡體「環」「藥」
  return "tool"; // 默認歸道具
}

function splitMaterials(materials: string[] | undefined): { forms: string[]; tools: string[] } {
  if (!Array.isArray(materials) || materials.length === 0) {
    return { forms: [], tools: [] };
  }
  const forms: string[] = [];
  const tools: string[] = [];
  for (const m of materials) {
    const bucket = classifyOldMaterial(m);
    if (bucket === "form") forms.push(m);
    else tools.push(m);
  }
  return { forms, tools };
}

/** 高潮次數上限，避免誤輸入造成統計異常 */
export const MAX_ORGASMS = 99;

/** 把任意值轉成合法的高潮次數（0 ~ MAX_ORGASMS 的整數）；無效時回傳 undefined */
export function normalizeOrgasms(v: unknown): number | undefined {
  if (v == null || v === "") return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.min(MAX_ORGASMS, Math.round(n));
}

/** 舊版或外部匯入的紀錄：欄位可能缺漏或型別不符 */
type LegacyRecord = Partial<Record<keyof RecordEntry, unknown>> & { materials?: unknown };

const toStringList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/**
 * 把任意來源（舊版持久化資料 / 匯入的備份檔）的紀錄正規化為 RecordEntry。
 * 時間戳無效者回傳 null（交由呼叫端過濾），避免統計與圖表出現 NaN。
 */
export function normalizeRecord(raw: unknown): RecordEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as LegacyRecord;
  const isValidTs = (v: number) => Number.isFinite(v) && v > 0;
  // 發生時間缺失時退回建立時間，盡量保住使用者的紀錄；兩者皆無效才捨棄
  const timestamp = isValidTs(Number(r.timestamp)) ? Number(r.timestamp) : Number(r.createdAt);
  if (!isValidTs(timestamp)) return null;
  // 兼容舊格式：只有 materials，拆分為 forms / tools
  const { forms: f2, tools: t2 } = splitMaterials(toStringList(r.materials));
  const createdAt = Number(r.createdAt);
  const duration = Number(r.duration);
  // v7 之前沒有類型欄位：一律視為自慰（solo）
  const kind: RecordKind = r.kind === "partner" ? "partner" : "solo";
  // v9：高潮次數，非負整數；缺漏或無效時保持未記錄
  const orgasms = normalizeOrgasms(r.orgasms);
  return {
    id: typeof r.id === "string" && r.id ? r.id : genId(),
    timestamp,
    kind,
    duration: Number.isFinite(duration) && duration > 0 ? duration : 0,
    forms: mapLegacyTags([...toStringList(r.forms), ...f2]),
    tools: mapLegacyTags([...toStringList(r.tools), ...t2]),
    partners: [...new Set(toStringList(r.partners))],
    acts: [...new Set(toStringList(r.acts))],
    note: typeof r.note === "string" && r.note ? r.note : undefined,
    ...(orgasms !== undefined ? { orgasms } : {}),
    createdAt: isValidTs(createdAt) ? createdAt : timestamp,
    // 舊數據（v5 之前）沒有來源標記，一律按"補錄"計
    isTimerEntry: r.isTimerEntry === true,
  };
}

export function normalizeRecords(list: unknown): RecordEntry[] {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeRecord).filter((r): r is RecordEntry => r !== null);
}

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

/** 選項庫：欄位存在就尊重使用者的內容（包含清空）；只有舊資料完全沒有這個欄位才補預設值 */
function library(v: unknown, fallback: string[]): string[] {
  return Array.isArray(v) ? [...new Set(mapLegacyTags(toStringList(v)))] : [...fallback];
}

function normalizePresets(v: unknown): Preset[] {
  if (!Array.isArray(v)) return DEFAULT_PRESETS;
  return v
    .filter((p): p is Record<string, unknown> => !!p && typeof p === "object" && typeof (p as Preset).name === "string")
    .map((p) => ({
      id: typeof p.id === "string" && p.id ? p.id : genId(),
      name: mapLegacyTag(p.name as string),
      forms: mapLegacyTags(toStringList(p.forms)),
      tools: mapLegacyTags(toStringList(p.tools)),
    }));
}

function normalizeReminder(raw: unknown): Settings["reminder"] {
  const d = DEFAULT_SETTINGS.reminder;
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const hours = Number(r.intervalHours);
  return {
    enabled: r.enabled === true,
    sound: typeof r.sound === "boolean" ? r.sound : d.sound,
    mode: r.mode === "weekly" || r.mode === "interval" ? r.mode : "daily",
    time: typeof r.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) ? r.time : d.time,
    weekdays: Array.isArray(r.weekdays) ? WEEKDAYS.filter((w) => (r.weekdays as unknown[]).includes(w)) : [...d.weekdays],
    intervalHours: Number.isFinite(hours) && hours >= 1 ? Math.min(720, Math.round(hours)) : d.intervalHours,
  };
}

function normalizeLock(raw: unknown): LockConfig {
  const l = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const passwordHash = typeof l.passwordHash === "string" && l.passwordHash ? l.passwordHash : undefined;
  return {
    // 沒有雜湊就不可能解鎖，不能視為已啟用
    enabled: l.enabled === true && !!passwordHash,
    ...(passwordHash ? { passwordHash } : {}),
    // v10：退到背景多久後自動上鎖
    autoLockSeconds: AUTO_LOCK_OPTIONS.includes(l.autoLockSeconds as number | null)
      ? (l.autoLockSeconds as number | null)
      : DEFAULT_AUTO_LOCK_SECONDS,
  };
}

/** 任意來源的設定 → 完整的 Settings（已廢棄或不認得的欄位會被捨棄） */
export function normalizeSettings(raw: unknown): Settings {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    forms: library(s.forms, DEFAULT_FORMS),
    tools: library(s.tools, DEFAULT_TOOLS),
    // v7：親熱紀錄的對象庫與行為庫
    partners: library(s.partners, []),
    acts: library(s.acts, DEFAULT_ACTS),
    presets: normalizePresets(s.presets),
    reminder: normalizeReminder(s.reminder),
    lock: normalizeLock(s.lock),
    showFloatingTimer: typeof s.showFloatingTimer === "boolean" ? s.showFloatingTimer : true,
    overlayTimer: typeof s.overlayTimer === "boolean" ? s.overlayTimer : true,
  };
}

/** zustand persist 的 migrate：任何舊版本（或版本缺失）→ 目前結構 */
export function migratePersisted(raw: unknown): { records: RecordEntry[]; settings: Settings } {
  const p = (raw && typeof raw === "object" ? raw : {}) as { records?: unknown; settings?: unknown };
  return { records: normalizeRecords(p.records), settings: normalizeSettings(p.settings) };
}
