/**
 * 救援損毀的紀錄（純函式，方便測試）。
 * zwba_store 無法解析時，safeStorage 會把原始內容另存為 zwba_store_corrupt；
 * 這裡從中找出仍然完整的紀錄，並產生可以安全匯出的內容。
 */
import type { RecordEntry } from "@/types";
import { normalizeRecord } from "@/lib/normalize";

export const CORRUPT_STORE_KEY = "zwba_store_corrupt";

/** 一筆紀錄是不含巢狀物件的 JSON 物件；字串內的大括號要略過 */
const FLAT_OBJECT = /\{(?:"(?:\\.|[^"\\])*"|[^{}"])*\}/g;

/** 逐一取出仍可解析的紀錄；同一個 id 只留第一筆 */
export function salvageRecords(raw: string): RecordEntry[] {
  const found = new Map<string, RecordEntry>();
  const re = new RegExp(FLAT_OBJECT);
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    try {
      const obj = JSON.parse(m[0]) as Record<string, unknown>;
      // 提醒、常用組合等設定也是物件，要有紀錄才有的欄位才算
      if (!("timestamp" in obj) || !("duration" in obj)) continue;
      const record = normalizeRecord(obj);
      if (record && !found.has(record.id)) found.set(record.id, record);
    } catch {
      // 壞掉的片段可能吞掉後面完整的紀錄，從下一個字元重新找
      re.lastIndex = m.index + 1;
    }
  }
  return [...found.values()];
}

/** 匯出前移除密碼鎖雜湊：雜湊只能存在本機（AGENTS.md 紅線 1），內容中途截斷時也要移除 */
export function redactLock(raw: string): string {
  return raw.replace(/"passwordHash"\s*:\s*"[^"]*"?/g, '"passwordHash":""');
}
