import { describe, expect, it } from "vitest";
import {
  countNew,
  isBackupDue,
  mergeBackup,
  parseBackup,
  replaceWithBackup,
  serializeBackup,
} from "@/lib/backupFormat";
import { DEFAULT_SETTINGS, normalizeRecord } from "@/lib/normalize";
import type { RecordEntry, Settings } from "@/types";

const rec = (id: string, extra: object = {}): RecordEntry =>
  normalizeRecord({ id, timestamp: 1000, createdAt: 1000, duration: 5, ...extra })!;
const locked: Settings = { ...DEFAULT_SETTINGS, lock: { enabled: true, passwordHash: "secret-hash", autoLockSeconds: 0 } };

describe("備份檔格式", () => {
  it("匯出再匯入，紀錄與設定一致，且不含密碼鎖", () => {
    const settings: Settings = { ...locked, partners: ["小明"], acts: [] };
    const text = serializeBackup([rec("a", { note: "備註" })], settings, "0.7.0");
    expect(text).not.toContain("secret-hash");
    expect(text).not.toContain("autoLockSeconds");
    const parsed = parseBackup(text)!;
    expect(parsed.records).toEqual([rec("a", { note: "備註" })]);
    expect(parsed.settings).toMatchObject({ partners: ["小明"], acts: [] });
    expect(parsed.settings!.lock.enabled).toBe(false);
  });

  it("相容舊版：直接是紀錄陣列", () => {
    const parsed = parseBackup(JSON.stringify([rec("a"), { broken: true }]))!;
    expect(parsed.records.map((r) => r.id)).toEqual(["a"]);
    expect(parsed.settings).toBeUndefined();
    expect(parsed.skipped).toBe(1);
  });

  it("拒絕不是備份的檔案", () => {
    for (const text of ["不是 JSON", "{}", "[]", "null", '{"records":[]}', '[{"foo":1}]']) {
      expect(parseBackup(text)).toBeNull();
    }
  });
});

describe("合併與取代", () => {
  const current = { records: [rec("a", { note: "本機" })], settings: { ...locked, forms: ["影片"] } };
  const backup = {
    records: [rec("a", { note: "備份" }), rec("b"), rec("b")],
    settings: { ...DEFAULT_SETTINGS, forms: ["影片", "漫畫"] },
    skipped: 0,
  };

  it("合併：同 id 保留本機版本，選項取聯集，密碼鎖不變", () => {
    const next = mergeBackup(current, backup);
    expect(next.records.map((r) => [r.id, r.note])).toEqual([["a", "本機"], ["b", undefined]]);
    expect(next.settings.forms).toEqual(["影片", "漫畫"]);
    expect(next.settings.lock).toEqual(locked.lock);
    expect(countNew(current.records, backup.records)).toBe(1);
  });

  it("取代：內容換成備份，密碼鎖仍維持本機設定", () => {
    const next = replaceWithBackup(current, backup);
    expect(next.records.map((r) => r.id)).toEqual(["a", "b"]);
    expect(next.records[0].note).toBe("備份");
    expect(next.settings.lock).toEqual(locked.lock);
  });

  it("舊格式沒有設定時，取代只換紀錄", () => {
    expect(replaceWithBackup(current, { records: [rec("c")], skipped: 0 }).settings).toBe(current.settings);
  });
});

describe("isBackupDue", () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  const at = (d: number) => rec("r" + d, { createdAt: d * DAY });

  it("從未備份：第一筆紀錄滿 30 天才提醒", () => {
    const meta = { lastBackupAt: null, dismissedAt: null };
    expect(isBackupDue([], meta, now)).toBe(false);
    expect(isBackupDue([at(80)], meta, now)).toBe(false);
    expect(isBackupDue([at(60)], meta, now)).toBe(true);
  });

  it("備份過：超過 30 天且有新紀錄才提醒", () => {
    const meta = { lastBackupAt: 60 * DAY, dismissedAt: null };
    expect(isBackupDue([at(50)], meta, now)).toBe(false);
    expect(isBackupDue([at(50), at(90)], meta, now)).toBe(true);
    expect(isBackupDue([at(90)], { ...meta, lastBackupAt: 80 * DAY }, now)).toBe(false);
  });

  it("關閉後 30 天內不再出現", () => {
    expect(isBackupDue([at(10)], { lastBackupAt: null, dismissedAt: 90 * DAY }, now)).toBe(false);
    expect(isBackupDue([at(10)], { lastBackupAt: null, dismissedAt: 60 * DAY }, now)).toBe(true);
  });
});
