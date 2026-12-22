import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useRecordStore } from "@/store/useRecordStore";
import { useUIStore } from "@/store/useUIStore";
import { addDays, addMonths, isSameDay, weekdayShort, weekdayLabel, monthShort, formatDateCN, formatTime, formatDuration } from "@/lib/date";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import Sheet from "@/components/Sheet";
import RecordTags from "@/components/RecordTags";
import type { RecordEntry } from "@/types";

type CalendarView = "week" | "month" | "year";

interface DayInfo {
  ts: number; // 當天 0 點時間戳
  count: number;
  totalMinutes: number;
}

export default function Calendar() {
  const records = useRecordStore((s) => s.records);
  const openDetail = useUIStore((s) => s.openDetail);
  const [viewMode, setViewMode] = useState<CalendarView>("month");
  const [anchor, setAnchor] = useState(() => Date.now());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  /** 記錄按"當天 0 點時間戳"分組，用於快速統計 */
  const dayMap = useMemo(() => {
    const m = new Map<number, DayInfo>();
    for (const r of records) {
      const d = new Date(r.timestamp);
      d.setHours(0, 0, 0, 0);
      const key = d.getTime();
      const info = m.get(key) ?? { ts: key, count: 0, totalMinutes: 0 };
      info.count += 1;
      info.totalMinutes += r.duration;
      m.set(key, info);
    }
    return m;
  }, [records]);

  const anchorDate = useMemo(() => new Date(anchor), [anchor]);

  /** ============ 月視圖 ============ */
  const monthCells = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const first = new Date(year, month, 1);
    first.setHours(0, 0, 0, 0);
    const lastDay = new Date(year, month + 1, 0).getDate();
    // 週一開始的網格
    const leading = (first.getDay() + 6) % 7;
    const cells: { ts: number; inMonth: boolean; dayNum: number }[] = [];
    for (let i = 0; i < leading; i++) {
      const d = new Date(year, month, 1 - leading + i);
      d.setHours(0, 0, 0, 0);
      cells.push({ ts: d.getTime(), inMonth: false, dayNum: d.getDate() });
    }
    for (let i = 1; i <= lastDay; i++) {
      const d = new Date(year, month, i);
      d.setHours(0, 0, 0, 0);
      cells.push({ ts: d.getTime(), inMonth: true, dayNum: i });
    }
    while (cells.length % 7 !== 0) {
      const d = new Date(year, month, lastDay + (cells.length - leading - lastDay) + 1);
      d.setHours(0, 0, 0, 0);
      cells.push({ ts: d.getTime(), inMonth: false, dayNum: d.getDate() });
    }
    return cells;
  }, [anchorDate]);

  /** ============ 周視圖 ============ */
  const weekCells = useMemo(() => {
    const base = new Date(anchorDate);
    base.setHours(0, 0, 0, 0);
    const weekday = (base.getDay() + 6) % 7;
    base.setDate(base.getDate() - weekday);
    const cells: { ts: number; dayNum: number; monthNum: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      cells.push({ ts: d.getTime(), dayNum: d.getDate(), monthNum: d.getMonth() + 1 });
    }
    return cells;
  }, [anchorDate]);

  /** ============ 年視圖（熱力月圖） ============ */
  const yearMonths = useMemo(() => {
    const year = anchorDate.getFullYear();
    const months: { ts: number; monthNum: number; leading: number; days: { ts: number; dayNum: number }[] }[] = [];
    for (let m = 0; m < 12; m++) {
      const first = new Date(year, m, 1);
      first.setHours(0, 0, 0, 0);
      const lastDay = new Date(year, m + 1, 0).getDate();
      const days: { ts: number; dayNum: number }[] = [];
      for (let d = 1; d <= lastDay; d++) {
        const dt = new Date(year, m, d);
        dt.setHours(0, 0, 0, 0);
        days.push({ ts: dt.getTime(), dayNum: d });
      }
      months.push({
        ts: first.getTime(),
        monthNum: m + 1,
        // 週一開始的網格，1 號前要空幾格
        leading: (first.getDay() + 6) % 7,
        days,
      });
    }
    return months;
  }, [anchorDate]);

  /** 點擊日期，打開當天詳情 */
  const openDay = (ts: number) => setSelectedDay(ts);

  /** 向前/向後翻頁 */
  const shift = (dir: number) => {
    if (viewMode === "week") setAnchor(addDays(anchor, 7 * dir));
    else setAnchor(addMonths(anchor, viewMode === "month" ? dir : 12 * dir));
  };

  const gotoToday = () => setAnchor(Date.now());

  /** 根據次數返回強度等級 0-4，用於不同深度熱力色 */
  const intensity = (count: number) => {
    if (count <= 0) return 0;
    if (count === 1) return 1;
    if (count === 2) return 2;
    if (count === 3) return 3;
    return 4;
  };

  const INTENSITY_CLS = [
    "bg-transparent text-muted",
    // 與圖例（Legend）及年視圖使用同一組深淺，避免三處色階不一致
    "bg-amber/25 text-amber-glow",
    "bg-amber/45 text-cream",
    "bg-amber/65 text-ink-950",
    "bg-amber text-ink-950 shadow-glow",
  ];

  const selectedInfo = selectedDay !== null ? dayMap.get(selectedDay) : null;
  const selectedRecords = useMemo(() => {
    if (selectedDay === null) return [];
    const dayEnd = addDays(selectedDay, 1);
    return records
      .filter((r) => r.timestamp >= selectedDay && r.timestamp < dayEnd)
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [selectedDay, records]);

  const anchorToday = new Date();
  anchorToday.setHours(0, 0, 0, 0);
  const todayTs = anchorToday.getTime();

  /** 標題（右上角月份/年份/周範圍） */
  // 每次渲染重算（成本極低），確保切換語系時標題即時更新
  const headerTitle = (() => {
    if (viewMode === "year") return t("calendar.yearFormat", anchorDate.getFullYear());
    if (viewMode === "month") return t("calendar.monthFormat", anchorDate.getFullYear(), anchorDate.getMonth() + 1);
    const start = weekCells[0];
    const end = weekCells[6];
    const startD = new Date(start.ts);
    const endD = new Date(end.ts);
    if (startD.getMonth() === endD.getMonth()) {
      return t("calendar.weekRangeFormat", startD.getFullYear(), startD.getMonth() + 1, startD.getDate(), endD.getDate());
    }
    return t("calendar.monthRangeFormat", startD.getMonth() + 1, startD.getDate(), endD.getMonth() + 1, endD.getDate());
  })();

  return (
    <div className="animate-fadeIn space-y-6">
      <header>
        <h1 className="page-title">
          {t("calendar.headingLead")}<em className="not-italic text-amber-glow">{t("calendar.headingEmphasis")}</em>
        </h1>
        <p className="mt-2 text-sm text-muted">
          {t("calendar.summary", records.length, dayMap.size)}
        </p>
      </header>

      {/* 視圖切換 + 翻頁控件 */}
      <section className="surface space-y-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-0.5 rounded-full bg-ink-800 p-1" role="radiogroup" aria-label={t("calendar.title")}>
            {(["week", "month", "year"] as CalendarView[]).map((m) => {
              const active = viewMode === m;
              return (
                <button
                  key={m}
                  onClick={() => setViewMode(m)}
                  role="radio"
                  aria-checked={active}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm transition-all",
                    active
                      ? "bg-amber/15 text-amber-glow ring-1 ring-amber/35"
                      : "text-muted hover:text-mist",
                  )}
                >
                  {m === "week" ? t("calendar.week") : m === "month" ? t("calendar.month") : t("calendar.year")}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => gotoToday()}
              className="rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-amber/40 hover:text-amber-glow"
            >
              {t("calendar.today")}
            </button>
            <button
              onClick={() => shift(-1)}
              className="icon-btn"
              aria-label={t("calendar.prev")}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={() => shift(1)}
              className="icon-btn"
              aria-label={t("calendar.next")}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h2 className="font-display text-xl text-cream" aria-live="polite">{headerTitle}</h2>
          <Legend />
        </div>
      </section>

      {/* 月視圖 */}
      {viewMode === "month" && (
        <section className="surface p-4">
          <WeekHeader />
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {monthCells.map((c) => {
              const info = dayMap.get(c.ts);
              const isToday = c.ts === todayTs;
              const isSelected = c.ts === selectedDay;
              const lv = intensity(info?.count ?? 0);
              return (
                <button
                  key={c.ts}
                  onClick={() => openDay(c.ts)}
                  className={cn(
                    "relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition-all",
                    INTENSITY_CLS[lv],
                    !c.inMonth && "opacity-40",
                    isToday && !isSelected && "ring-2 ring-amber-glow/80 ring-offset-1 ring-offset-ink-900",
                    isSelected && "ring-2 ring-cream/80 scale-105 z-10",
                  )}
                  aria-label={info ? t("calendar.dayWithRecords", c.dayNum, info.count) : t("calendar.dayWithoutRecords", c.dayNum)}
                  aria-current={isToday ? "date" : undefined}
                >
                  <span className="text-base font-medium leading-none">{c.dayNum}</span>
                  {info && info.count > 0 && (
                    <span className="mt-0.5 text-[9px] leading-none opacity-80">{t("calendar.timesUnit", info.count)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 周視圖 */}
      {viewMode === "week" && (
        <section className="surface p-4">
          <WeekHeader />
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {weekCells.map((c) => {
              const info = dayMap.get(c.ts);
              const isToday = c.ts === todayTs;
              const isSelected = c.ts === selectedDay;
              const lv = intensity(info?.count ?? 0);
              return (
                <button
                  key={c.ts}
                  onClick={() => openDay(c.ts)}
                  className={cn(
                    "relative flex min-h-[96px] flex-col items-center justify-between rounded-xl p-2 transition-all",
                    INTENSITY_CLS[lv],
                    isToday && !isSelected && "ring-2 ring-amber-glow/80 ring-offset-1 ring-offset-ink-900",
                    isSelected && "ring-2 ring-cream/80 scale-105 z-10",
                  )}
                  aria-current={isToday ? "date" : undefined}
                >
                  <div className="w-full text-center">
                    <div className="text-[10px] text-muted">{monthShort(c.monthNum)}</div>
                    <div className="text-xl font-medium leading-tight">{c.dayNum}</div>
                    <div className="text-[10px] text-muted">{weekdayShort(new Date(c.ts))}</div>
                  </div>
                  {info && info.count > 0 && (
                    <div className="w-full space-y-1 text-center">
                      <div className="text-xs font-semibold leading-none">{t("calendar.timesUnit", info.count)}</div>
                      <div className="text-[10px] opacity-75 leading-none">
                        {info.totalMinutes >= 1 ? `${Math.round(info.totalMinutes)}${t("calendar.minuteUnit")}` : ""}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 年視圖 */}
      {viewMode === "year" && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {yearMonths.map((m) => (
            <div key={m.ts} className="surface p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="font-display text-sm text-cream">{monthShort(m.monthNum)}</div>
                <MonthSummary days={m.days} dayMap={dayMap} />
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {m.leading > 0 && <span style={{ gridColumn: `span ${m.leading}` }} aria-hidden />}
                {m.days.map((d) => {
                  const info = dayMap.get(d.ts);
                  const lv = intensity(info?.count ?? 0);
                  const isToday = d.ts === todayTs;
                  const isSelected = d.ts === selectedDay;
                  return (
                    <button
                      key={d.ts}
                      onClick={() => openDay(d.ts)}
                      aria-label={`${monthShort(m.monthNum)}${info ? t("calendar.dayWithRecords", d.dayNum, info.count) : t("calendar.dayWithoutRecords", d.dayNum)}`}
                      aria-current={isToday ? "date" : undefined}
                      className={cn(
                        "aspect-square rounded-[4px] text-[9px] transition-all",
                        lv === 0 && "bg-ink-800/50 text-transparent",
                        lv === 1 && "bg-amber/25 text-amber-glow/80",
                        lv === 2 && "bg-amber/45 text-amber-glow",
                        lv === 3 && "bg-amber/65 text-ink-950",
                        lv === 4 && "bg-amber text-ink-950 shadow-glow",
                        isToday && "ring-1 ring-amber-glow/90",
                        isSelected && "ring-2 ring-cream/80 scale-110 z-10",
                      )}
                    >
                      {info && info.count > 0 ? d.dayNum : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* 選中日期詳情抽屜 */}
      {selectedDay !== null && (
        <DayDetailDrawer
          dayTs={selectedDay}
          info={selectedInfo || { ts: selectedDay, count: 0, totalMinutes: 0 }}
          records={selectedRecords}
          onClose={() => setSelectedDay(null)}
          onRecordClick={(id) => {
            setSelectedDay(null);
            openDetail(id);
          }}
        />
      )}
    </div>
  );
}

/** ===== 子組件 ===== */

function WeekHeader() {
  const labels = [t("calendar.weekday1"), t("calendar.weekday2"), t("calendar.weekday3"), t("calendar.weekday4"), t("calendar.weekday5"), t("calendar.weekday6"), t("calendar.weekday7")];
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {labels.map((l, i) => (
        <div
          key={l}
          className={cn(
            "text-center text-[11px] font-medium",
            i >= 5 ? "text-mist" : "text-muted",
          )}
        >
          {l}
        </div>
      ))}
    </div>
  );
}

function Legend() {
  const items = [
    { label: t("calendar.heat0"), cls: "bg-ink-800 ring-1 ring-inset ring-line" },
    { label: t("calendar.heat1"), cls: "bg-amber/25" },
    { label: t("calendar.heat2"), cls: "bg-amber/45" },
    { label: t("calendar.heat3"), cls: "bg-amber/65" },
    { label: t("calendar.heat4plus"), cls: "bg-amber shadow-glow" },
  ];
  return (
    <div className="flex items-center gap-2 text-[11px] text-muted">
      <span>{t("calendar.heat")}</span>
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-1">
          <span className={cn("h-3 w-3 rounded-[3px]", it.cls)} />
          <span>{it.label}</span>
        </div>
      ))}
    </div>
  );
}

function MonthSummary({
  days,
  dayMap,
}: {
  days: { ts: number; dayNum: number }[];
  dayMap: Map<number, DayInfo>;
}) {
  let count = 0;
  let total = 0;
  for (const d of days) {
    const info = dayMap.get(d.ts);
    if (info) {
      count += info.count;
      total += info.totalMinutes;
    }
  }
  if (count === 0) return <div className="text-[10px] text-muted">{t("calendar.timesUnit", 0)}</div>;
  return (
    <div className="text-right text-[10px]">
      <div className="text-amber-glow">{t("calendar.timesUnit", count)}</div>
      <div className="text-muted">{Math.round(total)}{t("calendar.minuteUnit")}</div>
    </div>
  );
}

function DayDetailDrawer({
  dayTs,
  info,
  records,
  onClose,
  onRecordClick,
}: {
  dayTs: number;
  info: DayInfo;
  records: RecordEntry[];
  onClose: () => void;
  onRecordClick: (id: string) => void;
}) {
  const date = new Date(dayTs);
  return (
    <Sheet
      open
      onClose={onClose}
      title={formatDateCN(date)}
      description={`${weekdayLabel(date)}${isSameDay(dayTs, Date.now()) ? ` · ${t("calendar.today")}` : ""}`}
      zIndex={60}
    >
      <div className="mb-4 grid grid-cols-3 gap-2">
        <Stat label={t("calendar.count")} value={info.count} unit={t("calendar.countUnit")} />
        <Stat label={t("calendar.totalDuration")} value={info.totalMinutes >= 1 ? `${Math.round(info.totalMinutes)}` : "0"} unit={t("calendar.minuteUnit")} />
        <Stat label={t("calendar.average")} value={info.count ? `${Math.round(info.totalMinutes / info.count)}` : "0"} unit={t("calendar.minuteUnit")} />
      </div>

      {records.length === 0 ? (
        <div className="py-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-line text-muted">
            <CalendarDays size={22} />
          </div>
          <p className="text-sm text-muted">{t("calendar.noRecordDay")}</p>
        </div>
      ) : (
        <div className="space-y-2 pb-2">
          {records.map((r) => (
            <button
              key={r.id}
              onClick={() => onRecordClick(r.id)}
              className="group flex w-full items-center gap-3 rounded-2xl border border-line/60 bg-ink-800/60 p-3 text-left transition-all hover:border-amber/40 hover:bg-ink-800"
            >
              <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded-xl bg-amber/10 font-mono text-sm text-amber-glow ring-1 ring-amber/20">
                {formatTime(r.timestamp)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm text-cream">{formatDuration(r.duration)}</div>
                <RecordTags {...r} className="mt-1" />
                {r.note && <p className="mt-1 truncate text-xs text-muted">{r.note}</p>}
              </div>
              <ChevronRight size={16} className="shrink-0 text-muted transition-colors group-hover:text-amber-glow" />
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

function Stat({ label, value, unit }: { label: string; value: string | number; unit?: string }) {
  return (
    <div className="rounded-2xl border border-line/60 bg-ink-800/60 p-3">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="stat-number text-xl text-cream">{value}</span>
        {unit && <span className="text-xs text-muted">{unit}</span>}
      </div>
    </div>
  );
}
