import { create } from "zustand";
import type { RecordKind, ViewKey } from "@/types";

/** 計時開始時選定的內容（類型、形式、道具、對象、行為） */
export interface TimerSelection {
  kind: RecordKind;
  forms: string[];
  tools: string[];
  partners: string[];
  acts: string[];
}

interface TimerState extends TimerSelection {
  running: boolean;
  startTime: number | null;
}

const EMPTY_SELECTION: TimerSelection = { kind: "solo", forms: [], tools: [], partners: [], acts: [] };

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/** 把 localStorage 讀到的任意物件正規化為 TimerSelection（相容只有 forms/tools 的舊格式） */
function toSelection(p: Record<string, unknown>): TimerSelection {
  return {
    kind: p.kind === "partner" ? "partner" : "solo",
    forms: strList(p.forms),
    tools: strList(p.tools),
    partners: strList(p.partners),
    acts: strList(p.acts),
  };
}

/* ---------------------------------------------------------------------------
 * 計時狀態持久化：startTime 用牆鐘時間，App 被殺/退出後重開，
 * 依據 startTime 與當前時間差即可繼續"真實計時"。
 * ------------------------------------------------------------------------- */
export const TIMER_STATE_KEY = "ziweiba_timer_state";
const TIMER_LAST_KEY = "ziweiba_timer_last"; // 上次計時用的形式/道具

function hydrateTimer(): TimerState {
  try {
    const raw = localStorage.getItem(TIMER_STATE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (
        p &&
        p.running === true &&
        typeof p.startTime === "number" &&
        Array.isArray(p.forms) &&
        Array.isArray(p.tools) &&
        p.startTime <= Date.now() + 5000
      ) {
        return { running: true, startTime: p.startTime, ...toSelection(p) };
      }
    }
  } catch {
    /* ignore */
  }
  return { running: false, startTime: null, ...EMPTY_SELECTION };
}

function persistTimer(timer: TimerState) {
  try {
    if (timer.running) localStorage.setItem(TIMER_STATE_KEY, JSON.stringify(timer));
    else localStorage.removeItem(TIMER_STATE_KEY);
  } catch {
    /* ignore */
  }
}

function persistLastSelection(selection: TimerSelection) {
  try {
    localStorage.setItem(TIMER_LAST_KEY, JSON.stringify(selection));
  } catch {
    /* ignore */
  }
}

/** 讀取上次計時使用的類型與選項（供開始計時時預填） */
export function getLastTimerSelection(): TimerSelection {
  try {
    const raw = localStorage.getItem(TIMER_LAST_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === "object") return toSelection(p);
    }
  } catch {
    /* ignore */
  }
  return { ...EMPTY_SELECTION };
}

export type OverviewTab = "home" | "calendar" | "insights";
export type RecordTab = "new" | "history";

/** 頁面導覽的一個位置（供返回鍵回到上一頁） */
interface NavSnapshot {
  view: ViewKey;
  overviewTab: OverviewTab;
  recordTab: RecordTab;
  editingId: string | null;
}

/** 只比較與目前頁面相關的欄位：例如在「我的」頁時，總覽停在哪個子分頁不影響是否為同一頁 */
function navKey(s: NavSnapshot): string {
  if (s.view === "overview") return `overview:${s.overviewTab}`;
  if (s.view === "record") return `record:${s.recordTab}:${s.editingId ?? ""}`;
  return s.view;
}

const NAV_STACK_MAX = 20;

/**
 * 切換頁面並記錄導覽歷史：
 * - 前往已在歷史中的頁面時，截斷到該處（來回切換不會讓歷史無限變長）
 * - 編輯中的狀態不放進歷史，返回時不會重新打開編輯表單
 */
function navigate(st: UIState, patch: Partial<NavSnapshot>): Partial<UIState> {
  const cur: NavSnapshot = {
    view: st.view,
    overviewTab: st.overviewTab,
    recordTab: st.recordTab,
    editingId: st.editingId,
  };
  const nextKey = navKey({ ...cur, ...patch });
  if (nextKey === navKey(cur)) return patch;

  const idx = st.navStack.findIndex((s) => navKey(s) === nextKey);
  if (idx >= 0) return { ...patch, navStack: st.navStack.slice(0, idx) };

  const prev: NavSnapshot = { ...cur, editingId: null };
  const prevKey = navKey(prev);
  if (prevKey === nextKey) return patch;
  const navStack = [...st.navStack.filter((s) => navKey(s) !== prevKey), prev].slice(-NAV_STACK_MAX);
  return { ...patch, navStack };
}

/** 是否還有上一頁可回（否則返回鍵交給系統：App 退到背景 / 瀏覽器離開） */
export function canNavBack(st: Pick<UIState, "navStack" | "view" | "overviewTab">): boolean {
  return st.navStack.length > 0 || st.view !== "overview" || st.overviewTab !== "home";
}

interface UIState {
  view: ViewKey;
  /** 總覽頁目前的子分頁 */
  overviewTab: OverviewTab;
  /** 已造訪頁面的歷史（不含目前頁面），供返回鍵使用 */
  navStack: NavSnapshot[];
  editingId: string | null;
  /** 進入記錄頁時是否直接展開「補錄一條」表單 */
  manualIntent: boolean;
  /** 記錄頁目前的子分頁 */
  recordTab: RecordTab;
  /** 進入編輯前所在的位置，編輯完成或取消後返回 */
  editReturn: { view: ViewKey; recordTab: RecordTab } | null;
  timer: TimerState;

  // 彈窗控制
  showTimerStart: boolean;
  showTimerStop: boolean;
  timerDuration: number; // 停止時的浮點分鐘

  // 記錄詳情彈窗（全局）
  detailRecordId: string | null;

  // 密碼鎖：本次會話是否已驗證通過
  lockVerified: boolean;

  setView: (v: ViewKey) => void;
  goRecord: (editingId?: string | null) => void;
  /** 前往記錄頁並展開手動補錄表單 */
  goManualRecord: () => void;
  consumeManualIntent: () => void;
  setRecordTab: (tab: RecordTab) => void;
  setOverviewTab: (tab: OverviewTab) => void;
  /** 回到上一頁；沒有上一頁時回傳 false */
  navBack: () => boolean;
  /** 結束編輯（儲存或取消），回到進入編輯前的頁面 */
  finishEditing: () => void;
  /** 前往記錄頁的「歷史」分頁 */
  goHistory: () => void;
  /** 計時中：以目前經過時間開啟「記錄感受」頁 */
  finishTimer: () => void;

  openDetail: (id: string) => void;
  closeDetail: () => void;

  setLockVerified: (v: boolean) => void;

  openTimerStart: () => void;
  closeTimerStart: () => void;

  startTimerWithSelection: (selection: TimerSelection) => void;
  openTimerStop: (duration: number) => void;
  closeTimerStop: () => void;
  /** 其他分頁開始或結束計時後，重新讀取計時狀態 */
  syncTimerFromStorage: () => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  view: "overview",
  overviewTab: "home",
  navStack: [],
  editingId: null,
  manualIntent: false,
  recordTab: "new",
  editReturn: null,
  timer: hydrateTimer(),

  showTimerStart: false,
  showTimerStop: false,
  timerDuration: 0,

  detailRecordId: null,
  lockVerified: false,

  // 從底部導覽進總覽一律回到「首頁」子分頁
  setView: (v) =>
    set((st) => navigate(st, v === "overview" ? { view: v, editingId: null, overviewTab: "home" } : { view: v, editingId: null })),
  goRecord: (editingId = null) =>
    set((st) => ({
      ...navigate(st, { view: "record", editingId, recordTab: "new" }),
      editReturn: editingId ? { view: st.view, recordTab: st.recordTab } : null,
    })),
  finishEditing: () =>
    set((st) => ({
      ...navigate(st, {
        editingId: null,
        view: st.editReturn?.view ?? "record",
        recordTab: st.editReturn?.recordTab ?? "new",
      }),
      editReturn: null,
    })),
  goManualRecord: () =>
    set((st) => ({ ...navigate(st, { view: "record", editingId: null, recordTab: "new" }), manualIntent: true })),
  setRecordTab: (tab) => set((st) => navigate(st, { recordTab: tab })),
  setOverviewTab: (tab) => set((st) => navigate(st, { overviewTab: tab })),
  goHistory: () => set((st) => navigate(st, { view: "record", editingId: null, recordTab: "history" })),
  navBack: () => {
    const st = get();
    const prev = st.navStack[st.navStack.length - 1];
    if (prev) {
      set({ ...prev, editingId: null, editReturn: null, manualIntent: false, navStack: st.navStack.slice(0, -1) });
      return true;
    }
    if (canNavBack(st)) {
      set({ view: "overview", overviewTab: "home", editingId: null, editReturn: null, manualIntent: false });
      return true;
    }
    return false;
  },
  consumeManualIntent: () => set({ manualIntent: false }),

  openDetail: (id) => set({ detailRecordId: id }),
  closeDetail: () => set({ detailRecordId: null }),

  setLockVerified: (v) => set({ lockVerified: v }),

  openTimerStart: () => set({ showTimerStart: true }),
  closeTimerStart: () => set({ showTimerStart: false }),

  startTimerWithSelection: (selection) => {
    const timer: TimerState = { running: true, startTime: Date.now(), ...selection };
    persistTimer(timer);
    persistLastSelection(selection);
    set({ showTimerStart: false, timer });
  },

  openTimerStop: (duration) =>
    set({ showTimerStop: true, timerDuration: duration }),

  finishTimer: () => {
    const start = get().timer.startTime;
    if (start === null) return;
    set({ showTimerStop: true, timerDuration: Math.max(0, Date.now() - start) / 60000 });
  },

  closeTimerStop: () => {
    const timer: TimerState = { running: false, startTime: null, ...EMPTY_SELECTION };
    persistTimer(timer);
    set({ showTimerStop: false, timer });
  },

  syncTimerFromStorage: () => {
    const timer = hydrateTimer();
    set(timer.running ? { timer } : { timer, showTimerStop: false });
  },
}));
