import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { useBackHandler } from "@/lib/backNav";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** 標題左側圖示 */
  icon?: React.ReactNode;
  /** 標題列左側改為「返回」等自訂元素 */
  leading?: React.ReactNode;
  /** 固定在底部、不隨內容捲動的操作列 */
  footer?: React.ReactNode;
  children: React.ReactNode;
  /** false：點背景與 Esc 不會關閉（用於會遺失資料的流程） */
  dismissible?: boolean;
  /** 隱藏右上角關閉鈕 */
  hideClose?: boolean;
  /** 疊層高度，巢狀彈窗時調高 */
  zIndex?: number;
  className?: string;
  bodyClassName?: string;
}

/** 目前開啟中的 Sheet 數量：全部關閉後才解除背景捲動鎖定 */
let openCount = 0;

/**
 * 通用底部抽屜：
 * - 手機貼齊底部（含安全區），平板 / 桌面置中為卡片
 * - 內容過長時只捲動中段，標題列與 footer 固定
 * - 背板需「按下與放開都在背板上」才關閉：
 *   · 若只看 pointerDown 就關閉，手機上放開手指後的 click 會穿透到後方按鈕
 *   · 若只看 click，開啟本 Sheet 那次點按的 trailing click 會被背板接住而立刻關閉
 */
export default function Sheet({
  open,
  onClose,
  title,
  description,
  icon,
  leading,
  footer,
  children,
  dismissible = true,
  hideClose = false,
  zIndex = 60,
  className,
  bodyClassName,
}: SheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  /** 這次點按是否從背板開始 */
  const pressedBackdrop = useRef(false);

  // 返回鍵 / 返回手勢：關閉這個抽屜；不可關閉的流程則吃掉返回，避免跳離畫面遺失資料
  useBackHandler(open, () => {
    if (dismissible) onCloseRef.current();
  }, zIndex);

  // Esc 關閉
  useEffect(() => {
    if (!open || !dismissible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismissible]);

  // 鎖定背景捲動，並把焦點移入面板（螢幕閱讀器與鍵盤使用者）
  useEffect(() => {
    if (!open) return;
    pressedBackdrop.current = false;
    openCount += 1;
    document.body.style.overflow = "hidden";
    const prevFocus = document.activeElement as HTMLElement | null;
    // 若內容沒有自動聚焦的欄位，聚焦到面板本身
    const id = requestAnimationFrame(() => {
      if (panelRef.current && !panelRef.current.contains(document.activeElement)) {
        panelRef.current.focus({ preventScroll: true });
      }
    });
    return () => {
      cancelAnimationFrame(id);
      openCount = Math.max(0, openCount - 1);
      if (openCount === 0) document.body.style.overflow = "";
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  const hasHeader = title || leading || !hideClose;

  // 掛到 body：頁面內容（main）有自己的疊層，直接渲染會被底部導覽列與浮動按鈕壓住
  return createPortal(
    <div className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-6" style={{ zIndex }}>
      <div
        className="absolute inset-0 animate-fadeIn bg-ink-950/75 backdrop-blur-sm"
        onPointerDown={() => {
          pressedBackdrop.current = true;
        }}
        onClick={() => {
          const fromBackdrop = pressedBackdrop.current;
          pressedBackdrop.current = false;
          if (dismissible && fromBackdrop) onClose();
        }}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          "relative flex max-h-[92dvh] w-full max-w-lg animate-slideUp flex-col overflow-hidden outline-none",
          "rounded-t-[28px] border border-b-0 border-line/80 bg-ink-900 shadow-[0_-12px_40px_rgba(0,0,0,0.55)]",
          "sm:max-h-[85dvh] sm:animate-riseIn sm:rounded-[28px] sm:border-b",
          className,
        )}
      >
        {/* 拖曳把手（視覺提示這是可關閉的底部抽屜） */}
        <div className="flex shrink-0 justify-center pt-2.5 sm:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-line" />
        </div>

        {hasHeader && (
          <div className="flex shrink-0 items-start gap-3 px-5 pb-3 pt-3 sm:pt-5">
            {leading}
            {icon && <span className="mt-0.5 shrink-0 text-amber">{icon}</span>}
            <div className="min-w-0 flex-1">
              {title && (
                <h3 id={titleId} className="font-display text-xl leading-snug text-cream">
                  {title}
                </h3>
              )}
              {description && <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>}
            </div>
            {!hideClose && (
              <button onClick={onClose} className="icon-btn -mr-2 -mt-1" aria-label={t("common.close")}>
                <X size={18} />
              </button>
            )}
          </div>
        )}

        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5",
            footer ? "pb-3" : "pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)]",
            bodyClassName,
          )}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-line/50 bg-ink-900 px-5 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] pt-3">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
