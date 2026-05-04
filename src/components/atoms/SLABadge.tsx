import { cn } from "@/lib/utils";

export type SLAStatus = "met" | "at-risk" | "breached";

const STYLE: Record<SLAStatus, { fg: string; bg: string; weight: string; size: string }> = {
  met:        { fg: "var(--ok)",     bg: "var(--ok-bg)",     weight: "font-semibold",  size: "text-[11px]" },
  "at-risk":  { fg: "var(--warn)",   bg: "var(--warn-bg)",   weight: "font-semibold",  size: "text-[11px]" },
  breached:   { fg: "var(--danger)", bg: "var(--danger-bg)", weight: "font-bold",      size: "text-[11.5px]" },
};

export function SLABadge({ status, label, className }: { status: SLAStatus; label: string; className?: string }) {
  const s = STYLE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-[3px] whitespace-nowrap",
        s.weight, s.size, className,
      )}
      style={{ color: s.fg, backgroundColor: s.bg }}
    >
      {label}
    </span>
  );
}