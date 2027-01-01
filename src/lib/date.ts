// 日期與時間相關工具
import { t, LOCALE } from "@/lib/i18n";

/** Date.getDay()（0=週日）→ 字典 key（calendar.weekday1=週一 … weekday7=週日） */
const WEEKDAY_KEYS = [
  "calendar.weekday7",
  "calendar.weekday1",
  "calendar.weekday2",
  "calendar.weekday3",
  "calendar.weekday4",
  "calendar.weekday5",
  "calendar.weekday6",
];

/** 當天 0 點的時間戳（毫秒） */
export function startOfDay(d: Date | number): number {
  const date = typeof d === "number" ? new Date(d) : new Date(d);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** 兩個日期是否同一天 */
export function isSameDay(a: Date | number, b: Date | number): boolean {
  const da = typeof a === "number" ? new Date(a) : a;
  const db = typeof b === "number" ? new Date(b) : b;
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

/** 往前/往後平移 N 天後的 0 點時間戳（以日曆日計算，不受夏令時間影響） */
export function addDays(d: Date | number, days: number): number {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

/** 返回近 N 天（含今天）每日的 0 點時間戳數組，舊 → 新 */
export function lastNDays(n: number, today: Date = new Date()): number[] {
  const arr: number[] = [];
  for (let i = n - 1; i >= 0; i--) {
    arr.push(addDays(today, -i));
  }
  return arr;
}

/** 星期幾的短名（依目前語系：一 / Mon） */
export function weekdayShort(d: Date | number): string {
  const date = typeof d === "number" ? new Date(d) : d;
  return t(WEEKDAY_KEYS[date.getDay()]);
}

/** 帶前綴的星期標籤（週一 / 週一 / Mon） */
export function weekdayLabel(d: Date | number): string {
  return t("date.weekdayLabel", weekdayShort(d));
}

/** 依 getDay() 編號（0=週日）取星期短名 */
export function weekdayShortByIndex(day: number): string {
  return t(WEEKDAY_KEYS[((day % 7) + 7) % 7]);
}

/** 月份短名（3月 / Mar），month 為 1–12 */
export function monthShort(month: number): string {
  try {
    return new Intl.DateTimeFormat(LOCALE, { month: "short" }).format(new Date(2000, month - 1, 1));
  } catch {
    return String(month);
  }
}

/** 時段問候：返回時段名與一句陪伴的話 */
export function greeting(d: Date = new Date()): { period: string; subtitle: string } {
  const h = d.getHours();
  if (h < 5) return { period: t('date.periods.lateNight'), subtitle: t('date.greetings.lateNight') };
  if (h < 11) return { period: t('date.periods.morning'), subtitle: t('date.greetings.morning') };
  if (h < 13) return { period: t('date.periods.noon'), subtitle: t('date.greetings.noon') };
  if (h < 18) return { period: t('date.periods.afternoon'), subtitle: t('date.greetings.afternoon') };
  if (h < 22) return { period: t('date.periods.evening'), subtitle: t('date.greetings.evening') };
  return { period: t('date.periods.lateNight'), subtitle: t('date.greetings.lateNight') };
}

/** 格式化日期：2026年8月10日 */
export function formatDateCN(d: Date | number): string {
  const date = typeof d === "number" ? new Date(d) : d;
  return t('date.formatFullCN', date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** 格式化日期：8月10日 */
export function formatDateShort(d: Date | number): string {
  const date = typeof d === "number" ? new Date(d) : d;
  return t('date.formatShortCN', date.getMonth() + 1, date.getDate());
}

/** 格式化完整日期時間：2026-08-10 14:08 */
export function formatDateTime(d: Date | number): string {
  const date = typeof d === "number" ? new Date(d) : d;
  const pad = (n: number) => String(n).padStart(2, "0");
  return t('date.formatDateTime', date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate()), pad(date.getHours()), pad(date.getMinutes()));
}

/** 格式化時間：14:08 */
export function formatTime(d: Date | number): string {
  const date = typeof d === "number" ? new Date(d) : d;
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return t('date.formatTime', h, m);
}

/** 檔名用的本地日期：2026-08-10（不可用 toISOString，臺灣早上 8 點前會變成前一天） */
export function localDateStamp(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 日曆翻頁：平移 n 個月，落在不存在的日期時停在該月最後一天。
 * 直接 setMonth 會溢位：1/31 的下個月會變成 3/3，整個 2 月被跳過。
 */
export function addMonths(ts: number, n: number): number {
  const d = new Date(ts);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d.getTime();
}

/** 用於 datetime-local input 的值：2026-08-10T14:08 */
export function toDatetimeLocalValue(d: Date | number): string {
  const date = typeof d === "number" ? new Date(d) : new Date(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 是否為未來時間；容許一分鐘誤差，因為時間欄位只到分鐘，畫面上的「現在」也每分鐘才更新 */
export function isFuture(ts: number, now: number = Date.now()): boolean {
  return ts > now + 60_000;
}

/** 把 datetime-local 的值解析為時間戳 */
export function fromDatetimeLocalValue(v: string): number {
  return new Date(v).getTime();
}

/**
 * 把分鐘時長格式化為可讀：1小時20分 / 45分 / 30秒 / 無
 * coarse：用於累計、平均等統計值，省略秒數（1時30分、19分），避免數字過長換行
 */
export function formatDuration(minutes: number, opts?: { coarse?: boolean }): string {
  if (!minutes || minutes <= 0) return t('date.none');
  if (opts?.coarse && minutes >= 1) {
    const totalMin = Math.round(minutes);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h > 0 && m > 0) return t("date.durationHM", h, m);
    if (h > 0) return t("date.durationH", h);
    return t("date.durationM", m);
  }
  const totalSec = Math.round(minutes * 60);
  if (totalSec < 60) return t('date.durationSeconds', totalSec);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0 && m > 0 && s > 0) return t("date.durationHMS", h, m, s);
  if (h > 0 && m > 0) return t("date.durationHM", h, m);
  if (h > 0) return t("date.durationH", h);
  if (m > 0 && s > 0) return t("date.durationMS", m, s);
  return t("date.durationM", m);
}

/** 徽章用的精簡時長：45秒 / 2.5分 / 14分 / 1時5分（最多兩段，適合窄空間） */
export function formatDurationCompact(minutes: number): string {
  if (!minutes || minutes <= 0) return t("date.none");
  const totalSec = Math.round(minutes * 60);
  if (totalSec < 60) return t("date.durationSeconds", totalSec);
  if (minutes < 60) {
    const v = Math.round(minutes * 10) / 10;
    return t("date.durationM", Number.isInteger(v) ? v : v.toFixed(1));
  }
  return formatDuration(minutes, { coarse: true });
}

/** 把毫秒間隔格式化為「經過多久」：26小時30分 / 45分鐘（不帶「前」，用於已標示「距上次」「平均間隔」的欄位） */
export function formatElapsed(ms: number): string {
  if (ms < 0) ms = 0;
  const min = Math.floor(ms / 60000);
  if (min < 1) return t("common.justNow");
  if (min < 60) return t("date.elapsedMinutes", min);
  const hours = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? t("date.elapsedHM", hours, m) : t("date.elapsedH", hours);
}

/** 依日期分組用的標題：今天 / 昨天 / 12月8日 */
export function dayHeading(ts: number, now: Date = new Date()): string {
  if (isSameDay(ts, now)) return t("date.today");
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(ts, yesterday)) return t("date.yesterday");
  const d = new Date(ts);
  if (d.getFullYear() !== now.getFullYear()) return formatDateCN(d);
  return formatDateShort(d);
}

/** 相對當前的時間描述（用於記錄項） */
export function relativeTime(ts: number, now: Date = new Date()): string {
  if (isSameDay(ts, now)) return t('date.relativeToday', formatTime(ts));
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(ts, yesterday)) return t('date.relativeYesterday', formatTime(ts));
  return `${formatDateShort(ts)} ${formatTime(ts)}`;
}
