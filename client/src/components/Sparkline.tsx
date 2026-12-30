type Props = {
  positive: boolean;
  width?: number;
  height?: number;
};

export default function Sparkline({ positive, width = 72, height = 26 }: Props) {
  const stroke = positive ? "#7fd6a2" : "#e58a8a";
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 72 26"
      className="sparkline"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={positive ? "spark-up" : "spark-down"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M2 21 C12 19 14 14 22 16 S32 21 40 12 S52 15 58 8 S66 10 70 4 L70 26 L2 26 Z"
        fill={`url(#${positive ? "spark-up" : "spark-down"})`}
      />
      <path
        d="M2 21 C12 19 14 14 22 16 S32 21 40 12 S52 15 58 8 S66 10 70 4"
        fill="none"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
