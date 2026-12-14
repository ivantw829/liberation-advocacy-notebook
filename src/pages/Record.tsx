import { useEffect, useMemo, useRef, useState } from "react";
import RecordForm from "@/components/RecordForm";
import { useRecordStore } from "@/store/useRecordStore";
import { useUIStore, type RecordTab } from "@/store/useUIStore";
import type { RecordEntry } from "@/types";
import SubTabs from "@/components/SubTabs";
import History from "@/pages/History";
import Metric from "@/components/Metric";
import RecordTags from "@/components/RecordTags";
import { Play, ChevronDown, NotebookPen, ShieldCheck, Square, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { formatDuration } from "@/lib/date";
import { streakDays } from "@/lib/stats";
import { useElapsed, formatClock } from "@/hooks/useElapsed";

export default function Record() {
  const subTab = useUIStore((s) => s.recordTab);
  const setSubTab = useUIStore((s) => s.setRecordTab);
  const records = useRecordStore((s) => s.records);
  const editingId = useUIStore((s) => s.editingId);
  const finishEditing = useUIStore((s) => s.finishEditing);
  const setView = useUIStore((s) => s.setView);
  const manualIntent = useUIStore((s) => s.manualIntent);
  const consumeManualIntent = useUIStore((s) => s.consumeManualIntent);
  const [showCatchup, setShowCatchup] = useState(false);
  const manualRef = useRef<HTMLElement>(null);

  const editing: RecordEntry | null = useMemo(
    () => (editingId ? records.find((r) => r.id === editingId) ?? null : null),
    [editingId, records],
  );

  // 從總覽點「補錄一筆」進來：直接展開表單並捲動到表單位置
  useEffect(() => {
    if (!manualIntent) return;
    consumeManualIntent();
    setShowCatchup(true);
    requestAnimationFrame(() => manualRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [manualIntent, consumeManualIntent]);

  // 進入編輯時回到頂部，讓使用者看到表單開頭
  useEffect(() => {
    if (editingId) window.scrollTo({ top: 0 });
  }, [editingId]);

  // 小統計：用計時按鈕累計
  const timerOnlyMinutes = useMemo(
    () => records.filter((r) => r.isTimerEntry).reduce((acc, r) => acc + (r.duration || 0), 0),
    [records],
  );
  const streak = useMemo(() => streakDays(records), [records]);

  return (
    <div className="animate-fadeIn">
      <SubTabs
        value={subTab}
        onChange={(k) => setSubTab(k as RecordTab)}
        tabs={[
          { key: "new", label: t('record.title') },
          { key: "history", label: t('record.history') },
        ]}
      />
      {subTab === "new" ? (
        <div className="space-y-5">
          <header>
            <h1 className="page-title">
              {editing ? t('record.edit') : t('record.write')}
              <em className="not-italic text-amber-glow">{t('record.thisOne')}</em>
            </h1>
            {!editing && (
              <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
                <ShieldCheck size={14} className="mt-px shrink-0 text-mist/80" />
                <span>{t('record.privacyTip')}</span>
              </p>
            )}
          </header>

          {/* ⭐ 計時卡片（主入口） */}
          {!editing && <TimerCard />}

          {/* 小統計條 */}
          {!editing && (
            <div className="grid grid-cols-3 gap-2.5">
              <StatPill label={t('record.totalTime')} value={timerOnlyMinutes > 0 ? formatDuration(timerOnlyMinutes, { coarse: true }) : "—"} accent />
              <StatPill label={t('record.totalRecords')} value={String(records.length)} />
              <StatPill label={t('record.streakDays')} value={streak > 0 ? t('record.streakValue', streak) : "—"} />
            </div>
          )}

          {/* ⬇️ 摺疊：補錄 */}
          {!editing ? (
            <section ref={manualRef} className="scroll-mt-24">
              <button
                onClick={() => setShowCatchup((v) => !v)}
                aria-expanded={showCatchup}
                className={cn(
                  "group flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-colors",
                  showCatchup ? "border-mist/30 bg-ink-850/80" : "border-line bg-ink-900/40 hover:border-mist/30",
                )}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-ink-850 text-mist">
                    <NotebookPen size={17} />
                  </span>
                  <div>
                    <div className="text-sm font-medium text-cream">{t('overview.manualEntry')}</div>
                    <div className="text-xs text-muted">{t('record.manualDesc')}</div>
                  </div>
                </div>
                <ChevronDown
                  size={18}
                  className={cn("text-muted transition-transform duration-300", showCatchup && "rotate-180")}
                />
              </button>

              {showCatchup && (
                <div className="mt-3">
                  <p className="mb-2 px-1 text-[11px] text-muted">{t('record.nonTimerNotice')}</p>
                  <RecordForm
                    editing={null}
                    onDone={() => {
                      setShowCatchup(false);
                      setView("overview");
                    }}
                    onCancel={() => setShowCatchup(false)}
                  />
                </div>
              )}
            </section>
          ) : (
            <RecordForm
              editing={editing}
              onDone={finishEditing}
              onCancel={finishEditing}
            />
          )}
        </div>
      ) : (
        <History />
      )}
    </div>
  );
}

/** 計時卡片：未計時顯示開始按鈕；計時中顯示即時時間與結束按鈕 */
function TimerCard() {
  const timer = useUIStore((s) => s.timer);
  const openTimerStart = useUIStore((s) => s.openTimerStart);
  const finishTimer = useUIStore((s) => s.finishTimer);
  const elapsed = useElapsed(timer.running ? timer.startTime : null);

  if (timer.running) {
    return (
      <section className="surface relative overflow-hidden border-red-400/30 p-6">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-red-500/10 blur-3xl" />
        <div className="relative flex items-center gap-2 text-xs font-medium text-red-200">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-300 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-400" />
          </span>
          {t("record.timing")}
        </div>
        <div className="stat-number relative mt-3 text-6xl font-medium tabular-nums text-cream" role="timer">
          {formatClock(elapsed)}
        </div>
        <RecordTags {...timer} className="relative mt-3 gap-1.5" />
        <button
          onClick={finishTimer}
          className="btn relative mt-6 w-full bg-red-400 py-3.5 text-base text-red-950 hover:bg-red-300"
        >
          <Square size={16} fill="currentColor" />
          {t("floatingTimer.finishRecord")}
        </button>
      </section>
    );
  }

  return (
    <section className="surface relative overflow-hidden p-0">
      <div className="relative bg-gradient-to-br from-amber/20 via-amber/[0.08] to-transparent p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber/10 blur-3xl" />
        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center rounded-full bg-amber/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-glow ring-1 ring-amber/30">
              {t('record.recommended')}
            </span>
            <h2 className="mt-3 font-display text-2xl text-cream">{t('record.startRealTimer')}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('record.timerDesc')}</p>
          </div>

          <button
            onClick={openTimerStart}
            className="group relative flex h-24 w-24 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full bg-amber text-ink-950 shadow-glow transition-all duration-200 hover:scale-105 hover:bg-amber-glow active:scale-95"
            aria-label={t('timerStart.start')}
          >
            <span className="absolute inset-0 rounded-full bg-amber/40 opacity-70 blur-xl transition-opacity group-hover:opacity-100" />
            <Play size={28} strokeWidth={2.5} fill="currentColor" className="relative ml-1" />
            <span className="relative text-xs font-semibold tracking-wide">{t('record.start')}</span>
          </button>
        </div>

        <p className="relative mt-5 flex items-start gap-2 border-t border-amber/15 pt-4 text-xs leading-relaxed text-muted">
          <Lightbulb size={14} className="mt-px shrink-0 text-amber-glow/80" />
          <span>{t('record.timerAdvice')}</span>
        </p>
      </div>
    </section>
  );
}

function StatPill({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl border px-3 py-3",
        accent ? "border-amber/30 bg-amber/[0.08] text-amber-glow" : "border-line bg-ink-900/60 text-cream",
      )}
    >
      <div className="truncate text-[11px] text-muted">{label}</div>
      <Metric value={value} numClass="text-lg" unitClass="text-[11px]" className="mt-1.5" />
    </div>
  );
}
