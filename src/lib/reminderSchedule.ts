import type { ReminderConfig } from "@/types";

/**
 * 提醒時間的計算（純函式，方便測試）。
 *
 * 原生端不可使用 `schedule: { at, repeats: true }`：外掛會把「現在到首次觸發的間隔」
 * 當成重複週期（LocalNotificationManager.triggerScheduledNotification），
 * 21:50 設定 22:00 的提醒就會變成每 10 分鐘響一次。每天 / 每週一律用 `on`（類 cron），
 * 並指定 second: 0，否則外掛會沿用排程當下的秒數。
 */

export const ID_DAILY = 1001;
export const ID_WEEKLY_BASE = 1100; // 1100 + weekday(0-6)
export const ID_INTERVAL_BASE = 1200; // 1200..1299
/** 無法用每日循環表示的間隔（例如 5 小時、48 小時），預先排定的次數；Android 每個 App 最多 500 個鬧鐘 */
export const INTERVAL_SLOTS = 100;

const HOUR_MS = 3_600_000;
/** 網頁版每分鐘檢查一次；分頁在背景時計時器會被延後，超過這個時間就當作錯過，不再補發 */
const WEB_GRACE_MS = 5 * 60_000;

export interface ReminderSchedule {
  id: number;
  /** 預排的最後一則：之後不會再響，內文要請使用者開啟 App 續排 */
  last?: true;
  schedule:
    | { on: { weekday?: number; hour: number; minute: number; second: 0 }; allowWhileIdle: true }
    | { at: Date; allowWhileIdle: true };
}

/** 把 "HH:mm" 拆成數字；格式不對時退回 22:00 */
export function parseTime(time: string): [number, number] {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!m) return [22, 0];
  return [Number(m[1]), Number(m[2])];
}

export function intervalMs(reminder: ReminderConfig): number {
  return Math.max(1, Math.min(720, reminder.intervalHours || 24)) * HOUR_MS;
}

/** 間隔模式：從 anchor 起每隔 N 小時一次，取 now 之後的 count 個時間點 */
export function nextIntervalTimes(anchor: number, ms: number, now: number, count: number): number[] {
  const first = Math.max(1, Math.floor((now - anchor) / ms) + 1);
  return Array.from({ length: count }, (_, i) => anchor + (first + i) * ms);
}

/** 依設定產生原生排程；未開啟或沒選任何一天時回傳空陣列 */
export function buildNativeSchedules(reminder: ReminderConfig, anchor: number, now: number): ReminderSchedule[] {
  if (!reminder.enabled) return [];
  if (reminder.mode === "interval") {
    const ms = intervalMs(reminder);
    const hours = ms / HOUR_MS;
    // 能整除一天的間隔，每天的時刻都相同，用 on 每日循環，不必靠開啟 App 補排
    if (24 % hours === 0) {
      const start = new Date(anchor);
      return Array.from({ length: 24 / hours }, (_, i) => ({
        id: ID_INTERVAL_BASE + i,
        schedule: {
          on: { hour: (start.getHours() + i * hours) % 24, minute: start.getMinutes(), second: 0 },
          allowWhileIdle: true,
        },
      }));
    }
    return nextIntervalTimes(anchor, ms, now, INTERVAL_SLOTS).map((at, i) => ({
      id: ID_INTERVAL_BASE + i,
      ...(i === INTERVAL_SLOTS - 1 ? { last: true as const } : {}),
      schedule: { at: new Date(at), allowWhileIdle: true },
    }));
  }
  const [hour, minute] = parseTime(reminder.time);
  if (reminder.mode === "daily") {
    return [{ id: ID_DAILY, schedule: { on: { hour, minute, second: 0 }, allowWhileIdle: true } }];
  }
  return reminder.weekdays.map((w) => ({
    id: ID_WEEKLY_BASE + w,
    // 外掛的 weekday 為 1=週日 … 7=週六，本 App 為 0=週日 … 6=週六
    schedule: { on: { weekday: w + 1, hour, minute, second: 0 }, allowWhileIdle: true },
  }));
}

/**
 * 網頁版：目前是否該發提醒。回傳這次觸發的識別 key（呼叫端記下來避免重複），不該發則回傳 null。
 */
export function webReminderDue(reminder: ReminderConfig, anchor: number, now: Date): string | null {
  if (!reminder.enabled) return null;
  const ts = now.getTime();
  if (reminder.mode === "interval") {
    const ms = intervalMs(reminder);
    const tick = Math.floor((ts - anchor) / ms);
    if (tick < 1 || ts - (anchor + tick * ms) > WEB_GRACE_MS) return null;
    return `interval:${anchor + tick * ms}`;
  }
  if (reminder.mode === "weekly" && !reminder.weekdays.includes(now.getDay())) return null;
  const [hour, minute] = parseTime(reminder.time);
  const at = new Date(now);
  at.setHours(hour, minute, 0, 0);
  const late = ts - at.getTime();
  if (late < 0 || late > WEB_GRACE_MS) return null;
  return `time:${at.getTime()}`;
}
