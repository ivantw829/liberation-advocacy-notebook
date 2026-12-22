import { registerPlugin, Capacitor } from "@capacitor/core";
import { useRecordStore } from "@/store/useRecordStore";
import { useUIStore } from "@/store/useUIStore";
import { useToastStore } from "@/store/useToastStore";

interface ScreenSecurityNative {
  setSecure(options: { enabled: boolean }): Promise<void>;
}

const screenSecurity = Capacitor.isNativePlatform()
  ? registerPlugin<ScreenSecurityNative>("ScreenSecurity")
  : null;

const lockActive = () => {
  const { lock } = useRecordStore.getState().settings;
  return lock.enabled && !!lock.passwordHash;
};

/** 重新上鎖：頁面內容保留在鎖定畫面後方，解鎖後可以接著填 */
function lockNow() {
  if (!useUIStore.getState().lockVerified) return;
  // 提示訊息可能含對象名稱等內容，鎖定時一併收掉
  useToastStore.setState({ toasts: [] });
  useUIStore.getState().setLockVerified(false);
}

/**
 * 自動上鎖與螢幕保護（main.tsx 呼叫一次）：
 * - 退到背景超過設定的時間就重新上鎖；「立即」在離開的當下就上鎖
 * - Android：密碼鎖開啟時，最近使用畫面不顯示內容，也不能截圖
 */
export function setupAppLock() {
  let hiddenAt: number | null = null;
  document.addEventListener("visibilitychange", () => {
    if (!lockActive()) {
      hiddenAt = null;
      return;
    }
    const seconds = useRecordStore.getState().settings.lock.autoLockSeconds;
    if (document.visibilityState === "hidden") {
      hiddenAt = Date.now();
      if (seconds === 0) lockNow();
      return;
    }
    const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
    hiddenAt = null;
    // away < 0：離開期間裝置時間被往回調，視為已超過
    if (seconds !== null && (away < 0 || away >= seconds * 1000)) lockNow();
  });

  if (!screenSecurity) return;
  let applied: boolean | null = null;
  const apply = () => {
    const enabled = lockActive();
    if (enabled === applied) return;
    applied = enabled;
    void screenSecurity.setSecure({ enabled }).catch(() => undefined);
  };
  apply();
  useRecordStore.subscribe(apply);
}
