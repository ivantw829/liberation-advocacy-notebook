import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, migratePersisted, normalizeRecord, normalizeSettings } from "@/lib/normalize";

describe("normalizeRecord", () => {
  it("把只有 materials 的舊紀錄拆成形式與道具", () => {
    const r = normalizeRecord({ id: "a", timestamp: 1000, duration: 5, materials: ["影片", "手"] });
    expect(r).toMatchObject({ id: "a", kind: "solo", forms: ["影片"], tools: ["手"], isTimerEntry: false, createdAt: 1000 });
  });

  it("時間無效時退回建立時間，兩者都無效才捨棄", () => {
    expect(normalizeRecord({ timestamp: "x", createdAt: 2000 })?.timestamp).toBe(2000);
    expect(normalizeRecord({ timestamp: null })).toBeNull();
    expect(normalizeRecord("壞掉的資料")).toBeNull();
  });

  it("修正不合法的時長與高潮次數", () => {
    expect(normalizeRecord({ timestamp: 1, duration: -3, orgasms: 500 })).toMatchObject({ duration: 0, orgasms: 99 });
    expect(normalizeRecord({ timestamp: 1, duration: "abc", orgasms: -1 })).not.toHaveProperty("orgasms");
  });
});

describe("migratePersisted", () => {
  it("v9 升級到 v10：保留紀錄與密碼鎖，補上自動上鎖預設值", () => {
    const { records, settings } = migratePersisted({
      records: [{ id: "a", timestamp: 1000, createdAt: 1000, duration: 3, kind: "partner", partners: ["小明"], isTimerEntry: true }],
      settings: { ...DEFAULT_SETTINGS, lock: { enabled: true, passwordHash: "abc" } },
    });
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ kind: "partner", partners: ["小明"], isTimerEntry: true });
    expect(settings.lock).toEqual({ enabled: true, passwordHash: "abc", autoLockSeconds: 60 });
  });

  it("使用者清空的選項庫不會被補回預設值，缺少欄位才補", () => {
    const { settings } = migratePersisted({ records: [], settings: { forms: [], presets: [] } });
    expect(settings.forms).toEqual([]);
    expect(settings.presets).toEqual([]);
    expect(settings.tools).toEqual(DEFAULT_SETTINGS.tools);
  });

  it("完全損毀的資料回到預設值", () => {
    expect(migratePersisted(null)).toEqual({ records: [], settings: DEFAULT_SETTINGS });
  });
});

describe("normalizeSettings", () => {
  it("保留合法的自動上鎖時間（含只在重新開啟時），其餘用預設", () => {
    const lock = (autoLockSeconds: unknown) => normalizeSettings({ lock: { autoLockSeconds } }).lock.autoLockSeconds;
    expect(lock(0)).toBe(0);
    expect(lock(null)).toBeNull();
    expect(lock(7)).toBe(60);
  });

  it("沒有雜湊的密碼鎖不算啟用，避免永遠無法解鎖", () => {
    expect(normalizeSettings({ lock: { enabled: true } }).lock.enabled).toBe(false);
  });

  it("提醒設定的不合法值退回預設", () => {
    const r = normalizeSettings({ reminder: { enabled: true, time: "25:99", weekdays: [1, 9, "x"], intervalHours: 0 } }).reminder;
    expect(r).toMatchObject({ enabled: true, time: "22:00", weekdays: [1], intervalHours: 24 });
  });
});
