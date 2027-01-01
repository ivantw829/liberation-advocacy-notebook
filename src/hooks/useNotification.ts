import { useCallback, useEffect } from "react";
import { create } from "zustand";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { useRecordStore } from "@/store/useRecordStore";
import type { ReminderConfig } from "@/types";
import { t } from "@/lib/i18n";
import {
  buildNativeSchedules,
  ID_DAILY,
  ID_INTERVAL_BASE,
  ID_WEEKLY_BASE,
  INTERVAL_SLOTS,
  webReminderDue,
} from "@/lib/reminderSchedule";

export type NotificationPermission = "default" | "granted" | "denied" | "unsupported";

/** 是否運行在 Capacitor 原生殼裡（APK） */
const isNative = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

/** 間隔提醒的起算點與網頁版已發送的識別 key；只是排程狀態，不放進 zwba_store */
const ANCHOR_KEY = "zwba_reminder_anchor";
const WEB_FIRED_KEY = "zwba_reminder_fired";

/** 提示音由 Android 通知頻道決定，建立後不能改，因此有聲與靜音各用一個頻道 */
const CHANNEL_SOUND = "reminder";
const CHANNEL_SILENT = "reminder_silent";

const reminderTitle = () => t("reminder.notifTitle");
const reminderBody = () => t("reminder.notifBody");

/**
 * 間隔提醒的起算點：間隔小時數改變（或第一次啟用）時從現在起算，
 * 其餘情況沿用，重開 App 不會把下一次提醒往後推。
 */
function intervalAnchor(hours: number): number {
  try {
    const saved = JSON.parse(localStorage.getItem(ANCHOR_KEY) ?? "null");
    if (saved?.hours === hours && typeof saved.at === "number" && saved.at <= Date.now()) return saved.at;
    const at = Date.now();
    localStorage.setItem(ANCHOR_KEY, JSON.stringify({ hours, at }));
    return at;
  } catch {
    return Date.now();
  }
}

function clearIntervalAnchor() {
  try {
    localStorage.removeItem(ANCHOR_KEY);
  } catch {
    /* 忽略 */
  }
}

/** 取消所有背景提醒（含舊版以同一組 id 排定、會每隔幾分鐘重複的錯誤排程） */
async function cancelNativeReminders(): Promise<void> {
  const ids = [ID_DAILY];
  for (let w = 0; w < 7; w++) ids.push(ID_WEEKLY_BASE + w);
  for (let i = 0; i < INTERVAL_SLOTS; i++) ids.push(ID_INTERVAL_BASE + i);
  try {
    await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) });
  } catch {
    /* 忽略 */
  }
}

async function ensureChannels(): Promise<void> {
  await LocalNotifications.createChannel({ id: CHANNEL_SOUND, name: t("reminder.channelSound"), importance: 3 });
  await LocalNotifications.createChannel({ id: CHANNEL_SILENT, name: t("reminder.channelSilent"), importance: 2 });
}

const channelFor = (sound: boolean) => (sound ? CHANNEL_SOUND : CHANNEL_SILENT);

/** 依設定重新排定背景提醒 */
async function scheduleNativeReminders(reminder: ReminderConfig): Promise<void> {
  await cancelNativeReminders();
  const anchor = reminder.mode === "interval" ? intervalAnchor(reminder.intervalHours) : 0;
  const list = buildNativeSchedules(reminder, anchor, Date.now());
  if (list.length === 0) return;
  try {
    await ensureChannels();
    await LocalNotifications.schedule({
      notifications: list.map(({ last, ...n }) => ({
        ...n,
        title: reminderTitle(),
        body: last ? t("reminder.notifBodyLast") : reminderBody(),
        channelId: channelFor(reminder.sound),
      })),
    });
  } catch (err) {
    console.error("[reminder] 排程失敗", err);
  }
}

/** 排程依序執行：設定連續變更時，避免前一次的取消與後一次的排定交錯 */
let queue: Promise<void> = Promise.resolve();
const enqueue = (job: () => Promise<void>) => {
  queue = queue.then(job, job);
};

/** 通知權限為全域共享狀態：多個元件呼叫 useNotification 時看到同一份權限 */
const usePermissionStore = create<{
  permission: NotificationPermission;
  setPermission: (p: NotificationPermission) => void;
  /** Android 12 以上的「鬧鐘與提醒」權限；null = 不適用或尚未查詢 */
  exactAlarm: boolean | null;
}>((set) => ({
  permission: (() => {
    if (typeof window === "undefined") return "unsupported";
    if (isNative()) return "default";
    if (!("Notification" in window)) return "unsupported";
    return Notification.permission as NotificationPermission;
  })(),
  setPermission: (permission) => set({ permission }),
  exactAlarm: null,
}));

/** 查詢能否準時觸發；Android 11 以下一律回傳 granted */
async function refreshExactAlarm(): Promise<void> {
  try {
    const { exact_alarm } = await LocalNotifications.checkExactNotificationSetting();
    usePermissionStore.setState({ exactAlarm: exact_alarm === "granted" });
  } catch {
    /* 查不到就不顯示準時提醒的選項 */
  }
}

/** 開啟系統的「鬧鐘與提醒」設定頁，返回後更新狀態（scheduler 會跟著重新排程） */
async function requestExactAlarm(): Promise<void> {
  try {
    await LocalNotifications.changeExactNotificationSetting();
  } catch (err) {
    console.error("[reminder] 無法開啟鬧鐘權限設定", err);
  }
  await refreshExactAlarm();
}

interface UseNotificationOptions {
  /**
   * 是否負責前景檢查與原生排程。整個 App 只應有一處（App.tsx）開啟，
   * 其他元件（如提醒設定頁）只讀取權限 / 發送測試通知，避免重複排程與重複提醒。
   */
  scheduler?: boolean;
}

/**
 * 通知 hook：
 * - 原生（APK）走 @capacitor/local-notifications，會觸發 Android 權限請求
 * - 瀏覽器走 window.Notification
 * - 支持三種頻率：每天 / 每週指定幾天 / 每隔 N 小時
 * - 原生由系統鬧鐘排程，App 開著或關閉都會觸發；網頁版只能在頁面開著時每分鐘檢查
 */
export function useNotification({ scheduler = false }: UseNotificationOptions = {}) {
  const permission = usePermissionStore((s) => s.permission);
  const setPermission = usePermissionStore((s) => s.setPermission);
  const exactAlarm = usePermissionStore((s) => s.exactAlarm);

  // 原生環境：啟動時查詢權限狀態
  useEffect(() => {
    if (!scheduler || !isNative()) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await LocalNotifications.checkPermissions();
        if (cancelled) return;
        const p = res.display;
        setPermission(p === "prompt" ? "default" : (p as NotificationPermission));
      } catch {
        if (!cancelled) setPermission("unsupported");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [scheduler, setPermission]);

  // 使用者可能直接到系統設定開關，回到 App 時重新查詢
  useEffect(() => {
    if (!scheduler || !isNative()) return;
    const refresh = () => {
      if (document.visibilityState === "visible") void refreshExactAlarm();
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [scheduler]);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (isNative()) {
      try {
        const res = await LocalNotifications.requestPermissions();
        const granted = res.display === "granted";
        setPermission(granted ? "granted" : "denied");
        return granted;
      } catch {
        setPermission("unsupported");
        return false;
      }
    }
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return false;
    }
    if (Notification.permission === "granted") {
      setPermission("granted");
      return true;
    }
    if (Notification.permission === "denied") {
      setPermission("denied");
      return false;
    }
    const res = await Notification.requestPermission();
    setPermission(res as NotificationPermission);
    return res === "granted";
  }, [setPermission]);

  const fire = useCallback(async (title: string, body: string, sound = true): Promise<void> => {
    if (isNative()) {
      try {
        await ensureChannels();
        await LocalNotifications.schedule({
          notifications: [
            { id: Math.floor(Math.random() * 700000) + 100000, title, body, channelId: channelFor(sound) },
          ],
        });
      } catch {
        /* 忽略 */
      }
      return;
    }
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    try {
      // 相對於 base 的圖示路徑，部署在子路徑時也能載入
      new Notification(title, { body, icon: `${import.meta.env.BASE_URL}favicon.svg`, tag: "zwba-reminder", silent: !sound });
    } catch {
      /* 忽略 */
    }
  }, []);

  // 網頁版：頁面開著時每分鐘檢查。原生端由系統排程，這裡不再檢查，否則 App 開著時會收到兩次
  useEffect(() => {
    if (!scheduler || isNative() || permission !== "granted") return;
    const check = () => {
      const { reminder } = useRecordStore.getState().settings;
      if (!reminder.enabled) return;
      const anchor = reminder.mode === "interval" ? intervalAnchor(reminder.intervalHours) : 0;
      const key = webReminderDue(reminder, anchor, new Date());
      // 記在 localStorage：重新整理或同時開兩個分頁都不會重複發送
      if (!key || localStorage.getItem(WEB_FIRED_KEY) === key) return;
      localStorage.setItem(WEB_FIRED_KEY, key);
      void fire(reminderTitle(), reminderBody(), reminder.sound);
    };
    check();
    const timer = window.setInterval(check, 60_000);
    return () => window.clearInterval(timer);
  }, [scheduler, permission, fire]);

  // 提醒設定變動、通知或鬧鐘權限變動、App 啟動時重新排程（間隔模式的一次性通知也在此補滿）
  const reminder = useRecordStore((s) => s.settings.reminder);
  useEffect(() => {
    if (!scheduler) return;
    if (!reminder.enabled || reminder.mode !== "interval") clearIntervalAnchor();
    if (!isNative()) return;
    enqueue(() =>
      reminder.enabled && permission === "granted" ? scheduleNativeReminders(reminder) : cancelNativeReminders(),
    );
  }, [scheduler, reminder, permission, exactAlarm]);

  return {
    permission,
    requestPermission,
    exactAlarm,
    requestExactAlarm,
    fire,
    isNative: isNative(),
  };
}
