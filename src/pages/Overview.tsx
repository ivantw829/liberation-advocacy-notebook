import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { ChevronRight, NotebookPen, Play, Sparkles, Square } from "lucide-react";
import { useRecordStore } from "@/store/useRecordStore";
import { useUIStore, type OverviewTab } from "@/store/useUIStore";
import {
  dailyStats,
  sinceLast,
  todayStats,
  streakDays,
} from "@/lib/stats";
import { formatDateCN, formatDuration, formatElapsed, greeting } from "@/lib/date";
import { t } from "@/lib/i18n";
import StatCard from "@/components/StatCard";
import SectionTitle from "@/components/SectionTitle";
import WeekBars from "@/components/charts/WeekBars";
import RecordItem from "@/components/RecordItem";
import SubTabs from "@/components/SubTabs";
import PageLoading from "@/components/PageLoading";
import BackupReminder from "@/components/BackupReminder";
import CorruptDataNotice from "@/components/CorruptDataNotice";
import { useElapsed, formatClock } from "@/hooks/useElapsed";

// 子頁面按需載入，縮小首屏 bundle（離線時由 Service Worker 預快取提供）
const Calendar = lazy(() => import("@/pages/Calendar"));
const Insights = lazy(() => import("@/pages/Insights"));

export default function Overview() {
  const subTab = useUIStore((s) => s.overviewTab);
  const setSubTab = useUIStore((s) => s.setOverviewTab);

  return (
    <div className="animate-fadeIn">
      <SubTabs
        value={subTab}
        onChange={(k) => setSubTab(k as OverviewTab)}
        tabs={[
          { key: "home", label: t('overview.title') },
          { key: "calendar", label: t('calendar.title') },
          { key: "insights", label: t('insights.title') },
        ]}
      />
      {subTab === "home" && <HomeContent />}
      <Suspense fallback={<PageLoading />}>
        {subTab === "calendar" && <Calendar />}
        {subTab === "insights" && <Insights />}
      </Suspense>
    </div>
  );
}

function HomeContent() {
  const records = useRecordStore((s) => s.records);
  const goManualRecord = useUIStore((s) => s.goManualRecord);
  const openTimerStart = useUIStore((s) => s.openTimerStart);
  const goHistory = useUIStore((s) => s.goHistory);
  const openDetail = useUIStore((s) => s.openDetail);

  const [now, setNow] = useState<number>(() => Date.now());
  // 每分鐘、回到前景、紀錄有變動時更新「現在」，跨過午夜後日期與今日統計才會跟著換
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [records]);
  const nowDate = useMemo(() => new Date(now), [now]);
  const today = useMemo(() => todayStats(records, nowDate), [records, nowDate]);
  const week = useMemo(() => dailyStats(records, 7, nowDate), [records, nowDate]);
  const last = useMemo(() => sinceLast(records, nowDate), [records, nowDate]);
  const streak = useMemo(() => streakDays(records, nowDate), [records, nowDate]);
  const g = greeting(nowDate);

  const recent = useMemo(
    () => [...records].sort((a, b) => b.timestamp - a.timestamp).slice(0, 5),
    [records],
  );

  const weekTotal = week.reduce((s, d) => s + d.count, 0);
  const weekMinutes = week.reduce((s, d) => s + d.totalMinutes, 0);

  return (
    <div className="space-y-7">
      {/* 問候 */}
      <header>
        <p className="label-eyebrow mb-2">{formatDateCN(nowDate)}</p>
        <h1 className="font-display font-medium leading-tight text-cream">
          <span className="block text-[2rem] sm:text-4xl">{t("overview.greetingLead", g.period)}</span>
          <span className="mt-1 block text-2xl italic text-amber-glow sm:text-3xl">{g.subtitle}</span>
        </h1>
        {streak > 1 && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber/25 bg-amber/[0.07] px-3 py-1 text-xs text-amber-glow">
            <Sparkles size={13} />
            {t('overview.streakDays', streak)}
          </p>
        )}
      </header>

      <CorruptDataNotice />
      <BackupReminder now={now} />

      {/* 主要操作：開始計時 / 補錄 */}
      <section className="grid grid-cols-2 gap-3">
        <TimerButton />
        <button
          onClick={goManualRecord}
          className="group flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-ink-850/70 p-4 text-left transition-colors hover:border-mist/30 active:scale-[0.99]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-ink-800 text-mist">
            <NotebookPen size={18} />
          </span>
          <span className="min-w-0">
            <span className="block font-medium leading-tight text-cream">{t("overview.manualEntry")}</span>
            <span className="mt-0.5 block truncate text-xs text-muted">{t("overview.manualEntryHint")}</span>
          </span>
        </button>
      </section>

      {/* 今日 */}
      <section>
        <SectionTitle eyebrow={t('overview.today')} title={t('overview.beforeNow')} />
        <div className="grid grid-cols-3 gap-2.5">
          <StatCard
            size="compact"
            label={t('overview.count')}
            value={today.count}
            unit={t('overview.countUnit')}
            accent
          />
          <StatCard
            size="compact"
            label={t('overview.totalDuration')}
            value={today.totalMinutes > 0 ? formatDuration(today.totalMinutes) : t("date.durationM", 0)}
          />
          <StatCard
            size="compact"
            label={t('overview.sinceLast')}
            value={last === null ? "—" : formatElapsed(last)}
          />
        </div>
      </section>

      {/* 本週節律 */}
      <section className="surface p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <div className="label-eyebrow mb-1">{t('overview.weeklyRhythm')}</div>
            <h2 className="font-display text-xl text-cream">{t('overview.sevenDays')}</h2>
          </div>
          <div className="text-right">
            <div className="stat-number text-2xl leading-none text-amber-glow">{weekTotal}</div>
            <div className="mt-1 text-[11px] text-muted">
              {t('overview.weeklyCount')}
              {weekMinutes > 0 && <> · {formatDuration(weekMinutes, { coarse: true })}</>}
            </div>
          </div>
        </div>
        <WeekBars data={week} now={nowDate} />
      </section>

      {/* 近期記錄 */}
      <section>
        <SectionTitle
          eyebrow={t('overview.recent')}
          title={t('overview.recentMoments')}
          extra={
            recent.length > 0 && (
              <button
                onClick={goHistory}
                className="-mr-2 flex items-center gap-0.5 rounded-full px-2 py-1 text-sm text-amber-dim transition-colors hover:text-amber-glow"
              >
                {t('overview.viewAll')}
                <ChevronRight size={15} />
              </button>
            )
          }
        />
        {recent.length === 0 ? (
          <div className="surface flex flex-col items-center gap-3 px-6 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-amber/30 bg-amber/10 text-amber-glow">
              <Sparkles size={20} />
            </div>
            <p className="text-sm text-muted">{t('overview.emptyTip')}</p>
            <button onClick={openTimerStart} className="btn-primary mt-1 py-2.5">
              <Play size={15} fill="currentColor" />
              {t("timerStart.start")}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {recent.map((r) => (
              <RecordItem key={r.id} record={r} onOpen={() => openDetail(r.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** 計時按鈕獨立成元件：計時中每秒只重繪這顆按鈕，不重繪整個總覽頁 */
function TimerButton() {
  const timer = useUIStore((s) => s.timer);
  const openTimerStart = useUIStore((s) => s.openTimerStart);
  const finishTimer = useUIStore((s) => s.finishTimer);
  const elapsed = useElapsed(timer.running ? timer.startTime : null);

  if (timer.running) {
    return (
      <button
        onClick={finishTimer}
        className="group flex min-w-0 items-center gap-3 rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-left transition-colors hover:bg-red-500/15"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-400 text-red-950">
          <Square size={16} fill="currentColor" />
        </span>
        <span className="min-w-0">
          <span className="stat-number block text-xl leading-tight text-red-50">{formatClock(elapsed)}</span>
          <span className="block truncate text-xs text-red-200/80">{t("floatingTimer.finishRecord")}</span>
        </span>
      </button>
    );
  }
  return (
    <button
      onClick={openTimerStart}
      className="group flex min-w-0 items-center gap-3 rounded-2xl border border-amber/40 bg-gradient-to-br from-amber/20 to-amber/[0.05] p-4 text-left transition-all hover:border-amber/60 hover:shadow-glow active:scale-[0.99]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber text-ink-950 shadow-glow transition-transform group-hover:scale-105">
        <Play size={18} fill="currentColor" className="ml-0.5" />
      </span>
      <span className="min-w-0">
        <span className="block font-medium leading-tight text-cream">{t("timerStart.start")}</span>
        <span className="mt-0.5 block truncate text-xs text-muted">{t("overview.timerHint")}</span>
      </span>
    </button>
  );
}
