import { ArrowDownLeft, ArrowUpLeft } from "lucide-react";

type Props = {
  change: number;
  up: boolean;
  compact?: boolean;
};

export default function ChangeBadge({ change, up, compact = false }: Props) {
  return (
    <span className={`change-badge ${up ? "change-up" : "change-down"} ${compact ? "change-compact" : ""}`}>
      {up ? <ArrowUpLeft size={13} /> : <ArrowDownLeft size={13} />}
      {Math.abs(change).toFixed(2)}%
    </span>
  );
}
