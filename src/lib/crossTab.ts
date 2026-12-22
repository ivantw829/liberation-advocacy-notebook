import { useRecordStore } from "@/store/useRecordStore";
import { useThemeStore } from "@/store/useThemeStore";
import { useProfileStore } from "@/store/useProfileStore";
import { TIMER_STATE_KEY, useUIStore } from "@/store/useUIStore";

/**
 * 同一個瀏覽器開了兩個分頁（或分頁加 PWA 視窗）時，每個分頁都在記憶體裡有一份完整紀錄，
 * 後寫入的會把另一邊新增的蓋掉。收到 storage 事件就重新讀取，讓各分頁保持一致。
 * （storage 事件只會在「其他」分頁觸發，不會造成來回寫入）
 */
export function setupCrossTabSync() {
  window.addEventListener("storage", (e) => {
    if (e.key === TIMER_STATE_KEY) {
      useUIStore.getState().syncTimerFromStorage();
      return;
    }
    // newValue 為 null：其他分頁清除了資料，保留這個分頁記憶體裡的內容
    if (e.newValue === null) return;
    if (e.key === "zwba_store") void useRecordStore.persist.rehydrate();
    else if (e.key === "zwba_theme") void useThemeStore.persist.rehydrate();
    else if (e.key === "zwba_profile") void useProfileStore.persist.rehydrate();
  });
}

/**
 * 請瀏覽器把資料標記為「持久儲存」，避免空間不足時自動清除。
 * 有紀錄之後才申請：部分瀏覽器會跳出詢問，不在第一次開啟時打擾。
 */
export function requestPersistentStorage() {
  const storage = navigator.storage;
  if (!storage?.persist || !storage.persisted) return;
  let asked = false;
  const ask = () => {
    if (asked || useRecordStore.getState().records.length === 0) return;
    asked = true;
    unsubscribe();
    void storage
      .persisted()
      .then((already) => already || storage.persist())
      .catch(() => undefined);
  };
  const unsubscribe = useRecordStore.subscribe(ask);
  ask();
}
