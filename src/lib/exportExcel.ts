import type { RecordEntry } from "@/types";
import { localDateStamp } from "./date";
import { saveFile } from "./saveFile";
import { buildXlsx, type Cell, type Column } from "./xlsx";
import { t } from "@/lib/i18n";

const SEPARATOR = "、";

/** 紀錄 → 試算表內容（依時間由新到舊） */
export function recordsToSheet(records: RecordEntry[]): { columns: Column[]; rows: Cell[][] } {
  const columns: Column[] = [
    { header: t("settings.dataExport.excelHeaders.dateTime"), width: 18 },
    { header: t("settings.dataExport.excelHeaders.kind"), width: 8 },
    { header: t("settings.dataExport.excelHeaders.durationMinutes"), width: 14 },
    { header: t("settings.dataExport.excelHeaders.orgasms"), width: 10 },
    { header: t("settings.dataExport.excelHeaders.partners"), width: 16 },
    { header: t("settings.dataExport.excelHeaders.acts"), width: 22 },
    { header: t("settings.dataExport.excelHeaders.forms"), width: 18 },
    { header: t("settings.dataExport.excelHeaders.tools"), width: 16 },
    { header: t("settings.dataExport.excelHeaders.note"), width: 40 },
    { header: t("settings.dataExport.excelHeaders.createdAt"), width: 18 },
  ];
  const rows = [...records]
    .sort((a, b) => b.timestamp - a.timestamp)
    .map((r): Cell[] => [
      new Date(r.timestamp),
      r.kind === "partner" ? t("recordKind.partner") : t("recordKind.solo"),
      // 計時紀錄是帶秒數的分鐘，取到小數兩位
      r.duration > 0 ? Math.round(r.duration * 100) / 100 : null,
      r.orgasms,
      r.partners.join(SEPARATOR),
      r.acts.join(SEPARATOR),
      r.forms.join(SEPARATOR),
      r.tools.join(SEPARATOR),
      r.note,
      new Date(r.createdAt),
    ]);
  return { columns, rows };
}

/** 匯出為 .xlsx，方便使用者自行查看或分析（要還原資料請用 JSON 備份） */
export async function exportRecordsXlsx(records: RecordEntry[]): Promise<void> {
  const { columns, rows } = recordsToSheet(records);
  await saveFile({
    filename: `${t("app.name")}-${t("record.title")}-${localDateStamp()}.xlsx`,
    content: buildXlsx(t("record.title"), columns, rows),
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
