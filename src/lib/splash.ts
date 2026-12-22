import { localDateStamp } from "@/lib/date";

export type SplashMode = "full" | "short";

const DAY_KEY = "zwba_splash_day";
export const SPLASH_DURATION_MS: Record<SplashMode, number> = { full: 2700, short: 800 };

/** 每天第一次開啟播放完整動畫，之後只短暫顯示圖示；系統開啟「減少動態效果」時不顯示 */
export function initialSplash(): SplashMode | null {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
    return localStorage.getItem(DAY_KEY) === localDateStamp() ? "short" : "full";
  } catch {
    return "short";
  }
}

export function markSplashShown() {
  try {
    localStorage.setItem(DAY_KEY, localDateStamp());
  } catch {
    /* 忽略 */
  }
}
