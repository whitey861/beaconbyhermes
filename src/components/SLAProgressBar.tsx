import { getSLAProgress, getSLAStatusFromProgress, formatDueDate } from "@/lib/sla";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertTriangle } from "lucide-react";

interface SLAProgressBarProps {
  createdAt: string;
  dueAt: string | null | undefined;
  compact?: boolean;
  label?: string;
  metAt?: string | null; // if this SLA target was already met
}

export function SLAProgressBar({ createdAt, dueAt, compact = false, label, metAt }: SLAProgressBarProps) {
  if (!dueAt) return null;

  const progress = getSLAProgress(createdAt, dueAt);
  const status = getSLAStatusFromProgress(progress);
  const dueDateStr = formatDueDate(dueAt);
  const isMet = !!metAt && new Date(metAt) <= new Date(dueAt);
  const isBreached = status === "breached";

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 min-w-[100px]">
        <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all",
              isBreached ? "bg-[#DC2626]" : status === "at_risk" ? "bg-[#D97706]" : "bg-[#16A34A]"
            )}
            style={{ width: `${Math.min(100, progress)}%` }}
          />
        </div>
        <span className={cn(
          "text-2xs whitespace-nowrap font-medium",
          isBreached && "text-[#DC2626]",
          status === "at_risk" && "text-[#D97706]",
          status === "within" && "text-muted-foreground"
        )}>
          {dueDateStr}
        </span>
      </div>
    );
  }

  // Met state
  if (isMet) {
    return (
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="flex items-center gap-1 text-[13px] font-semibold text-[#16A34A]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Met
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className={cn(
          "text-[13px] font-semibold",
          isBreached && "text-[#DC2626]",
          status === "at_risk" && "text-[#D97706]",
          status === "within" && "text-[#16A34A]"
        )}>
          {isBreached
            ? `Overdue ${dueDateStr.replace("Overdue by ", "")}`
            : `Due in ${dueDateStr.replace(" remaining", "")}`}
        </span>
      </div>
      <div className="h-1.5 rounded-[3px] bg-muted overflow-hidden">
        <div
          className={cn(
            "h-full rounded-[3px] transition-all",
            isBreached ? "bg-[#DC2626]" : status === "at_risk" ? "bg-[#D97706]" : "bg-[#16A34A]"
          )}
          style={{ width: isBreached ? "100%" : `${Math.min(100, progress)}%` }}
        />
      </div>
    </div>
  );
}
