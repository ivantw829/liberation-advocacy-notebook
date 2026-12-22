import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { BackupMeta } from "@/lib/backupFormat";
import { safeStorage } from "@/lib/safeStorage";

/** 這台裝置的備份狀態（只用來決定要不要提醒備份），不屬於使用者設定，也不寫入備份檔 */
interface BackupState extends BackupMeta {
  markBackedUp: () => void;
  dismissReminder: () => void;
}

export const useBackupStore = create<BackupState>()(
  persist(
    (set) => ({
      lastBackupAt: null,
      dismissedAt: null,
      markBackedUp: () => set({ lastBackupAt: Date.now(), dismissedAt: null }),
      dismissReminder: () => set({ dismissedAt: Date.now() }),
    }),
    { name: "zwba_backup_meta", storage: createJSONStorage(() => safeStorage) },
  ),
);
