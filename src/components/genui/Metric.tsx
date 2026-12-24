import { MinusIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type MetricTrend = "up" | "down" | "neutral";

export type MetricProps = {
  label: string;
  value: string;
  detail?: string | null;
  trend?: MetricTrend | null;
};

export function Metric({ label, value, detail, trend }: MetricProps) {
  return (
    <div className="w-full rounded-lg border border-border bg-card p-3.5 shadow-2xs">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className="text-xl font-semibold tracking-tight text-foreground">
          {value}
        </span>
        {trend && (
          <span
            className={cn(
              "inline-flex items-center",
              trend === "up" && "text-emerald-600 dark:text-emerald-400",
              trend === "down" && "text-rose-600 dark:text-rose-400",
              trend === "neutral" && "text-muted-foreground",
            )}
          >
            {trend === "up" ? (
              <TrendingUpIcon className="size-4" />
            ) : trend === "down" ? (
              <TrendingDownIcon className="size-4" />
            ) : (
              <MinusIcon className="size-4" />
            )}
          </span>
        )}
      </div>
      {detail && (
        <div className="mt-1 text-xs text-muted-foreground">{detail}</div>
      )}
    </div>
  );
}
