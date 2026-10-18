import { cn } from "@/lib/cn";

export function ProgressBar({
  value,
  max,
  className,
  barClassName,
  label,
}: {
  value: number;
  max: number;
  className?: string;
  barClassName?: string;
  label: string;
}) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn("h-4 w-full overflow-hidden rounded-full bg-surface-sunken", className)}
    >
      <div
        className={cn("h-full rounded-full bg-success transition-[width] duration-500 ease-out", barClassName)}
        style={{ width: `${percent}%` }}
      >
        <div className="mx-2 mt-1 h-1 rounded-full bg-white/30" />
      </div>
    </div>
  );
}

/** Circular progress for the daily goal. */
export function ProgressRing({
  value,
  max,
  size = 56,
  children,
  label,
}: {
  value: number;
  max: number;
  size?: number;
  children?: React.ReactNode;
  label: string;
}) {
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div
      className="relative inline-grid place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--surface-sunken)"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={fraction >= 1 ? "var(--success)" : "var(--brand)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
