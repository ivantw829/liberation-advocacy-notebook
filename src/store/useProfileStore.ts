import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { safeStorage } from "@/lib/safeStorage";

/** 可選頭像 emoji 列表（擴展到 36 個） */
export const AVATAR_OPTIONS = [
  "🌙", "✨", "🌸", "🍵", "🕯️", "🦊", "🐱", "🍃",
  "🔥", "💧", "🎭", "📖", "🎧", "🎲", "🪐", "🐚",
  "🌈", "⚡", "🍀", "🫧", "🌊", "🌻", "🍒", "🧸",
  "🌿", "🍑", "🪷", "🐯", "🦄", "🎐", "🌌", "🪄",
  "🧊", "🍯", "🌠", "🐢",
];

/** 本機個人資料（暱稱 / 頭像），僅存於 localStorage，不會上傳 */
interface ProfileState {
  name: string;
  avatar: string;

  setName: (name: string) => void;
  setAvatar: (avatar: string) => void;
  /** 恢復默認暱稱/頭像 */
  resetAll: () => void;
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      name: "我",
      avatar: "🌙",

      setName: (name) => set({ name: name.trim() || "我" }),
      setAvatar: (avatar) => set({ avatar }),
      resetAll: () => set({ name: "我", avatar: "🌙" }),
    }),
    {
      name: "zwba_profile",
      storage: createJSONStorage(() => safeStorage),
      // 只持久化暱稱與頭像，舊版遺留的雲端/社交欄位於下次寫入時自然清除
      partialize: (s) => ({ name: s.name, avatar: s.avatar }),
    },
  ),
);
