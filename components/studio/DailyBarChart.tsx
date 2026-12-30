import { formatCompactCount } from "@/features/videos/utils";

export interface DailyChartDatum {
  day: string;
  value: number;
}

interface DailyBarChartProps {
  title: string;
  total: number;
  data: DailyChartDatum[];
  accent?: "coral" | "gold";
  unitLabel: string;
}

/**
 * Zero-dependency server-rendered SVG bar chart for slow phones (0 KB client JS).
 * Includes accessible `<title>` tooltips and a collapsible data table.
 */
export default function DailyBarChart({
  title,
  total,
  data,
  accent = "coral",
  unitLabel,
}: DailyBarChartProps) {
  const maxVal = data.reduce((max, item) => Math.max(max, item.value), 0);
  const firstDay = data[0]?.day ?? "";
  const lastDay = data[data.length - 1]?.day ?? "";
  const barFill = accent === "gold" ? "fill-veyro-gold" : "fill-veyro-coral";

  const chartWidth = 600;
  const chartHeight = 140;
  const count = Math.max(1, data.length);
  const slotWidth = chartWidth / count;
  const barWidth = Math.max(2, slotWidth - 2);

  return (
    <section className="space-y-3 rounded-card border border-slate-800 bg-veyro-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <p className="text-xl font-bold tabular-nums text-white">
          {formatCompactCount(total)}
        </p>
      </div>

      {data.length === 0 ? (
        <p className="py-8 text-center text-xs text-veyro-muted">
          No data for this range yet.
        </p>
      ) : (
        <>
          <div className="w-full overflow-hidden rounded-control bg-veyro-bg p-3">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              role="img"
              aria-label={`${title}: ${total} total ${unitLabel} from ${firstDay} to ${lastDay}`}
              className="h-32 w-full"
              preserveAspectRatio="none"
            >
              {data.map((point, index) => {
                const heightPct =
                  maxVal > 0 ? Math.max(0, point.value / maxVal) : 0;
                const barHeight =
                  point.value > 0
                    ? Math.max(4, Math.round(heightPct * (chartHeight - 12)))
                    : 2;
                const x = index * slotWidth + 1;
                const y = chartHeight - barHeight;

                return (
                  <rect
                    key={point.day}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={2}
                    className={
                      point.value > 0 ? barFill : "fill-slate-800"
                    }
                  >
                    <title>{`${point.day}: ${point.value} ${unitLabel}`}</title>
                  </rect>
                );
              })}
            </svg>
            <div className="mt-2 flex items-center justify-between text-[11px] text-veyro-muted">
              <span>{firstDay}</span>
              <span>Peak: {formatCompactCount(maxVal)}</span>
              <span>{lastDay}</span>
            </div>
          </div>

          <details className="text-xs text-veyro-muted">
            <summary className="cursor-pointer py-1 font-medium text-veyro-secondary hover:text-white">
              Show daily table
            </summary>
            <div className="mt-2 max-h-52 overflow-y-auto rounded-control border border-slate-800 bg-veyro-bg">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-veyro-surface text-[11px] text-veyro-muted">
                  <tr>
                    <th className="px-3 py-2">Date (IST)</th>
                    <th className="px-3 py-2 text-right">{unitLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {[...data].reverse().map((point) => (
                    <tr key={point.day}>
                      <td className="px-3 py-1.5 text-veyro-secondary">
                        {point.day}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-white">
                        {point.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
