/** 產生唯一 id；舊版 WebView 或非安全環境沒有 randomUUID 時退回時間戳加亂數 */
export function genId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
