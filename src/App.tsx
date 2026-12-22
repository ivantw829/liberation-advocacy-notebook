import { useCallback, useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { useUIStore } from "@/store/useUIStore";
import { useThemeStore, applyTheme } from "@/store/useThemeStore";
import Overview from "@/pages/Overview";
import Record from "@/pages/Record";
import Profile from "@/pages/Profile";
import BottomNav from "@/components/BottomNav";
import Splash from "@/components/Splash";
import { initialSplash } from "@/lib/splash";
import LockGate from "@/components/LockGate";
import RecordDetailProvider from "@/components/RecordDetailProvider";
import Toaster from "@/components/Toaster";
import FloatingTimer from "@/components/FloatingTimer";
import TimerStartSheet from "@/components/TimerStartSheet";
import TimerStopSheet from "@/components/TimerStopSheet";
import PWAUpdatePrompt from "@/components/PWAUpdatePrompt";
import AutoUpdateCheck from "@/components/AutoUpdateCheck";
import { useNotification } from "@/hooks/useNotification";
import { LOCALE } from "@/lib/i18n";
import { initBackNav, requestBackSync } from "@/lib/backNav";
import { canNavBack } from "@/store/useUIStore";

export default function App() {
  const view = useUIStore((s) => s.view);
  const themeId = useThemeStore((s) => s.themeId);
  const customColor = useThemeStore((s) => s.customColor);
  const [splash, setSplash] = useState(initialSplash);
  // 固定參考：避免 App 重繪時 Splash 的計時器被重設
  const hideSplash = useCallback(() => setSplash(null), []);
  // 唯一負責提醒排程的地方
  useNotification({ scheduler: true });

  useEffect(() => {
    document.documentElement.lang = LOCALE;
  }, []);

  // 返回鍵 / 返回手勢：先關最上層的彈窗，再回到上一頁，最後才離開 App
  useEffect(() => {
    initBackNav({
      canHandle: () => canNavBack(useUIStore.getState()),
      handle: () => {
        if (useUIStore.getState().navBack()) window.scrollTo({ top: 0 });
      },
    });
    return useUIStore.subscribe(requestBackSync);
  }, []);

  useEffect(() => {
    applyTheme(themeId, customColor);
  }, [themeId, customColor]);

  return (
    <div className="relative flex min-h-screen flex-col">
      {splash && <Splash mode={splash} onDone={hideSplash} />}

      <LockGate />

      {/* pb-28：保留浮動計時按鈕的空間，避免蓋住最後一筆內容 */}
      <main className="relative z-10 mx-auto w-full max-w-2xl flex-1 px-4 pb-28">
        {view === "overview" && <Overview />}
        {view === "record" && <Record />}
        {view === "profile" && <Profile />}
      </main>
      <BottomNav />
      <RecordDetailProvider />
      <FloatingTimer />
      <TimerStartSheet />
      <TimerStopSheet />
      {/* Service Worker 僅用於 Web PWA；原生 App 的資源已內建於 APK */}
      {!Capacitor.isNativePlatform() && <PWAUpdatePrompt />}
      {/* 讀 version.json：原生 App 檢查新版，雙端都顯示開發者公告；等啟動畫面結束再提示 */}
      {!splash && <AutoUpdateCheck />}
      <Toaster />
    </div>
  );
}
