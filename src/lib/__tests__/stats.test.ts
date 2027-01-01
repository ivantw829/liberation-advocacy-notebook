import { describe, expect, it } from "vitest";
import { normalizeRecord } from "@/lib/normalize";
import { dailyStats, regularityScore, sinceLast, streakDays, totalStats } from "@/lib/stats";

const now = new Date(2026, 11, 22, 20, 0);
const at = (daysAgo: number, hour = 12) =>
  normalizeRecord({ timestamp: new Date(2026, 11, 22 - daysAgo, hour).getTime(), duration: 10 })!;

describe("統計", () => {
  it("連續天數：今天還沒記錄時從昨天算起", () => {
    expect(streakDays([at(0), at(1), at(2)], now)).toBe(3);
    expect(streakDays([at(1), at(2)], now)).toBe(2);
    expect(streakDays([at(2)], now)).toBe(0);
  });

  it("每日統計依日曆日分桶", () => {
    const days = dailyStats([at(0, 0), at(0, 23), at(6), at(7)], 7, now);
    expect(days.map((d) => d.count)).toEqual([1, 0, 0, 0, 0, 0, 2]);
  });

  it("距上次：略過未來時間的紀錄", () => {
    expect(sinceLast([at(0, 18), at(-3)], now)).toBe(2 * 3_600_000);
    expect(sinceLast([at(-3)], now)).toBeNull();
    expect(sinceLast([], now)).toBeNull();
  });

  it("平均間隔與規律性", () => {
    expect(totalStats([at(0), at(2), at(4)]).avgIntervalMs).toBe(2 * 86_400_000);
    expect(regularityScore([at(0), at(2)], now)).toBeNull();
    expect(regularityScore([at(0), at(2), at(4)], now)).toBe(100);
  });
});
