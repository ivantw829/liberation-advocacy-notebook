import { describe, expect, it } from "vitest";
import { addMonths, localDateStamp } from "@/lib/date";

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime();

describe("addMonths", () => {
  it("月底翻到短月份時停在該月最後一天，不會跳過 2 月", () => {
    expect(addMonths(day(2026, 1, 31), 1)).toBe(day(2026, 2, 28));
    expect(addMonths(day(2024, 1, 31), 1)).toBe(day(2024, 2, 29));
    expect(addMonths(day(2026, 3, 31), -1)).toBe(day(2026, 2, 28));
  });

  it("可跨年，並處理閏年的 2/29", () => {
    expect(addMonths(day(2026, 12, 15), 1)).toBe(day(2027, 1, 15));
    expect(addMonths(day(2024, 2, 29), 12)).toBe(day(2025, 2, 28));
  });
});

describe("localDateStamp", () => {
  it("使用本地日期：臺灣早上 7 點仍是當天", () => {
    expect(localDateStamp(new Date(2026, 11, 22, 7, 0))).toBe("2026-12-22");
  });
});
