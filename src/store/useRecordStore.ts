import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { RecordEntry, Settings, Preset } from "@/types";
import { genId } from "@/lib/id";
import { DEFAULT_SETTINGS, STORE_VERSION, migratePersisted } from "@/lib/normalize";
import { safeStorage } from "@/lib/safeStorage";

interface RecordState {
  records: RecordEntry[];
  settings: Settings;

  addRecord: (input: Omit<RecordEntry, "id" | "createdAt">) => void;
  updateRecord: (id: string, patch: Partial<Omit<RecordEntry, "id" | "createdAt">>) => void;
  deleteRecord: (id: string) => void;
  restoreRecord: (record: RecordEntry) => void;
  /** 放回多筆紀錄（復原清空、救回損毀資料）；已存在的 id 不重複插入 */
  restoreRecords: (records: RecordEntry[]) => void;
  clearAll: () => void;

  setReminder: (patch: Partial<Settings["reminder"]>) => void;

  setLock: (patch: Partial<Settings["lock"]>) => void;

  setShowFloatingTimer: (v: boolean) => void;

  setShowOverlayTimer: (v: boolean) => void;

  addForm: (name: string) => void;
  removeForm: (name: string) => void;
  addTool: (name: string) => void;
  removeTool: (name: string) => void;
  addPartner: (name: string) => void;
  removePartner: (name: string) => void;
  addAct: (name: string) => void;
  removeAct: (name: string) => void;

  addPreset: (name: string, forms: string[], tools: string[]) => void;
  removePreset: (id: string) => void;

  /** 套用匯入結果（內容須先經 lib/backupFormat 驗證）；沒給 settings 就保留現有設定 */
  applyImport: (data: { records: RecordEntry[]; settings?: Settings }) => void;
}

export const useRecordStore = create<RecordState>()(
  persist(
    (set) => ({
      records: [],
      settings: DEFAULT_SETTINGS,

      addRecord: (input) =>
        set((state) => ({
          records: [
            ...state.records,
            {
              ...input,
              id: genId(),
              createdAt: Date.now(),
              // 默認值：沒傳時按"補錄"處理（false）。計時按鈕來源會顯式傳 true
              isTimerEntry: input.isTimerEntry ?? false,
            },
          ],
        })),

      updateRecord: (id, patch) =>
        set((state) => ({
          records: state.records.map((r) =>
            r.id === id ? { ...r, ...patch } : r,
          ),
        })),

      deleteRecord: (id) =>
        set((state) => ({
          records: state.records.filter((r) => r.id !== id),
        })),

      restoreRecord: (record) =>
        set((state) => {
          // 已存在則不重複插入
          if (state.records.some((r) => r.id === record.id)) return state;
          return { records: [...state.records, record] };
        }),

      restoreRecords: (records) =>
        set((state) => {
          const ids = new Set(state.records.map((r) => r.id));
          return { records: [...state.records, ...records.filter((r) => !ids.has(r.id))] };
        }),

      clearAll: () => set({ records: [] }),

      setReminder: (patch) =>
        set((state) => ({
          settings: { ...state.settings, reminder: { ...state.settings.reminder, ...patch } },
        })),

      setLock: (patch) =>
        set((state) => ({
          settings: { ...state.settings, lock: { ...state.settings.lock, ...patch } },
        })),

      setShowFloatingTimer: (v) =>
        set((state) => ({
          settings: { ...state.settings, showFloatingTimer: v },
        })),

      setShowOverlayTimer: (v) =>
        set((state) => ({
          settings: { ...state.settings, overlayTimer: v },
        })),

      addForm: (name) =>
        set((state) => {
          const trimmed = name.trim();
          if (!trimmed || state.settings.forms.includes(trimmed)) return state;
          return {
            settings: { ...state.settings, forms: [...state.settings.forms, trimmed] },
          };
        }),

      removeForm: (name) =>
        set((state) => ({
          settings: { ...state.settings, forms: state.settings.forms.filter((f) => f !== name) },
        })),

      addTool: (name) =>
        set((state) => {
          const trimmed = name.trim();
          if (!trimmed || state.settings.tools.includes(trimmed)) return state;
          return {
            settings: { ...state.settings, tools: [...state.settings.tools, trimmed] },
          };
        }),

      removeTool: (name) =>
        set((state) => ({
          settings: { ...state.settings, tools: state.settings.tools.filter((t) => t !== name) },
        })),

      addPartner: (name) =>
        set((state) => {
          const trimmed = name.trim();
          if (!trimmed || state.settings.partners.includes(trimmed)) return state;
          return {
            settings: { ...state.settings, partners: [...state.settings.partners, trimmed] },
          };
        }),

      removePartner: (name) =>
        set((state) => ({
          settings: { ...state.settings, partners: state.settings.partners.filter((p) => p !== name) },
        })),

      addAct: (name) =>
        set((state) => {
          const trimmed = name.trim();
          if (!trimmed || state.settings.acts.includes(trimmed)) return state;
          return {
            settings: { ...state.settings, acts: [...state.settings.acts, trimmed] },
          };
        }),

      removeAct: (name) =>
        set((state) => ({
          settings: { ...state.settings, acts: state.settings.acts.filter((a) => a !== name) },
        })),

      addPreset: (name, forms, tools) =>
        set((state) => {
          const trimmed = name.trim();
          if (!trimmed) return state;
          const preset: Preset = { id: genId(), name: trimmed, forms, tools };
          return {
            settings: { ...state.settings, presets: [...state.settings.presets, preset] },
          };
        }),

      removePreset: (id) =>
        set((state) => ({
          settings: { ...state.settings, presets: state.settings.presets.filter((p) => p.id !== id) },
        })),

      applyImport: ({ records, settings }) =>
        set((state) => ({ records, settings: settings ?? state.settings })),
    }),
    {
      name: "zwba_store",
      version: STORE_VERSION,
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({ records: state.records, settings: state.settings }),
      migrate: migratePersisted,
    },
  ),
);
