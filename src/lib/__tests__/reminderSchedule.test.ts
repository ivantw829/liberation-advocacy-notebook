import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/lib/normalize";
import { buildNativeSchedules, INTERVAL_SLOTS, webReminderDue } from "@/lib/reminderSchedule";
import type { ReminderConfig } from "@/types";

const HOUR = 3_600_000;
const reminder = (patch: Partial<ReminderConfig>): ReminderConfig => ({ ...DEFAULT_SETTINGS.reminder, enabled: true, ...patch });

describe("buildNativeSchedules", () => {
  it("每天與每週都用 on 排程，不使用會算錯週期的 at + repeats", () => {
    const daily = buildNativeSchedules(reminder({ time: "22:05" }), 0, Date.now());
    expect(daily).toEqual([{ id: 1001, schedule: { on: { hour: 22, minute: 5, second: 0 }, allowWhileIdle: true } }]);
  });

  it("每週：星期換算成外掛的 1=週日 … 7=週六", () => {
    const weekly = buildNativeSchedules(reminder({ mode: "weekly", weekdays: [0, 6], time: "08:00" }), 0, Date.now());
    expect(weekly.map((n) => [n.id, "on" in n.schedule && n.schedule.on.weekday])).toEqual([[1100, 1], [1106, 7]]);
  });

  it("間隔：從起算點往後排，不會因為重開 App 而延後", () => {
    const list = buildNativeSchedules(reminder({ mode: "interval", intervalHours: 6 }), 0, 7 * HOUR);
    const times = list.map((n) => "at" in n.schedule && n.schedule.at.getTime());
    expect(list).toHaveLength(INTERVAL_SLOTS);
    expect(times.slice(0, 2)).toEqual([12 * HOUR, 18 * HOUR]);
  });

  it("關閉或沒選任何一天時不排程", () => {
    expect(buildNativeSchedules(reminder({ enabled: false }), 0, 0)).toEqual([]);
    expect(buildNativeSchedules(reminder({ mode: "weekly", weekdays: [] }), 0, 0)).toEqual([]);
  });
});

describe("webReminderDue", () => {
  const at = (h: number, m: number) => new Date(2026, 11, 22, h, m); // 週二

  it("到點後五分鐘內提醒，同一次的 key 相同", () => {
    const r = reminder({ time: "22:00" });
    expect(webReminderDue(r, 0, at(21, 59))).toBeNull();
    expect(webReminderDue(r, 0, at(22, 0))).toBe(webReminderDue(r, 0, at(22, 4)));
    expect(webReminderDue(r, 0, at(22, 6))).toBeNull();
  });

  it("每週只在選定的日子提醒", () => {
    expect(webReminderDue(reminder({ mode: "weekly", weekdays: [2], time: "22:00" }), 0, at(22, 0))).not.toBeNull();
    expect(webReminderDue(reminder({ mode: "weekly", weekdays: [3], time: "22:00" }), 0, at(22, 0))).toBeNull();
  });

  it("間隔：剛開啟時不提醒，滿一個間隔才提醒", () => {
    const r = reminder({ mode: "interval", intervalHours: 2 });
    const anchor = at(10, 0).getTime();
    expect(webReminderDue(r, anchor, at(10, 0))).toBeNull();
    expect(webReminderDue(r, anchor, at(11, 0))).toBeNull();
    expect(webReminderDue(r, anchor, at(12, 1))).not.toBeNull();
  });
});
