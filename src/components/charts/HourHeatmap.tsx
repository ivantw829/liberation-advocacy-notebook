import { t } from "@/lib/i18n";

interface HourHeatmapProps {
  buckets: number[]; // 長度 24
}

const HOUR_LABELS = [0, 6, 12, 18];

export default function HourHeatmap({ buckets }: HourHeatmapProps) {
  const max = Math.max(1, ...buckets);
  const total = buckets.reduce((sum, c) => sum + c, 0);
  const summary = total === 0 ? t("insights.noMaterials") : t("insights.hourSummary", total, buckets.indexOf(max));

  return (
    <div>
      <div className="flex gap-1" role="img" aria-label={summary}>
        {buckets.map((c, h) => {
          const intensity = c / max;
          const bg =
            c === 0
              ? "rgb(var(--accent) / 0.06)"
              : `rgb(var(--accent) / ${0.2 + intensity * 0.75})`;
          return (
            <div
              key={h}
              title={t("insights.hourTooltip", h, c)}
              className="group relative h-10 flex-1 rounded-sm transition-transform hover:scale-y-105"
              style={{ background: bg }}
            >
              <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 rounded bg-ink-900 px-1.5 py-0.5 font-mono text-[10px] text-amber-glow opacity-0 transition-opacity group-hover:opacity-100">
                {c}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[10px] text-muted">
        {HOUR_LABELS.map((h) => (
          <span key={h}>{String(h).padStart(2, "0")}:00</span>
        ))}
        <span>23:59</span>
      </div>
    </div>
  );
}
