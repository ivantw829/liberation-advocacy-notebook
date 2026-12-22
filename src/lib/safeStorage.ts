import type { StateStorage } from "zustand/middleware";
import { toast } from "@/store/useToastStore";
import { t } from "@/lib/i18n";

/** 連續寫入失敗時，提示之間的最短間隔 */
const WARN_INTERVAL_MS = 10_000;
let lastWarnAt = 0;

function warnWriteFailed(err: unknown) {
  console.error("[storage] 寫入失敗", err);
  const now = Date.now();
  if (now - lastWarnAt < WARN_INTERVAL_MS) return;
  lastWarnAt = now;
  toast(t("storage.writeFailed"), "warn");
}

/**
 * localStorage 包裝：紀錄只有這一份，失敗時不能默默遺失。
 * - 寫入失敗（空間已滿、無痕模式限制）→ 提示使用者匯出備份
 * - 內容損毀無法解析 → 先把原始內容另存為 `<key>_corrupt`，再以預設值啟動，
 *   避免下一次寫入把可能救得回來的資料蓋掉
 */
export const safeStorage: StateStorage = {
  getItem: (name) => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(name);
      if (raw !== null) JSON.parse(raw);
      return raw;
    } catch (err) {
      console.error("[storage] 讀取失敗", err);
      try {
        if (raw) localStorage.setItem(`${name}_corrupt`, raw);
      } catch {
        /* 空間不足時無法另存，保留原 key 不動 */
      }
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch (err) {
      warnWriteFailed(err);
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name);
    } catch {
      /* 忽略 */
    }
  },
};
