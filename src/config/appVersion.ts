/** App 版本配置（請透過 `npm run version:sync` 統一更新，勿單獨手改） */

export const APP_VERSION = "0.6.2";

export const VERSION_CHECK_URL =
  import.meta.env.VITE_VERSION_CHECK_URL ||
  "https://liberate.asdtw.org/version.json";

/** 開發者公告：同一個 id 只會顯示一次，要發新公告請換一個 id */
export interface Announcement {
  id: string;
  title?: string;
  text: string;
}

export interface VersionInfo {
  version: string;
  apkUrl: string;
  notes?: string;
  announcement?: Announcement;
}

/** 比較版本號，回傳 true 表示 remote 比 local 新 */
export function isNewerVersion(remote: string, local: string): boolean {
  const r = remote.split(".").map(Number);
  const l = local.split(".").map(Number);
  for (let i = 0; i < Math.max(r.length, l.length); i++) {
    const rv = r[i] ?? 0;
    const lv = l[i] ?? 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

const MAX_ANNOUNCEMENT_LENGTH = 2000;

/** 驗證公告欄位；格式不對就當作沒有公告，不影響版本檢查 */
function parseAnnouncement(data: unknown): Announcement | undefined {
  if (!data || typeof data !== "object") return undefined;
  const a = data as Record<string, unknown>;
  if (typeof a.id !== "string" || !a.id.trim() || a.id.length > 64) return undefined;
  if (typeof a.text !== "string" || !a.text.trim()) return undefined;
  const title = typeof a.title === "string" && a.title.trim() ? a.title.trim().slice(0, 100) : undefined;
  return { id: a.id, title, text: a.text.trim().slice(0, MAX_ANNOUNCEMENT_LENGTH) };
}

/** 驗證遠端 version.json 內容，只接受合法版本號與 https 下載連結 */
function parseVersionInfo(data: unknown): VersionInfo | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.version !== "string" || !/^\d+(\.\d+){0,3}$/.test(d.version)) return null;
  if (typeof d.apkUrl !== "string") return null;
  try {
    if (new URL(d.apkUrl).protocol !== "https:") return null;
  } catch {
    return null;
  }
  return {
    version: d.version,
    apkUrl: d.apkUrl,
    notes: typeof d.notes === "string" ? d.notes : undefined,
    announcement: parseAnnouncement(d.announcement),
  };
}

/** 逾時（毫秒）：網路不佳時不讓「檢查中」卡住 */
const CHECK_TIMEOUT_MS = 8000;

/**
 * 檢查更新（任何失敗皆靜默回傳無更新，不影響本機功能）
 * `failed` 表示沒能取得有效的版本資訊（離線、逾時、格式錯誤）
 * 成功時一律回傳 `info`（公告不論有無新版都要讀），是否有新版看 `hasUpdate`
 */
export async function checkUpdate(): Promise<{ hasUpdate: boolean; failed?: boolean; info?: VersionInfo }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    // ?t= 繞過 CDN 快取，no-store 繞過瀏覽器 HTTP 快取
    const res = await fetch(`${VERSION_CHECK_URL}?t=${Date.now()}`, { cache: "no-store", signal: controller.signal });
    if (!res.ok) return { hasUpdate: false, failed: true };
    const info = parseVersionInfo(await res.json());
    if (!info) return { hasUpdate: false, failed: true };
    return { hasUpdate: isNewerVersion(info.version, APP_VERSION), info };
  } catch {
    return { hasUpdate: false, failed: true };
  } finally {
    clearTimeout(timer);
  }
}
