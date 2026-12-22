import { useUIStore } from "@/store/useUIStore";

/**
 * App 外部入口的統一處理：
 * - Android：懸浮窗／計時通知／主畫面捷徑，由 MainActivity 注入 com.selfdefense.app://…
 * - 網頁與 PWA：主畫面捷徑帶 ?action=…（manifest 的 shortcuts）
 *
 * 只負責切換畫面；密碼鎖開啟時 LockGate 仍會蓋在最上層，解鎖後才看得到。
 */
export type AppAction = "timer" | "record" | "stop";

const NATIVE_LINKS: Record<string, AppAction> = {
  "com.selfdefense.app://floating/stop": "stop",
  "com.selfdefense.app://shortcut/timer": "timer",
  "com.selfdefense.app://shortcut/record": "record",
};

export function actionFromNativeLink(url: string): AppAction | null {
  return NATIVE_LINKS[url] ?? null;
}

/** 「stop」只來自 App 自己的懸浮窗與通知，不接受由網址觸發 */
export function actionFromSearch(search: string): AppAction | null {
  const action = new URLSearchParams(search).get("action");
  return action === "timer" || action === "record" ? action : null;
}

export function runAction(action: AppAction) {
  const ui = useUIStore.getState();
  const running = ui.timer.running;
  if (action === "stop") {
    if (running) ui.finishTimer();
  } else if (action === "record") {
    ui.goManualRecord();
  } else if (!running) {
    // 已經在計時就只打開 App，不蓋掉進行中的計時
    ui.openTimerStart();
  }
}

// MainActivity 在冷啟動時會重試注入多次，同一深連結短時間內只處理一次
const DEDUPE_MS = 5000;
let lastLink = "";
let lastLinkAt = 0;

function handleNativeLink(url: unknown) {
  if (typeof url !== "string") return;
  const now = Date.now();
  if (url === lastLink && now - lastLinkAt < DEDUPE_MS) return;
  lastLink = url;
  lastLinkAt = now;
  const action = actionFromNativeLink(url);
  if (action) runAction(action);
}

/** main.tsx 呼叫一次 */
export function setupDeepLinks(isNative: boolean) {
  if (isNative) {
    handleNativeLink((window as Window & { __ZIWEIBA_DEEPLINK__?: unknown }).__ZIWEIBA_DEEPLINK__);
    window.addEventListener("ziweiba-deeplink", (e) => handleNativeLink((e as CustomEvent).detail));
    return;
  }
  const action = actionFromSearch(location.search);
  if (!action) return;
  // 先清掉參數：重新整理或加入書籤時不會再觸發一次
  history.replaceState(history.state, "", location.pathname + location.hash);
  runAction(action);
}
