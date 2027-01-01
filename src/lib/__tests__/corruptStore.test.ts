import { describe, expect, it } from "vitest";
import { redactLock, salvageRecords } from "@/lib/corruptStore";
import { DEFAULT_SETTINGS, normalizeRecord } from "@/lib/normalize";

const record = (id: string, note?: string) =>
  normalizeRecord({ id, timestamp: 1_790_000_000_000, duration: 10, forms: ["想像"], note })!;
const store = (notes: (string | undefined)[]) =>
  JSON.stringify({ state: { records: notes.map((n, i) => record(`r${i}`, n)), settings: DEFAULT_SETTINGS }, version: 10 });
const ids = (raw: string) => salvageRecords(raw).map((r) => r.id);

describe("救回損毀的紀錄", () => {
  it("內容中途截斷時，取回前面完整的紀錄", () => {
    const raw = store([undefined, undefined, undefined]);
    expect(ids(raw.slice(0, raw.indexOf('"r2"') + 2))).toEqual(["r0", "r1"]);
  });

  it("中間一筆壞掉時，前後的紀錄都能取回，也不會把設定當成紀錄", () => {
    const raw = store([undefined, "壞掉", undefined]);
    expect(ids(raw.replace('"壞掉"', '"壞掉'))).toEqual(["r0", "r2"]);
  });

  it("備註含大括號與引號時內容不變", () => {
    const note = '他說 "{好}" } \\ {';
    expect(salvageRecords(`${store([note])}x`)[0].note).toBe(note);
  });

  it("完全無法辨識時回傳空陣列", () => {
    expect(salvageRecords("not json {{{")).toEqual([]);
  });
});

it("匯出原始內容時移除密碼鎖雜湊，截斷在雜湊中間也一樣", () => {
  expect(redactLock('{"lock":{"passwordHash":"abc123","enabled":true}}')).not.toContain("abc123");
  expect(redactLock('{"lock":{"passwordHash":"abc1')).not.toContain("abc1");
});
