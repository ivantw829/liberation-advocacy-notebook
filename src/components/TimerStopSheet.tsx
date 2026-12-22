import { useEffect, useRef, useState } from "react";
import { CheckCircle, Trash2 } from "lucide-react";
import { useRecordStore } from "@/store/useRecordStore";
import { useUIStore } from "@/store/useUIStore";
import { toast } from "@/store/useToastStore";
import { formatDuration } from "@/lib/date";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import Sheet from "@/components/Sheet";
import Metric from "@/components/Metric";
import RecordTags from "@/components/RecordTags";
import OrgasmStepper from "@/components/OrgasmStepper";

export default function TimerStopSheet() {
  const open = useUIStore((s) => s.showTimerStop);
  const closeTimerStop = useUIStore((s) => s.closeTimerStop);
  const timerDuration = useUIStore((s) => s.timerDuration);
  const timer = useUIStore((s) => s.timer);

  const addRecord = useRecordStore((s) => s.addRecord);

  const [note, setNote] = useState("");
  const [orgasms, setOrgasms] = useState(0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const savingRef = useRef(false);
  const discardTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (open) {
      setNote("");
      setOrgasms(0);
      setConfirmDiscard(false);
      savingRef.current = false;
    }
    return () => clearTimeout(discardTimer.current);
  }, [open]);

  const handleSave = () => {
    if (savingRef.current) return;
    savingRef.current = true;
    addRecord({
      // 記開始的時間：跨過午夜時才會落在正確的那一天
      timestamp: timer.startTime ?? Date.now(),
      kind: timer.kind,
      duration: timerDuration,
      forms: timer.forms,
      tools: timer.tools,
      partners: timer.partners,
      acts: timer.acts,
      note: note.trim() || undefined,
      orgasms,
      isTimerEntry: true, // 計時按鈕來的 —— 真實時長
    });
    toast(t("timerStop.saved"), "success");
    closeTimerStop();
  };

  /** 丟棄會遺失這次的計時：第一次點按只進入確認狀態，3 秒內再按一次才真的丟棄 */
  const handleDiscard = () => {
    if (!confirmDiscard) {
      setConfirmDiscard(true);
      clearTimeout(discardTimer.current);
      discardTimer.current = setTimeout(() => setConfirmDiscard(false), 3000);
      return;
    }
    toast(t("timerStop.discarded"), "warn");
    closeTimerStop();
  };

  return (
    <Sheet
      open={open}
      // 背景點按與 Esc 不關閉：避免誤觸就丟掉這次的真實計時
      dismissible={false}
      hideClose
      onClose={() => undefined}
      icon={<CheckCircle size={22} />}
      title={t("timerStop.title")}
      description={t("timerStop.desc")}
      footer={
        <div className="flex items-center gap-3">
          <button
            onClick={handleDiscard}
            className={cn(
              "btn shrink-0 border px-4 py-3",
              confirmDiscard
                ? "border-red-400/60 bg-red-500/20 text-red-200"
                : "border-line text-muted hover:bg-ink-800 hover:text-mist",
            )}
          >
            <Trash2 size={15} />
            {confirmDiscard ? t("timerStop.confirmDiscard") : t("timerStop.discard")}
          </button>
          <button onClick={handleSave} className="btn-primary flex-1 text-base">
            {t("timerStop.save")}
          </button>
        </div>
      }
    >
      {/* 時長顯示 */}
      <div className="mb-4 rounded-2xl border border-amber/25 bg-amber/[0.07] px-4 py-5 text-center">
        <Metric value={formatDuration(timerDuration)} numClass="text-4xl" unitClass="text-sm" className="justify-center text-amber-glow" />
        <RecordTags {...timer} className="mt-3 justify-center gap-1.5" />
      </div>

      {/* 高潮次數 */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="label-eyebrow">{t("timerStop.orgasms")}</span>
        <OrgasmStepper value={orgasms} onChange={setOrgasms} />
      </div>

      {/* 備註 */}
      <label htmlFor="timer-stop-note" className="label-eyebrow mb-2 block">
        {t("timerStop.feelings")}
      </label>
      <textarea
        id="timer-stop-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={3}
        placeholder={t("timerStop.feelingsPlaceholder")}
        className="field-input resize-none"
      />
    </Sheet>
  );
}
