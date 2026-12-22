/** 紀錄類型：solo = 自慰（一個人），partner = 親熱（做愛） */
export type RecordKind = "solo" | "partner";

// 一條記錄
export interface RecordEntry {
  id: string;
  timestamp: number; // 發生時間戳（毫秒）
  kind: RecordKind; // 紀錄類型；v7 之前的舊資料一律視為 solo
  duration: number; // 時長（分鐘）
  forms: string[]; // 刺激形式：影片、音訊、文字、想像…
  tools: string[]; // 輔助道具：手、玩具、其他…
  partners: string[]; // 對象（暱稱），僅親熱紀錄使用
  acts: string[]; // 行為：親吻、愛撫、口交…，僅親熱紀錄使用
  note?: string; // 備註，可選
  orgasms?: number; // 高潮次數（非負整數），v9 新增；舊紀錄沒有此欄位代表未記錄
  createdAt: number; // 記錄創建時間戳
  /**
   * true = 計時按鈕產生的（真實使用時長）
   * false = "記錄一次"表單手動補錄的
   */
  isTimerEntry: boolean;
}

export type ReminderMode = "daily" | "weekly" | "interval";

export interface ReminderConfig {
  enabled: boolean;
  sound: boolean; // 是否播放提示音（Android 以不同通知頻道實作）
  mode: ReminderMode; // 提醒頻率模式
  time: string; // "HH:mm" 格式，daily / weekly 模式用
  weekdays: number[]; // weekly 模式：0=週日,1=週一...6=週六
  intervalHours: number; // interval 模式：每隔 N 小時提醒一次
}

export interface Preset {
  id: string;
  name: string;
  forms: string[];
  tools: string[];
}

export interface LockConfig {
  enabled: boolean;
  /** 4~8 位數字密碼（SHA-256 hex 摘要存儲，不保存明文） */
  passwordHash?: string;
  /** 退到背景超過幾秒後重新上鎖：0 = 立即，null = 只在重新開啟 App 時；v10 新增 */
  autoLockSeconds: number | null;
}

export interface Settings {
  forms: string[]; // 形式庫（含默認 + 自定義）
  tools: string[]; // 道具庫（含默認 + 自定義）
  partners: string[]; // 對象庫（親熱紀錄用，使用者自行新增）
  acts: string[]; // 行為庫（親熱紀錄用，含預設 + 自訂）
  presets: Preset[]; // 快捷預設組合
  reminder: ReminderConfig; // 每日提醒
  lock: LockConfig; // 密碼鎖
  showFloatingTimer: boolean; // 是否顯示右下角浮動計時按鈕
  overlayTimer: boolean; // 計時時是否顯示全局懸浮窗（應用外，僅原生）
}

export type ViewKey = "overview" | "record" | "profile";
