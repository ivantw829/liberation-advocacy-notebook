import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, ShieldAlert } from "lucide-react";
import { toast } from "@/store/useToastStore";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import OverlayTimerCard from "@/components/settings/OverlayTimerCard";

/** 後台保活：電池最佳化白名單與各廠牌 ROM 設定指引 */
export default function KeepAlivePanel() {
  const [ignored, setIgnored] = useState<boolean>(false);
  const [busy, setBusy] = useState<"none" | "request" | "status">("none");

  const refreshStatus = async () => {
    setBusy("status");
    try {
      const {
        checkKeepAliveStatus,
      } = await import("@/lib/keepAlive");
      const s = await checkKeepAliveStatus();
      setIgnored(s.ignored);
    } finally {
      setBusy("none");
    }
  };

  useEffect(() => {
    void refreshStatus();
  }, []);

  const onRequest = async () => {
    if (busy !== "none") return;
    setBusy("request");
    try {
      const {
        requestIgnoreBatteryOptimizations,
      } = await import("@/lib/keepAlive");
      const r = await requestIgnoreBatteryOptimizations();
      if (r.ignored) {
        setIgnored(true);
        toast(t("keepalive.alreadyEnabled"), "success");
      } else if (r.opened) {
        toast(t("keepalive.dialogOpened"), "default");
        // 2s 後重新檢查一次狀態
        setTimeout(() => void refreshStatus(), 2200);
      } else {
        toast(t("keepalive.fallbackToAppInfo"), "warn");
      }
    } finally {
      setBusy("none");
    }
  };

  const onOpenAppInfo = async () => {
    const { openAppInfo } = await import("@/lib/keepAlive");
    const ok = await openAppInfo();
    if (!ok) toast(t("keepalive.openFailed"), "warn");
  };

  const onOpenBatteryList = async () => {
    const { openBatteryOptimizationSettings } = await import("@/lib/keepAlive");
    const ok = await openBatteryOptimizationSettings();
    if (!ok) toast(t("keepalive.openFailed"), "warn");
  };

  return (
    <div className="space-y-4">
      {/* 全局懸浮窗（應用外計時，與後台運行強相關） */}
      <OverlayTimerCard />

      <div className="mb-2.5 label-eyebrow flex items-center gap-1.5">
        <ShieldAlert size={12} className="text-orange-400" /> {t("keepalive.title")}
      </div>

      {/* 狀態卡片 */}
      <div className={cn(
        "rounded-2xl border p-4",
        ignored
          ? "border-emerald-400/40 bg-emerald-400/5"
          : "border-orange-400/40 bg-orange-400/5",
      )}>
        <div className="flex items-start gap-3">
          <span className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            ignored ? "bg-emerald-400/15 text-emerald-300" : "bg-orange-400/15 text-orange-300",
          )}>
            {ignored ? <ShieldCheck size={20} /> : <ShieldAlert size={20} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-cream">
              {ignored ? t("keepalive.statusEnabled") : t("keepalive.statusDisabled")}
            </div>
            <div className="mt-1 text-xs leading-relaxed text-muted">
              {ignored
                ? t("keepalive.statusEnabledHint")
                : t("keepalive.statusDisabledHint")}
            </div>
          </div>
          {busy === "status" && <Loader2 size={14} className="animate-spin text-muted" />}
        </div>
      </div>

      {/* 操作按鈕組 */}
      <div className="space-y-2">
        <button
          onClick={onRequest}
          disabled={busy !== "none"}
          className={cn(
            "w-full rounded-xl border px-4 py-3 text-sm font-medium text-cream transition-all",
            "bg-amber text-ink-950 hover:bg-amber/90",
            busy !== "none" && "opacity-60 pointer-events-none",
          )}
        >
          {busy === "request" ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 size={14} className="animate-spin" /> {t("keepalive.requesting")}
            </span>
          ) : (
            t("keepalive.requestButton")
          )}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onOpenAppInfo}
            className="rounded-xl border border-line bg-ink-800 px-4 py-3 text-sm font-medium text-cream hover:border-amber/40"
          >
            {t("keepalive.openAppInfo")}
          </button>
          <button
            onClick={onOpenBatteryList}
            className="rounded-xl border border-line bg-ink-800 px-4 py-3 text-sm font-medium text-cream hover:border-amber/40"
          >
            {t("keepalive.openBatteryList")}
          </button>
        </div>
      </div>

      {/* 國內 ROM 手動設置指引 */}
      <div className="rounded-2xl border border-line bg-ink-900/60 p-4 space-y-2 text-xs leading-relaxed text-muted">
        <div className="text-sm font-medium text-cream">{t("keepalive.romGuideTitle")}</div>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t("keepalive.romGuide1")}</li>
          <li>{t("keepalive.romGuide2")}</li>
          <li>{t("keepalive.romGuide3")}</li>
          <li>{t("keepalive.romGuide4")}</li>
        </ul>
        <div className="pt-2 text-[11px] text-muted">
          {t("keepalive.romGuideNote")}
        </div>
      </div>
    </div>
  );
}
