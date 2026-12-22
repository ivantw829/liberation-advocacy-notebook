import { Download, Replace } from "lucide-react";
import type { ReactNode } from "react";
import Sheet from "@/components/Sheet";
import { applyBackup } from "@/lib/backup";
import { countNew, type ParsedBackup } from "@/lib/backupFormat";
import { t } from "@/lib/i18n";
import { useRecordStore } from "@/store/useRecordStore";

/** 匯入前的確認：列出檔案內容，由使用者選擇合併或取代 */
export default function ImportDialog({ backup, onClose }: { backup: ParsedBackup; onClose: () => void }) {
  const records = useRecordStore((s) => s.records);
  const apply = (mode: "merge" | "replace") => {
    applyBackup(backup, mode);
    onClose();
  };

  return (
    <Sheet open onClose={onClose} zIndex={110} className="sm:max-w-md" title={t("settings.importDialog.title")}>
      <dl className="divide-y divide-line/50 rounded-2xl border border-line bg-ink-850/60 px-4 text-sm">
        <Row label={t("settings.importDialog.inFile")} value={t("settings.importDialog.count", backup.records.length)} />
        <Row label={t("settings.importDialog.newOnes")} value={t("settings.importDialog.count", countNew(records, backup.records))} />
        <Row label={t("settings.importDialog.current")} value={t("settings.importDialog.count", records.length)} />
        <Row
          label={t("settings.importDialog.settings")}
          value={backup.settings ? t("settings.importDialog.included") : t("settings.importDialog.notIncluded")}
        />
      </dl>
      {backup.skipped > 0 && (
        <p className="mt-3 text-xs text-red-300">{t("settings.importDialog.skipped", backup.skipped)}</p>
      )}
      <div className="mt-4 space-y-2.5">
        <Choice
          icon={<Download size={18} />}
          title={t("settings.importDialog.merge")}
          desc={t("settings.importDialog.mergeDesc")}
          onClick={() => apply("merge")}
          primary
        />
        <Choice
          icon={<Replace size={18} />}
          title={t("settings.importDialog.replace")}
          desc={t("settings.importDialog.replaceDesc", records.length)}
          onClick={() => apply("replace")}
        />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted">{t("settings.importDialog.lockNote")}</p>
    </Sheet>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="text-cream">{value}</dd>
    </div>
  );
}

function Choice({
  icon,
  title,
  desc,
  onClick,
  primary = false,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        primary
          ? "flex w-full items-start gap-3 rounded-2xl border border-amber/50 bg-amber/10 p-4 text-left transition-colors hover:bg-amber/15"
          : "flex w-full items-start gap-3 rounded-2xl border border-line bg-ink-850/60 p-4 text-left transition-colors hover:border-red-400/40"
      }
    >
      <span className={primary ? "mt-0.5 text-amber-glow" : "mt-0.5 text-mist"}>{icon}</span>
      <span>
        <span className="block text-sm font-medium text-cream">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted">{desc}</span>
      </span>
    </button>
  );
}
