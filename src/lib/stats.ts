import type { RecordEntry, RecordKind } from "@/types";
import { addDays, isFuture, isSameDay, lastNDays, startOfDay } from "./date";
import { t } from "@/lib/i18n";

export interface DayCount {
  day: number; // 當天 0 點時間戳
  count: number;
  totalMinutes: number;
}

/** 近 N 天每日統計 */
export function dailyStats(records: RecordEntry[], days: number, now: Date = new Date()): DayCount[] {
  const daysArr = lastNDays(days, now);
  const buckets = new Map<number, DayCount>(
    daysArr.map((day) => [day, { day, count: 0, totalMinutes: 0 }]),
  );
  // 單次掃描分桶，避免每一天都重掃全部紀錄
  const from = daysArr[0];
  for (const r of records) {
    if (r.timestamp < from) continue;
    const bucket = buckets.get(startOfDay(r.timestamp));
    if (!bucket) continue;
    bucket.count++;
    bucket.totalMinutes += r.duration;
  }
  return daysArr.map((day) => buckets.get(day)!);
}

/** 今日統計 */
export function todayStats(records: RecordEntry[], now: Date = new Date()) {
  const list = records.filter((r) => isSameDay(r.timestamp, now));
  return {
    count: list.length,
    totalMinutes: list.reduce((s, r) => s + r.duration, 0),
  };
}

/** 距上一次的間隔（毫秒），無記錄返回 null；舊版可能存入未來時間的紀錄，略過不計 */
export function sinceLast(records: RecordEntry[], now: Date = new Date()): number | null {
  let latest = -Infinity;
  for (const r of records) if (r.timestamp > latest && !isFuture(r.timestamp, now.getTime())) latest = r.timestamp;
  return latest === -Infinity ? null : Math.max(0, now.getTime() - latest);
}

/** 總統計 */
export function totalStats(records: RecordEntry[]) {
  const count = records.length;
  const totalMinutes = records.reduce((s, r) => s + r.duration, 0);
  const avgMinutes = count > 0 ? Math.round(totalMinutes / count) : 0;

  // 平均間隔
  let avgIntervalMs = 0;
  if (records.length >= 2) {
    const sorted = [...records].sort((a, b) => a.timestamp - b.timestamp);
    // 相鄰間隔的平均值 = (最後一筆 − 第一筆) / (筆數 − 1)
    avgIntervalMs = (sorted[sorted.length - 1].timestamp - sorted[0].timestamp) / (sorted.length - 1);
  }

  return { count, totalMinutes, avgMinutes, avgIntervalMs };
}

/** 24 小時時段分布，返回長度 24 的數組，每項為該時段次數 */
export function hourlyDistribution(records: RecordEntry[]): number[] {
  const buckets = new Array(24).fill(0);
  for (const r of records) {
    buckets[new Date(r.timestamp).getHours()]++;
  }
  return buckets;
}

function frequency(lists: (string[] | undefined)[]): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const list of lists) {
    for (const m of list ?? []) map.set(m, (map.get(m) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

/** 形式使用頻次，返回 [{ name, count }] 按次數降序 */
export function formFrequency(records: RecordEntry[]): { name: string; count: number }[] {
  return frequency(records.map((r) => r.forms));
}

/** 道具使用頻次，返回 [{ name, count }] 按次數降序 */
export function toolFrequency(records: RecordEntry[]): { name: string; count: number }[] {
  return frequency(records.map((r) => r.tools));
}

/** 對象出現次數（僅親熱紀錄有值），按次數降序 */
export function partnerFrequency(records: RecordEntry[]): { name: string; count: number }[] {
  return frequency(records.map((r) => r.partners));
}

/** 行為出現次數（僅親熱紀錄有值），按次數降序 */
export function actFrequency(records: RecordEntry[]): { name: string; count: number }[] {
  return frequency(records.map((r) => r.acts));
}

/** 依類型篩選紀錄；"all" 回傳原陣列（保留參照以利 memo） */
export function filterByKind(records: RecordEntry[], kind: "all" | RecordKind): RecordEntry[] {
  return kind === "all" ? records : records.filter((r) => r.kind === kind);
}

/** 各類型的筆數 */
export function kindCounts(records: RecordEntry[]): Record<RecordKind, number> {
  const out: Record<RecordKind, number> = { solo: 0, partner: 0 };
  for (const r of records) out[r.kind]++;
  return out;
}

/**
 * 規律性評分（0-100）
 * 基於近 30 天相鄰記錄間隔的標準差：標準差越小越規律，分數越高。
 * 記錄少於 3 條不評分。
 */
export function regularityScore(records: RecordEntry[], now: Date = new Date()): number | null {
  const since = addDays(now, -29);
  const recent = records.filter((r) => r.timestamp >= since).sort((a, b) => a.timestamp - b.timestamp);
  if (recent.length < 3) return null;

  const gaps: number[] = [];
  for (let i = 1; i < recent.length; i++) {
    gaps.push(recent[i].timestamp - recent[i - 1].timestamp);
  }
  const mean = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  const variance = gaps.reduce((s, g) => s + (g - mean) ** 2, 0) / gaps.length;
  const std = Math.sqrt(variance);

  if (mean === 0) return 0;
  const cv = std / mean; // 變異係數
  // cv 越小越規律。cv=0 → 100分；cv>=1 → 0分
  const score = Math.max(0, Math.min(100, Math.round((1 - Math.min(cv, 1)) * 100)));
  return score;
}

/** 根據評分給出建議文案 */
export function regularityAdvice(score: number | null, avgIntervalMs: number): string {
  if (score === null) return t('stats.needMoreRecords');
  if (avgIntervalMs === 0) return t('stats.keepRecording');
  const intervalHours = avgIntervalMs / 3600000;
  if (score >= 75) {
    return intervalHours > 0
      ? t('stats.stableWithInterval', intervalHours.toFixed(1))
      : t('stats.stable');
  }
  if (score >= 45) {
    return t('stats.mostlyRegular');
  }
  return t('stats.irregular');
}

/** 連續記錄天數（streak）：連續有記錄的天數，含今天或昨天 */
export function streakDays(records: RecordEntry[], now: Date = new Date()): number {
  if (records.length === 0) return 0;
  const daysWithRecords = new Set(
    records.map((r) => startOfDay(r.timestamp)),
  );
  let streak = 0;
  let cursor = startOfDay(now);
  // 若今天還沒記錄，從昨天開始算（保留連續記錄的認定）
  if (!daysWithRecords.has(cursor)) {
    cursor = addDays(cursor, -1);
  }
  while (daysWithRecords.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
