import { useMemo } from "react";
import { money, type HistoryPoint } from "@/lib/market";

type Props = {
  points: HistoryPoint[];
  height?: number;
  positive: boolean;
  showLabels?: boolean;
};

function smoothPath(coordinates: Array<{ x: number; y: number }>): string {
  if (coordinates.length < 2) return "";
  let path = `M ${coordinates[0].x} ${coordinates[0].y}`;
  for (let index = 0; index < coordinates.length - 1; index += 1) {
    const current = coordinates[index];
    const next = coordinates[index + 1];
    const midX = (current.x + next.x) / 2;
    path += ` C ${midX} ${current.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
  }
  return path;
}

export default function PriceChart({ points, height = 120, positive, showLabels = true }: Props) {
  const geometry = useMemo(() => {
    if (points.length === 0) return null;
    const width = 360;
    const padX = 4;
    const padTop = 10;
    const padBottom = 10;
    const prices = points.map((point) => point.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const span = max - min || max * 0.001 || 1;
    const innerWidth = width - padX * 2;
    const innerHeight = height - padTop - padBottom;

    const coordinates = points.map((point, index) => ({
      x: padX + (index / Math.max(1, points.length - 1)) * innerWidth,
      y: padTop + (1 - (point.price - min) / span) * innerHeight,
    }));

    const line = smoothPath(coordinates);
    const area = `${line} L ${coordinates[coordinates.length - 1].x} ${height} L ${coordinates[0].x} ${height} Z`;
    const last = coordinates[coordinates.length - 1];
    return { line, area, last, min, max, width, height };
  }, [points, height]);

  if (!geometry) {
    return <div className="chart-empty">لا توجد قراءات كافية لرسم المنحنى</div>;
  }

  const stroke = positive ? "#7fd6a2" : "#e58a8a";
  const gradientId = positive ? "chart-fill-up" : "chart-fill-down";

  return (
    <div className="chart-wrap" dir="ltr">
      <svg
        className="price-chart"
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        preserveAspectRatio="none"
        style={{ height }}
        role="img"
        aria-label="منحنى السعر"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.32" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={geometry.area} fill={`url(#${gradientId})`} />
        <path d={geometry.line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <circle cx={geometry.last.x} cy={geometry.last.y} r="3.4" fill={stroke} stroke="#0b0b0d" strokeWidth="1.6" />
      </svg>
      {showLabels && (
        <div className="chart-scale">
          <span>{money(geometry.min)}</span>
          <span>{money(geometry.max)}</span>
        </div>
      )}
    </div>
  );
}
