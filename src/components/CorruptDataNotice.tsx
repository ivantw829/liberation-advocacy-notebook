import { useMemo, useState } from "react";
import { LifeBuoy } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { CORRUPT_STORE_KEY, redactLock, salvageRecords } from "@/lib/corruptStore";
import { localDateStamp } from "@/lib/date";
import { t } from "@/lib/i18n";
import { saveFile } from "@/lib/saveFile";
import { useRecordStore } from "@/store/useRecordStore";
import { toast } from "@/store/useToastStore";

function readCorrupt(): string | null {
  try {
    return localStorage.getItem(CORRUPT_STORE_KEY);
  } catch {
    return null;
  }
}

/** 有讀不出來而另外保留的資料時，提供救回、匯出與刪除（總覽與資料備份頁） */
export default function CorruptDataNotice() {
  const records = useRecordStore((s) => s.records);
  const restoreRecords = useRecordStore((s) => s.restoreRecords);
  const [raw, setRaw] = useState(readCorrupt);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const salvaged = useMemo(() => (raw ? salvageRecords(raw) : []), [raw]);
  const missing = useMemo(() => {
    const ids = new Set(records.map((r) => r.id));
    return salvaged.filter((r) => !ids.has(r.id));
  }, [salvaged, records]);

  if (!raw) return null;

  const handleExport = async () => {
    try {
      await saveFile({
        filename: `zwba-corrupt-${localDateStamp()}.txt`,
        content: redactLock(raw),
        mimeType: "text/plain",
      });
      toast(t("corruptData.exported"), "success");
    } catch (err) {
      console.error(err);
      toast(t("settings.dataExport.exportFailed"), "warn");
    }
  };

  return (
    <aside className="flex items-start gap-3 rounded-2xl border border-red-400/30 bg-red-500/[0.07] p-4">
      <LifeBuoy size={18} className="mt-0.5 shrink-0 text-red-300" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-cream">{t("corruptData.title")}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          {missing.length > 0 ? t("corruptData.recoverable", missing.length) : t("corruptData.nothingToRecover")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {missing.length > 0 && (
            <button
              onClick={() => {
                restoreRecords(missing);
                toast(t("corruptData.recovered", missing.length), "success");
              }}
              className="btn-secondary py-2 text-xs"
            >
              {t("corruptData.recover")}
            </button>
          )}
          <button onClick={() => void handleExport()} className="btn-secondary py-2 text-xs">
            {t("corruptData.export")}
          </button>
          <button onClick={() => setConfirmDelete(true)} className="btn-ghost py-2 text-xs">
            {t("corruptData.delete")}
          </button>
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        danger
        title={t("corruptData.deleteConfirm")}
        message={t("corruptData.deleteWarning")}
        confirmText={t("common.delete")}
        onConfirm={() => {
          try {
            localStorage.removeItem(CORRUPT_STORE_KEY);
          } catch {
            /* 忽略 */
          }
          setConfirmDelete(false);
          setRaw(null);
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </aside>
  );
}
