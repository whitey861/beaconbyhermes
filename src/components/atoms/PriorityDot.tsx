import { cn } from "@/lib/utils";

export type Priority = "critical" | "high" | "medium" | "low";

const PRI_VAR: Record<Priority, string> = {
  critical: "var(--pri-critical)",
  high:     "var(--pri-high)",
  medium:   "var(--pri-medium)",
  low:      "var(--pri-low)",
};

export function PriorityDot({ priority, className }: { priority: Priority | string; className?: string }) {
  const key = (String(priority).toLowerCase() as Priority);
  const colour = PRI_VAR[key] ?? PRI_VAR.medium;
  return (
    <span
      aria-label={`Priority ${key}`}
      className={cn("inline-block h-1.5 w-1.5 rounded-full flex-shrink-0", className)}
      style={{ backgroundColor: colour }}
    />
  );
}