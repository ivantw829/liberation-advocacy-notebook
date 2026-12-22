import { HardDriveDownload, X } from "lucide-react";
import { exportBackupJson } from "@/lib/backup";
import { BACKUP_REMIND_DAYS, isBackupDue } from "@/lib/backupFormat";
import { t } from "@/lib/i18n";
import { useBackupStore } from "@/store/useBackupStore";
import { useRecordStore } from "@/store/useRecordStore";

/** 太久沒備份時的提示（總覽頁）；關閉後 30 天內不再出現 */
export default function BackupReminder({ now }: { now: number }) {
  const records = useRecordStore((s) => s.records);
  const lastBackupAt = useBackupStore((s) => s.lastBackupAt);
  const dismissedAt = useBackupStore((s) => s.dismissedAt);
  const dismiss = useBackupStore((s) => s.dismissReminder);

  if (!isBackupDue(records, { lastBackupAt, dismissedAt }, now)) return null;

  return (
    <aside className="flex items-start gap-3 rounded-2xl border border-line bg-ink-850/70 p-4">
      <HardDriveDownload size={18} className="mt-0.5 shrink-0 text-amber-glow" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-cream">
          {lastBackupAt === null ? t("backupReminder.never") : t("backupReminder.stale", BACKUP_REMIND_DAYS)}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{t("backupReminder.desc")}</p>
        <button onClick={() => void exportBackupJson()} className="btn-secondary mt-3 py-2 text-xs">
          {t("backupReminder.action")}
        </button>
      </div>
      <button onClick={dismiss} className="icon-btn -mr-2 -mt-2" aria-label={t("common.close")}>
        <X size={16} />
      </button>
    </aside>
  );
}
