import { getSLAProgress, getSLAStatusFromProgress, formatDueDate } from "@/lib/sla";
import { cn } from "@/lib/utils";

interface SLAProgressBarProps {
  createdAt: string;
  dueAt: string | null | undefined;
  compact?: boolean;
  label?: string;
}

const STATUS_COLORS = {
  within: "bg-accent",
  at_risk: "bg-warning",
  breached: "bg-destructive",
};

export function SLAProgressBar({ createdAt, dueAt, compact = false, label }: SLAProgressBarProps) {
  if (!dueAt) return null;

  const progress = getSLAProgress(createdAt, dueAt);
  const status = getSLAStatusFromProgress(progress);
  const dueDateStr = formatDueDate(dueAt);

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 min-w-[100px]">
        <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className={cn("h-full rounded-full transition-all", STATUS_COLORS[status])}
            style={{ width: `${Math.min(100, progress)}%` }}
          />
        </div>
        <span className={cn(
          "text-2xs whitespace-nowrap font-medium",
          status === "breached" && "text-destructive",
          status === "at_risk" && "text-warning",
          status === "within" && "text-muted-foreground"
        )}>
          {dueDateStr}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {label && (
        <div className="flex justify-between items-center">
          <span className="text-2xs text-muted-foreground">{label}</span>
          <span className={cn(
            "text-2xs font-medium",
            status === "breached" && "text-destructive",
            status === "at_risk" && "text-warning",
            status === "within" && "text-muted-foreground"
          )}>
            {dueDateStr}
          </span>
        </div>
      )}
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", STATUS_COLORS[status])}
          style={{ width: `${Math.min(100, progress)}%` }}
        />
      </div>
    </div>
  );
}
