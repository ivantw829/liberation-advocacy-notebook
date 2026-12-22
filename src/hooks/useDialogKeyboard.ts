import { useEffect } from "react";
import { dispatchBack } from "@/lib/backNav";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * 對話框的鍵盤操作：
 * - Esc 交給 backNav，只處理最上層的疊層（巢狀時不會一次關掉兩層，密碼鎖蓋著時也不會關掉下面的內容）
 * - Tab 只在對話框內循環，不會跑到後方頁面
 */
export function useDialogKeyboard(open: boolean, panelRef: React.RefObject<HTMLElement>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // isComposing：輸入法選字時按 Esc 是取消選字，不是關閉
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        dispatchBack();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      const dialogs = document.querySelectorAll('[aria-modal="true"]');
      if (!panel || dialogs[dialogs.length - 1] !== panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !panel.contains(active) || active === panel;
      if (e.shiftKey ? active === first || outside : active === last || !panel.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, panelRef]);
}
