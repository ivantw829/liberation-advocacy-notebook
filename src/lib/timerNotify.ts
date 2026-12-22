import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { useUIStore } from "@/store/useUIStore";
import { useRecordStore } from "@/store/useRecordStore";
import { t } from "@/lib/i18n";
import {
  hasOverlayPermission,
  syncOverlayTimer,
  stopOverlayTimer,
  noteAppVisibility,
} from "@/lib/floatingOverlay";

/* ============================================================================
 * 計時「應用外入口」協調器（僅原生 APK 生效）
 * --------------------------------------------------------------------------
 * 優先級：全局懸浮窗（前台服務，自帶常駐通知）> 本地通知（兜底）。
 * - 計時開始 → 懸浮窗可用則啟動懸浮窗；否則發一條"計時中"常駐通知。
 * - 點懸浮窗方塊 / 點通知 → 拉起 App，按真實經過時長打開「記錄感受」頁。
 * - 計時結束/取消 → 懸浮窗與通知都清掉。
 * - 前後台切換：退後台拉起原生懸浮窗，回前台收起（網頁內膠囊接管）。
 * ========================================================================== */

const TIMER_NOTIF_ID = 900001;

async function showTimerNotification() {
  try {
    // 未授權時主動請求（Android 13+ 的 POST_NOTIFICATIONS 運行時權限）
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display === "prompt") {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== "granted") return;
    // 不帶 schedule → 立即展示。帶 at 的定時通知在 Android 12+ 會走精確鬧鐘
    // 路徑（需 SCHEDULE_EXACT_ALARM 權限，默認無 → 靜默失敗不發）。
    await LocalNotifications.schedule({
      notifications: [
        {
          id: TIMER_NOTIF_ID,
          title: t("floatingTimer.notifTitle"),
          body: t("floatingTimer.notifBody"),
        },
      ],
    });
  } catch {
    /* 通知失敗不影響計時 */
  }
}

export async function cancelTimerNotification() {
  try {
    await LocalNotifications.cancel({ notifications: [{ id: TIMER_NOTIF_ID }] });
  } catch {
    /* ignore */
  }
}

/** 計時開始 → 決定用懸浮窗還是通知 */
async function onTimerStarted() {
  const overlayOn =
    useRecordStore.getState().settings.overlayTimer && (await hasOverlayPermission());
  if (overlayOn) {
    // 懸浮窗的前台服務自帶常駐通知（點按同樣 = 結束並回 App），無需再發本地通知
    await syncOverlayTimer();
  } else {
    await showTimerNotification();
  }
}

/** 計時結束/取消 → 清掉所有應用外入口 */
async function onTimerStopped() {
  await stopOverlayTimer();
  await cancelTimerNotification();
}

/**
 * 初始化（main.tsx 調用一次）：
 * 1. 監聽 timer.running 變化 → 啟停懸浮窗/通知
 * 2. 監聽本地通知點按 → 打開「記錄感受」頁（懸浮窗的深連結由 deepLink.ts 處理）
 * 3. 回到前台 → 重新對齊懸浮窗狀態
 */
export function setupTimerNotification() {
  if (!Capacitor.isNativePlatform()) return;

  // --- 1. 計時狀態變化 ---
  let prevRunning = useUIStore.getState().timer.running;
  // 若啟動時水合出"計時中"狀態（App 被殺後重開），補齊應用外入口
  if (prevRunning) void onTimerStarted();
  useUIStore.subscribe((s) => {
    const running = s.timer.running;
    if (running === prevRunning) return;
    prevRunning = running;
    if (running) void onTimerStarted();
    else void onTimerStopped();
  });

  // --- 2. 本地通知點按（兜底入口） ---
  LocalNotifications.addListener("localNotificationActionPerformed", (event) => {
    if (event.notification?.id !== TIMER_NOTIF_ID) return;
    if (!useUIStore.getState().timer.running) return;
    void cancelTimerNotification();
    useUIStore.getState().finishTimer();
  }).catch(() => {
    /* ignore */
  });

  // --- 3. 前後台切換 → 前台收起原生懸浮窗（網頁膠囊接管），後台再拉起 ---
  document.addEventListener("visibilitychange", () => {
    void noteAppVisibility(document.visibilityState === "visible");
  });
}
