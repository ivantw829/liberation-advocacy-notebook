import { cn } from "@/lib/utils";

interface SwitchProps {
  checked: boolean;
  onChange: () => void;
  /** 螢幕閱讀器讀出的名稱：描述「這是什麼」，開或關由 aria-checked 表達 */
  label: string;
  disabled?: boolean;
  /** 等待使用者完成後續步驟（例如輸入密碼）時的過渡狀態 */
  pending?: boolean;
}

/** 共用開關 */
export default function Switch({ checked, onChange, label, disabled, pending = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "relative h-7 w-12 shrink-0 appearance-none rounded-full border-0 p-0 transition-colors disabled:opacity-40",
        pending ? "animate-pulse bg-amber/50" : checked ? "bg-amber" : "bg-ink-600",
      )}
    >
      <span
        className={cn(
          "absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform",
          checked || pending ? "translate-x-5" : "translate-x-0",
        )}
      />
    </button>
  );
}
