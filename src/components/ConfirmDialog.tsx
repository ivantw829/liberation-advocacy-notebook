import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useBackHandler } from "@/lib/backNav";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmText,
  cancelText,
  danger,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  /** 按下與放開都在背板上才關閉，避免放開後的 click 穿透到後方按鈕 */
  const pressedBackdrop = useRef(false);

  useBackHandler(open, onCancel, 120);

  useEffect(() => {
    if (!open) return;
    pressedBackdrop.current = false;
    // 危險操作預設聚焦在「取消」，避免按 Enter 誤刪
    cancelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onCancel]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-6">
      <div
        className="absolute inset-0 animate-fadeIn bg-ink-950/75 backdrop-blur-sm"
        onPointerDown={() => {
          pressedBackdrop.current = true;
        }}
        onClick={() => {
          const fromBackdrop = pressedBackdrop.current;
          pressedBackdrop.current = false;
          if (fromBackdrop) onCancel();
        }}
        aria-hidden
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-sm animate-riseIn rounded-[24px] border border-line/80 bg-ink-900 p-6 shadow-card"
      >
        {danger && (
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-red-500/15 text-red-300">
            <AlertTriangle size={20} />
          </div>
        )}
        <h3 id={titleId} className="font-display text-xl text-cream">{title}</h3>
        <p className="mb-6 mt-2 text-sm leading-relaxed text-muted">{message}</p>
        <div className="flex gap-2.5">
          <button ref={cancelRef} onClick={onCancel} className="btn-secondary flex-1 py-3">
            {cancelText ?? t("confirmDialog.cancel")}
          </button>
          <button
            onClick={onConfirm}
            className={cn(
              "btn flex-1 py-3",
              danger ? "bg-red-500/90 text-white hover:bg-red-500" : "bg-amber text-ink-950 hover:bg-amber-glow",
            )}
          >
            {confirmText ?? t("confirmDialog.confirm")}
          </button>
                </div>
      </div>
    </div>,
    document.body,
  );
}
