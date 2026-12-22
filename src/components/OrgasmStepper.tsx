import { Minus, Plus } from "lucide-react";
import { MAX_ORGASMS } from "@/lib/normalize";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface OrgasmStepperProps {
  value: number;
  onChange: (v: number) => void;
  id?: string;
  className?: string;
}

/** 高潮次數的加減按鈕：0 ~ MAX_ORGASMS 的整數 */
export default function OrgasmStepper({ value, onChange, id, className }: OrgasmStepperProps) {
  const set = (v: number) => onChange(Math.min(MAX_ORGASMS, Math.max(0, v)));

  return (
    <div id={id} role="group" className={cn("flex items-center gap-3", className)}>
      <button
        type="button"
        onClick={() => set(value - 1)}
        disabled={value <= 0}
        aria-label={t("orgasmStepper.decrease")}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-mist transition-colors hover:bg-ink-800 disabled:opacity-40"
      >
        <Minus size={16} />
      </button>
      <span className="min-w-[3.5rem] text-center font-mono text-2xl text-amber-glow" aria-live="polite">
        {value}
        <span className="ml-1 font-sans text-xs text-muted">{t("orgasmStepper.unit")}</span>
      </span>
      <button
        type="button"
        onClick={() => set(value + 1)}
        disabled={value >= MAX_ORGASMS}
        aria-label={t("orgasmStepper.increase")}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-amber/40 bg-amber/10 text-amber-glow transition-colors hover:bg-amber/20 disabled:opacity-40"
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
