// JSON 備份的匯出與匯入流程（含提示訊息）；格式與合併規則見 backupFormat.ts
import { APP_VERSION } from "@/config/appVersion";
import { useBackupStore } from "@/store/useBackupStore";
import { useRecordStore } from "@/store/useRecordStore";
import { toast } from "@/store/useToastStore";
import { mergeBackup, parseBackup, replaceWithBackup, serializeBackup, type ParsedBackup } from "@/lib/backupFormat";
import { localDateStamp } from "@/lib/date";
import { t } from "@/lib/i18n";
import { saveFile } from "@/lib/saveFile";

/** 匯出紀錄與設定為 JSON 備份檔（無紀錄時僅提示） */
export async function exportBackupJson(): Promise<void> {
  const { records, settings } = useRecordStore.getState();
  if (records.length === 0) {
    toast(t("settings.dataExport.noRecordsToExport"), "warn");
    return;
  }
  try {
    await saveFile({
      filename: `zwba-backup-${localDateStamp()}.json`,
      content: serializeBackup(records, settings, APP_VERSION),
      mimeType: "application/json",
    });
    useBackupStore.getState().markBackedUp();
    toast(t("settings.dataExport.exportSuccess"), "success");
  } catch (err) {
    console.error(err);
    toast(t("settings.dataExport.exportFailed"), "warn");
  }
}

/** 讀取並驗證備份檔；不修改任何資料，由使用者確認後再呼叫 applyBackup */
export async function readBackupFile(file: File): Promise<ParsedBackup | null> {
  try {
    const parsed = parseBackup(await file.text());
    if (parsed) return parsed;
  } catch (err) {
    console.error(err);
  }
  toast(t("settings.dataExport.invalidFileFormat"), "warn");
  return null;
}

/** 套用備份；提示訊息附「撤銷」，可回到匯入前的狀態 */
export function applyBackup(backup: ParsedBackup, mode: "merge" | "replace"): void {
  const { records, settings, applyImport } = useRecordStore.getState();
  const before = { records, settings };
  const next = mode === "merge" ? mergeBackup(before, backup) : replaceWithBackup(before, backup);
  applyImport(next);
  const message =
    mode === "merge"
      ? t("settings.dataExport.mergeSuccess", next.records.length - records.length)
      : t("settings.dataExport.importSuccess", next.records.length);
  toast(message, "success", {
    label: t("common.undo"),
    durationMs: 12_000,
    onAction: () => {
      applyImport(before);
      toast(t("settings.dataExport.importUndone"), "success");
    },
  });
}
