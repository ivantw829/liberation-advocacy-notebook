import { Clock, Pencil, Timer, Trash2, NotebookPen, User, Users } from "lucide-react";
import type { RecordEntry } from "@/types";
import { formatDuration, formatDateCN, formatTime, weekdayLabel } from "@/lib/date";
import { t } from "@/lib/i18n";
import Sheet from "@/components/Sheet";
import Metric from "@/components/Metric";

interface RecordDetailSheetProps {
  record: RecordEntry | null;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export default function RecordDetailSheet({
  record,
  onClose,
  onEdit,
  onDelete,
}: RecordDetailSheetProps) {
  if (!record) return null;

  const isPartner = record.kind === "partner";
  const hasForms = record.forms && record.forms.length > 0;
  const hasTools = record.tools && record.tools.length > 0;
  const totalSec = Math.round(record.duration * 60);

  return (
    <Sheet
      open
      onClose={onClose}
      title={t("recordDetail.title")}
      footer={
        <div className="flex items-center gap-3">
          <button onClick={onDelete} className="btn-danger py-3">
            <Trash2 size={15} />
            {t("recordDetail.delete")}
          </button>
          <button onClick={onEdit} className="btn-primary flex-1">
            <Pencil size={15} />
            {t("recordDetail.edit")}
          </button>
        </div>
      }
    >
      {/* 時間與時長 */}
      <div className="mb-4 rounded-2xl border border-line bg-ink-850/80 p-4">
        <div className="flex items-center gap-2 text-sm text-mist">
          <Clock size={14} className="text-muted" />
          <span>{formatDateCN(record.timestamp)}</span>
          <span className="text-muted">{weekdayLabel(record.timestamp)}</span>
          <span className="ml-auto font-mono text-amber-glow">{formatTime(record.timestamp)}</span>
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <Metric value={formatDuration(record.duration)} numClass="text-4xl" unitClass="text-sm" className="text-amber-glow" />
          <span className="text-xs text-muted">{t("recordDetail.secondUnit", totalSec)}</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {isPartner ? (
            <span className="tag-kind-partner px-2.5 py-1">
              <Users size={12} />
              {t("recordKind.partner")}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-800 px-2.5 py-1 text-[11px] text-muted">
              <User size={12} />
              {t("recordKind.solo")}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-800 px-2.5 py-1 text-[11px] text-muted">
            {record.isTimerEntry ? <Timer size={12} /> : <NotebookPen size={12} />}
            {record.isTimerEntry ? t("recordDetail.sourceTimer") : t("recordDetail.sourceManual")}
          </span>
        </div>
      </div>

      {/* 高潮次數：僅顯示，修改或補記請按「編輯」 */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <span className="label-eyebrow">{t("recordDetail.orgasms")}</span>
          {record.orgasms == null && (
            <p className="mt-1 text-xs text-muted/80">{t("recordDetail.orgasmsUnset")}</p>
          )}
        </div>
        {record.orgasms != null && (
          <span className="font-mono text-2xl text-amber-glow">
            {record.orgasms}
            <span className="ml-1 font-sans text-xs text-muted">{t("orgasmStepper.unit")}</span>
          </span>
        )}
      </div>

      {/* 對象（親熱） */}
      {isPartner && record.partners.length > 0 && (
        <div className="mb-4">
          <span className="label-eyebrow">{t("recordDetail.partners")}</span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {record.partners.map((p) => (
              <span key={`p-${p}`} className="tag-partner px-2.5 py-1 text-xs">{p}</span>
            ))}
          </div>
        </div>
      )}

      {/* 行為（親熱） */}
      {isPartner && record.acts.length > 0 && (
        <div className="mb-4">
          <span className="label-eyebrow">{t("recordDetail.acts")}</span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {record.acts.map((a) => (
              <span key={`a-${a}`} className="tag-act px-2.5 py-1 text-xs">{a}</span>
            ))}
          </div>
        </div>
      )}

      {/* 形式 */}
      {hasForms && (
        <div className="mb-4">
          <span className="label-eyebrow">{t("recordDetail.forms")}</span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {record.forms.map((f) => (
              <span key={`f-${f}`} className="tag-form px-2.5 py-1 text-xs">{f}</span>
            ))}
          </div>
        </div>
      )}

      {/* 道具 */}
      {hasTools && (
        <div className="mb-4">
          <span className="label-eyebrow">{t("recordDetail.tools")}</span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {record.tools.map((tool) => (
              <span key={`t-${tool}`} className="tag-tool px-2.5 py-1 text-xs">{tool}</span>
            ))}
          </div>
        </div>
      )}

      {/* 備註 */}
      <div className="mb-1">
        <span className="label-eyebrow">{t("recordDetail.noteTitle")}</span>
        {record.note ? (
          <p className="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-ink-850/60 px-3.5 py-3 text-sm leading-relaxed text-cream">
            {record.note}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted/80">{t("recordDetail.noNote")}</p>
        )}
      </div>
    </Sheet>
  );
}
