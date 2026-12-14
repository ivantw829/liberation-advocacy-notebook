import { Megaphone } from "lucide-react";
import type { Announcement } from "@/config/appVersion";
import { t } from "@/lib/i18n";
import { useBackHandler } from "@/lib/backNav";

/** 開發者公告：內容來自 version.json，以純文字顯示 */
export default function AnnouncementDialog({ announcement, onClose }: { announcement: Announcement; onClose: () => void }) {
  useBackHandler(true, onClose, 130);
  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 p-6" onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-2xl border border-line bg-ink-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber/15 text-amber-glow">
            <Megaphone size={20} />
          </div>
          <h3 className="text-base font-medium text-cream">{announcement.title ?? t("announcement.title")}</h3>
        </div>
        <div className="mb-4 max-h-60 overflow-y-auto rounded-lg border border-line bg-ink-800/60 p-3 text-sm leading-relaxed text-mist whitespace-pre-wrap">
          {announcement.text}
        </div>
        <button
          onClick={onClose}
          className="w-full rounded-full bg-amber py-2.5 text-sm text-ink-950 transition-colors hover:bg-amber-glow"
        >
          {t("announcement.gotIt")}
        </button>
      </div>
    </div>
  );
}
