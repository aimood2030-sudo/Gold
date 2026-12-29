import { FRESHNESS_LABELS, type MarketFreshness, type MarketPriceRow } from "@shared/marketPrices";
import { ArrowDownLeft, ArrowUpLeft } from "lucide-react";
import { useId, useMemo } from "react";

/** تحويل نقاط حقيقية إلى مسار SVG داخل إطار 140×42. */
function buildSparkPaths(points: number[]): { line: string; area: string } | null {
  if (points.length < 2) return null;
  const width = 136;
  const top = 2;
  const bottom = 40;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min;

  const coordinates = points.map((value, index) => {
    const x = 2 + (index / (points.length - 1)) * width;
    const ratio = span === 0 ? 0.5 : (value - min) / span;
    const y = bottom - ratio * (bottom - top);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });

  const line = `M${coordinates.join(" L")}`;
  return { line, area: `${line} L138 42 L2 42 Z` };
}

/**
 * الشارت الصغير يعتمد فقط على نقاط فعلية من الخادم.
 * قبل تجمّع سجل كافٍ نعرض خطًا محايدًا بدل رسم مضلّل.
 */
export function Sparkline({ points, up = true }: { points?: number[]; up?: boolean }) {
  const gradientId = useId();
  const paths = useMemo(() => buildSparkPaths(points ?? []), [points]);
  const stroke = up ? "#e2b75b" : "#df7777";
  const from = up ? "#a87424" : "#a94747";
  const to = up ? "#efc96a" : "#df7777";

  if (!paths) {
    return (
      <svg className="sparkline sparkline-empty" viewBox="0 0 140 42" role="img" aria-label="لا يوجد سجل سعري كافٍ بعد">
        <line x1="2" y1="24" x2="138" y2="24" stroke="rgba(226,183,91,.22)" strokeWidth="1.6" strokeDasharray="5 6" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg className={`sparkline ${up ? "sparkline-positive" : "sparkline-negative"}`} viewBox="0 0 140 42" role="img" aria-label="حركة السعر من آخر القراءات">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1">
          <stop offset="0%" stopColor={from} stopOpacity=".25" />
          <stop offset="100%" stopColor={to} stopOpacity=".8" />
        </linearGradient>
      </defs>
      <path d={paths.area} fill={`url(#${gradientId})`} opacity=".35" />
      <path d={paths.line} fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Movement({ row, compact = false }: { row: MarketPriceRow; compact?: boolean }) {
  if (!row.change) {
    return <span className={`movement movement-flat ${compact ? "movement-compact" : ""}`}>—</span>;
  }
  return (
    <span className={`movement ${row.up ? "movement-up" : "movement-down"} ${compact ? "movement-compact" : ""}`}>
      {row.up ? <ArrowUpLeft size={14} /> : <ArrowDownLeft size={14} />}
      {row.up ? "+" : "−"}
      {Math.abs(row.change).toFixed(2)}%
    </span>
  );
}

export function MarketFreshnessBadge({ freshness, now }: { freshness: MarketFreshness; now: number }) {
  const lastSuccess = freshness.lastSuccessAt ? new Date(freshness.lastSuccessAt).getTime() : null;
  const ageMinutes = lastSuccess ? Math.max(0, Math.floor((now - lastSuccess) / 60000)) : null;
  const variant = freshness.status === "live" ? "live" : freshness.status === "stale" ? "late" : "demo";
  const label = FRESHNESS_LABELS[freshness.status];
  return (
    <span className={`freshness freshness-${variant}`}>
      <span className="freshness-dot" />
      {label}
      {ageMinutes !== null ? ` · منذ ${ageMinutes} د` : null}
    </span>
  );
}

export function SectionHeading({
  kicker,
  title,
  hint,
  freshness,
  now,
}: {
  kicker: string;
  title: string;
  hint?: string;
  freshness: MarketFreshness;
  now: number;
}) {
  return (
    <div className="section-heading">
      <div>
        <span className="section-kicker">{kicker}</span>
        <h2>{title}</h2>
      </div>
      <div className="section-meta">
        {hint && <span className="section-hint">{hint}</span>}
        <MarketFreshnessBadge freshness={freshness} now={now} />
      </div>
    </div>
  );
}
