import { useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import UpdateDialog from "@/components/UpdateDialog";
import { toast } from "@/store/useToastStore";
import { APP_VERSION, checkUpdate, type VersionInfo } from "@/config/appVersion";
import { t } from "@/lib/i18n";

const INTRO_URL = "https://liberate.asdtw.org/intro/";

/** 關於：目前版本、檢查更新與介紹頁 */
export default function AboutPanel() {
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<VersionInfo | null>(null);
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-ink-900/60 p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs text-muted">{t("settings.about.currentVersion")}</span>
          <span className="font-mono text-xs text-amber-glow">v{APP_VERSION}</span>
        </div>
        <button
          onClick={async () => {
            if (checkingUpdate) return;
            setCheckingUpdate(true);
            try {
              const { hasUpdate, failed, info } = await checkUpdate();
              if (failed) toast(t("settings.about.checkFailed"), "warn");
              else if (hasUpdate && info) setUpdateInfo(info);
              else toast(t("settings.about.isLatest"), "success");
            } finally {
              setCheckingUpdate(false);
            }
          }}
          disabled={checkingUpdate}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-ink-800 px-4 py-2.5 text-sm text-mist transition-colors hover:border-amber/40 hover:text-amber-glow disabled:opacity-60"
        >
          <RefreshCw size={15} className={checkingUpdate ? "animate-spin" : ""} />
          {checkingUpdate ? t("settings.about.checking") : t("settings.about.checkUpdate")}
        </button>
      </div>
      <a
        href={INTRO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex w-full items-center justify-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm text-mist transition-colors hover:border-amber/40 hover:text-amber-glow"
      >
        {t("settings.about.intro")}
        <ExternalLink size={13} className="opacity-70" aria-hidden />
      </a>
      {updateInfo && (
        <UpdateDialog info={updateInfo} onClose={() => setUpdateInfo(null)} />
      )}
    </div>
  );
}
