import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";

/**
 * 統一的「返回」處理：Android 返回鍵 / 返回手勢、瀏覽器與 PWA 的上一頁。
 *
 * 處理順序：
 * 1. 最上層的疊層（Sheet、對話框、選單）：以 layer（同 z-index）排序，越上層越先處理
 * 2. 頁面導覽（setNavFallback 註冊，回到上一個頁面 / 子分頁）
 * 3. 都沒有可返回的：原生 App 退到背景，Web 交還瀏覽器離開
 *
 * Web 端以單一個 history「守衛」項目攔截上一頁：有可返回的內容時 push 一個守衛，
 * 使用者按上一頁吃掉守衛後由這裡處理，若仍有可返回的內容再補回守衛。
 * 不改 URL，相容 GitHub Pages 子路徑與 SPA fallback。
 */

/** 回傳 false 代表「不攔截」，交給系統（App 退到背景 / 瀏覽器離開） */
type BackHandler = () => boolean | void;

interface Entry {
  id: number;
  layer: number;
  handler: BackHandler;
}

interface NavFallback {
  canHandle: () => boolean;
  handle: () => void;
}

const entries: Entry[] = [];
let seq = 0;
let fallback: NavFallback | null = null;

const isNative = Capacitor.isNativePlatform();
const GUARD_KEY = "luvsicBackGuard";

function canHandle(): boolean {
  return entries.length > 0 || !!fallback?.canHandle();
}

/** 執行一次返回；回傳是否已處理 */
export function dispatchBack(): boolean {
  const top = entries[entries.length - 1];
  if (top) return top.handler() !== false;
  if (fallback?.canHandle()) {
    fallback.handle();
    return true;
  }
  return false;
}

/* ----------------------------- Web：history 守衛 ----------------------------- */

/** 目前 history 最上層是否為我們的守衛 */
let guarded = false;
/** 正在等待自己呼叫的 history.back() 完成 */
let pendingBack = false;
/** 已交還瀏覽器離開，不再補守衛 */
let leaving = false;
let syncTimer: ReturnType<typeof setTimeout> | undefined;

function syncGuard() {
  if (isNative || leaving || pendingBack) return;
  const want = canHandle();
  if (want && !guarded) {
    history.pushState({ [GUARD_KEY]: true }, "");
    guarded = true;
  } else if (!want && guarded) {
    // 疊層由介面自行關閉：把多出來的守衛退掉，避免下一次上一頁沒反應
    pendingBack = true;
    history.back();
  }
}

/** 狀態變動後稍後再同步：等 React 關閉疊層、解除註冊後再判斷，避免來回 push / back */
export function requestBackSync() {
  if (isNative) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncGuard, 30);
}

function onPopState(e: PopStateEvent) {
  if (pendingBack) {
    pendingBack = false;
    guarded = false;
    syncGuard();
    return;
  }
  // 桌面瀏覽器按「下一頁」回到守衛項目
  if ((e.state as Record<string, unknown> | null)?.[GUARD_KEY]) {
    guarded = true;
    return;
  }
  if (!guarded) return;
  guarded = false;
  if (!dispatchBack()) {
    // 沒有可返回的內容（例如密碼鎖畫面）：再退一步，照常離開
    leaving = true;
    history.back();
    return;
  }
  requestBackSync();
}

let initialized = false;

/** 啟動返回處理（App 啟動時呼叫一次） */
export function initBackNav(nav: NavFallback) {
  fallback = nav;
  if (initialized) return;
  initialized = true;

  if (isNative) {
    // 註冊監聽後，Capacitor 不再自行處理返回鍵（預設會直接結束 App）
    void App.addListener("backButton", () => {
      if (!dispatchBack()) void App.minimizeApp();
    });
    return;
  }

  // 重新整理時若停在守衛項目上，沿用它
  guarded = !!(history.state as Record<string, unknown> | null)?.[GUARD_KEY];
  window.addEventListener("popstate", onPopState);
  requestBackSync();
}

/** 註冊一個疊層的返回處理，回傳解除註冊函式 */
export function registerBack(handler: BackHandler, layer: number): () => void {
  const entry: Entry = { id: ++seq, layer, handler };
  // 依 layer 由低到高排序；同層後開啟的在上
  let i = entries.length;
  while (i > 0 && entries[i - 1].layer > layer) i--;
  entries.splice(i, 0, entry);
  requestBackSync();
  return () => {
    const idx = entries.indexOf(entry);
    if (idx >= 0) entries.splice(idx, 1);
    requestBackSync();
  };
}

/**
 * 疊層開啟期間攔截返回：按返回時呼叫 handler（通常是關閉自己）。
 * layer 建議與 z-index 一致，巢狀疊層才會由上往下關閉。
 */
export function useBackHandler(active: boolean, handler: BackHandler, layer = 50) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    return registerBack(() => ref.current(), layer);
  }, [active, layer]);
}
