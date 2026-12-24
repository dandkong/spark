import { AlertTriangleIcon, CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type StepStatus = "done" | "current" | "warning" | "pending";

export type StepItem = {
  title: string;
  description?: string | null;
  status?: StepStatus | null;
};

export type StepsProps = {
  steps: StepItem[];
};

export function Steps({ steps }: StepsProps) {
  return (
    <div className="flex w-full flex-col">
      {steps.map((step, index) => {
        const status: StepStatus = step.status ?? "pending";
        const isLast = index === steps.length - 1;

        return (
          <div key={index} className="relative flex gap-3 pb-4 last:pb-0">
            {!isLast && (
              <div className="absolute top-6 bottom-0 left-3 w-px -translate-x-1/2 bg-border" />
            )}
            <div
              className={cn(
                "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                status === "done" &&
                  "border-teal-500/50 bg-teal-500/15 text-teal-600 dark:text-teal-400",
                status === "current" &&
                  "border-primary bg-primary text-primary-foreground",
                status === "warning" &&
                  "border-amber-500/50 bg-amber-500/15 text-amber-600 dark:text-amber-400",
                status === "pending" &&
                  "border-border bg-card text-muted-foreground",
              )}
            >
              {status === "done" ? (
                <CheckIcon className="size-3.5" />
              ) : status === "warning" ? (
                <AlertTriangleIcon className="size-3.5" />
              ) : (
                <span>{index + 1}</span>
              )}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="text-sm font-medium leading-snug text-foreground">
                {step.title}
              </div>
              {step.description && (
                <div className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {step.description}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
