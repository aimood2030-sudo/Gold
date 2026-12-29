import { usePriceHistory, type HistoryRange, type HistorySeriesKey } from "@/hooks/usePriceHistory";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const RANGES: { id: HistoryRange; label: string }[] = [
  { id: "1d", label: "يوم" },
  { id: "7d", label: "7 أيام" },
  { id: "30d", label: "30 يوم" },
];

const SERIES: { id: HistorySeriesKey; label: string; unit: string }[] = [
  { id: "k21", label: "عيار 21", unit: "ج.م/جرام" },
  { id: "k24", label: "عيار 24", unit: "ج.م/جرام" },
  { id: "k18", label: "عيار 18", unit: "ج.م/جرام" },
  { id: "coin", label: "الجنيه الذهب", unit: "ج.م" },
  { id: "usd", label: "دولار البنوك", unit: "ج.م" },
];

const numberFormatter = new Intl.NumberFormat("en-EG", { maximumFractionDigits: 2 });

function formatTick(t: number, range: HistoryRange): string {
  const date = new Date(t);
  if (range === "1d") return new Intl.DateTimeFormat("ar-EG", { hour: "2-digit", minute: "2-digit" }).format(date);
  if (range === "7d") return new Intl.DateTimeFormat("ar-EG", { day: "numeric", hour: "2-digit" }).format(date);
  return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "short" }).format(date);
}

export function PriceHistoryPanel({ refreshToken }: { refreshToken?: number }) {
  const [range, setRange] = useState<HistoryRange>("1d");
  const [seriesKey, setSeriesKey] = useState<HistorySeriesKey>("k21");
  const { series, loading, error } = usePriceHistory(range, refreshToken);

  const active = SERIES.find(item => item.id === seriesKey) ?? SERIES[0];

  const data = useMemo(
    () =>
      series.points
        .map(point => ({ t: point.t, value: point[seriesKey] }))
        .filter((point): point is { t: number; value: number } => typeof point.value === "number"),
    [series.points, seriesKey]
  );

  const stats = useMemo(() => {
    if (data.length === 0) return null;
    const values = data.map(point => point.value);
    const first = values[0];
    const last = values[values.length - 1];
    return {
      min: Math.min(...values),
      max: Math.max(...values),
      first,
      last,
      changePercent: first === 0 ? 0 : ((last - first) / first) * 100,
    };
  }, [data]);

  const enoughData = data.length >= 2;

  return (
    <section id="history" className="container history-section" aria-label="سجل حركة السعر">
      <div className="section-heading">
        <div>
          <span className="section-kicker">09 / السجل</span>
          <h2>حركة السعر</h2>
        </div>
        <div className="section-meta">
          <span className="section-hint">
            {series.sampleCount > 0
              ? `${series.sampleCount} قراءة محفوظة${series.sampleIntervalSeconds > 0 ? ` · كل ~${Math.round(series.sampleIntervalSeconds / 60) || 1} دقيقة` : ""}`
              : "السجل بيتجمّع الآن"}
          </span>
          <div className="range-tabs" role="group" aria-label="المدة الزمنية">
            {RANGES.map(item => (
              <button
                key={item.id}
                type="button"
                className={range === item.id ? "active" : ""}
                onClick={() => setRange(item.id)}
                aria-pressed={range === item.id}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="history-panel">
        <div className="series-tabs" role="group" aria-label="اختيار المؤشر">
          {SERIES.map(item => (
            <button
              key={item.id}
              type="button"
              className={seriesKey === item.id ? "active" : ""}
              onClick={() => setSeriesKey(item.id)}
              aria-pressed={seriesKey === item.id}
            >
              {item.label}
            </button>
          ))}
        </div>

        {enoughData && stats ? (
          <>
            <div className="chart-stats">
              <div>
                <span>أعلى</span>
                <strong>{numberFormatter.format(stats.max)}</strong>
              </div>
              <div>
                <span>أدنى</span>
                <strong>{numberFormatter.format(stats.min)}</strong>
              </div>
              <div>
                <span>آخر سعر</span>
                <strong>{numberFormatter.format(stats.last)}</strong>
              </div>
              <div>
                <span>التغير خلال الفترة</span>
                <strong className={stats.changePercent >= 0 ? "is-up" : "is-down"}>
                  {stats.changePercent >= 0 ? "+" : "−"}
                  {Math.abs(stats.changePercent).toFixed(2)}%
                </strong>
              </div>
            </div>

            <div className="chart-wrap" dir="ltr">
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="historyArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e2b75b" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#e2b75b" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} />
                  <XAxis
                    dataKey="t"
                    type="number"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={(value: number) => formatTick(value, range)}
                    tick={{ fill: "#7d766b", fontSize: 10 }}
                    axisLine={{ stroke: "rgba(255,255,255,.1)" }}
                    tickLine={false}
                    minTickGap={28}
                  />
                  <YAxis
                    domain={[(min: number) => Math.floor(min * 0.995), (max: number) => Math.ceil(max * 1.005)]}
                    tick={{ fill: "#7d766b", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                    tickFormatter={(value: number) => numberFormatter.format(value)}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#141416",
                      border: "1px solid rgba(217,164,65,.28)",
                      borderRadius: 6,
                      fontSize: 12,
                      direction: "rtl",
                    }}
                    labelStyle={{ color: "#9c968b", fontSize: 11 }}
                    labelFormatter={value => new Date(Number(value)).toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" })}
                    formatter={value => [`${numberFormatter.format(Number(value))} ${active.unit}`, active.label]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#e2b75b"
                    strokeWidth={2}
                    fill="url(#historyArea)"
                    dot={false}
                    activeDot={{ r: 4, fill: "#f0ca70", stroke: "#0b0b0d" }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <div className="chart-empty">
            <strong>{loading ? "جارِ تحميل السجل..." : "السجل لسه بيتجمّع"}</strong>
            <p>
              {error
                ? "تعذر تحميل السجل الآن — جرّب تحديث الصفحة بعد قليل."
                : `الشارت يظهر بعد قراءتين على الأقل. الخادم يحفظ قراءة كل عدة دقائق أثناء وجود زوار${series.sampleCount > 0 ? ` (محفوظ حاليًا: ${series.sampleCount})` : ""}.`}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
