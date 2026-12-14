import { createPortal } from "react-dom";
import { Download } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import type { VersionInfo } from "@/config/appVersion";
import { t } from "@/lib/i18n";
import { useBackHandler } from "@/lib/backNav";

/**
 * 有新版本時的提示：版本號、更新內容與下載按鈕
 * 掛到 body：從「關於」Sheet 內開啟時，面板的 transform 動畫與 overflow-hidden
 * 會讓 fixed 定位被困在面板裡，導致對話框跑位、被裁切
 */
export default function UpdateDialog({ info, onClose }: { info: VersionInfo; onClose: () => void }) {
  useBackHandler(true, onClose, 130);
  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-line bg-ink-900 p-6 shadow-2xl"
        role="dialog"
        aria-modal="true"
      >
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber/15 text-amber-glow">
            <Download size={20} />
          </div>
          <div>
            <h3 className="text-base font-medium text-cream">{t("settings.about.hasNewVersion")}</h3>
            <p className="text-xs text-muted">v{info.version}</p>
          </div>
        </div>
        {info.notes && (
          <div className="mb-4 max-h-40 overflow-y-auto rounded-lg border border-line bg-ink-800/60 p-3 text-xs leading-relaxed text-mist whitespace-pre-wrap">
            {info.notes}
          </div>
        )}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 rounded-full border border-line bg-ink-800 py-2.5 text-sm text-mist transition-colors hover:bg-ink-700"
          >
            {t("common.cancel")}
          </button>
          <button
            onClick={() => {
              const target = Capacitor.isNativePlatform() ? "_system" : "_blank";
              window.open(info.apkUrl, target, "noopener,noreferrer");
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-amber px-4 py-2.5 text-sm text-ink-950 transition-colors hover:bg-amber-glow"
          >
            <Download size={15} />
            {t("settings.about.downloadUpdate")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
