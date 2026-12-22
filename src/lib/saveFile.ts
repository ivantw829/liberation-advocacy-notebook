import { Capacitor, registerPlugin, Plugin } from "@capacitor/core";

interface SaveFileOptions {
  filename: string;
  /** 文字（以 UTF-8 寫入）或二進位內容 */
  content: string | Uint8Array<ArrayBuffer>;
  mimeType: string;
}

/* ==================== 原生 FileSavePlugin 介面 ==================== */
interface FileSavePluginInstance extends Plugin {
  saveToDownloads(options: {
    filename: string;
    contentBase64: string;
    mimeType?: string;
  }): Promise<{ success: boolean; filename: string; path: string; size: number }>;
}

const FileSavePlugin = registerPlugin<FileSavePluginInstance>("FileSavePlugin", {
  // web fallback（Android 包不會走到這裡，僅在非原生環境時防止註冊報錯）
  web: {
    async saveToDownloads() {
      throw new Error("FileSavePlugin is Android-only; falling back to <a download>");
    },
  },
});

/** 位元組 → Base64；分段轉換，避免大檔案一次展開參數造成堆疊溢位 */
function bytesToBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

/**
 * 儲存檔案：
 *  - Android 原生 → FileSavePlugin 寫入系統公用的「下載」資料夾。失敗時直接拋出錯誤，
 *    由呼叫端提示：WebView 不支援 <a download>，退回網頁做法只會讓使用者誤以為已存檔。
 *  - 瀏覽器 → Blob + <a download>。
 */
export async function saveFile({ filename, content, mimeType }: SaveFileOptions): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content;
    await FileSavePlugin.saveToDownloads({ filename, contentBase64: bytesToBase64(bytes), mimeType });
    return;
  }

  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
