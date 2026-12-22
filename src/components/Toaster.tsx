import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { useToastStore } from "@/store/useToastStore";
import { cn } from "@/lib/utils";

const ICONS = {
  success: CheckCircle2,
  warn: AlertCircle,
  default: Info,
} as const;

export default function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[190] flex flex-col items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon = ICONS[t.tone];
        return (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex max-w-[min(26rem,100%)] animate-riseIn items-center gap-2.5 rounded-2xl border py-2.5 pl-3.5 pr-2.5 text-sm shadow-card backdrop-blur-md",
              t.tone === "success" && "border-amber/40 bg-ink-900/90 text-amber-glow",
              t.tone === "warn" && "border-red-400/40 bg-ink-900/90 text-red-200",
              t.tone === "default" && "border-line bg-ink-900/90 text-cream",
            )}
          >
            <button onClick={() => dismiss(t.id)} className="flex min-w-0 items-center gap-2.5 text-left">
              <Icon size={16} className="shrink-0" />
              <span className="min-w-0">{t.message}</span>
            </button>
            {t.action && (
              <button
                onClick={() => {
                  t.action?.onAction();
                  dismiss(t.id);
                }}
                className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold transition-colors hover:bg-white/20"
              >
                {t.action.label}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
