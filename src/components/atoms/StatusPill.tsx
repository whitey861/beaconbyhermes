import { cn } from "@/lib/utils";

export type StatusTone = "new" | "assigned" | "progress" | "pending" | "resolved" | "closed";

const TONE_VAR: Record<StatusTone, { fg: string; bg: string }> = {
  new:       { fg: "var(--status-new)",       bg: "var(--status-new-bg)" },
  assigned:  { fg: "var(--status-assigned)",  bg: "var(--status-assigned-bg)" },
  progress:  { fg: "var(--status-progress)",  bg: "var(--status-progress-bg)" },
  pending:   { fg: "var(--status-pending)",   bg: "var(--status-pending-bg)" },
  resolved:  { fg: "var(--status-resolved)",  bg: "var(--status-resolved-bg)" },
  closed:    { fg: "var(--status-closed)",    bg: "var(--status-closed-bg)" },
};

/** Map an arbitrary workflow status name to a visual tone. */
export function toneFromStatusName(name?: string | null): StatusTone {
  const n = (name ?? "").toLowerCase();
  if (/(close)/.test(n)) return "closed";
  if (/(resolv|complet|done)/.test(n)) return "resolved";
  if (/(progress|work)/.test(n)) return "progress";
  if (/(hold|pend|wait)/.test(n)) return "pending";
  if (/(assign)/.test(n)) return "assigned";
  return "new";
}

interface StatusPillProps {
  label: string;
  tone?: StatusTone;
  className?: string;
}

export function StatusPill({ label, tone = "new", className }: StatusPillProps) {
  const c = TONE_VAR[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11px] font-semibold whitespace-nowrap transition-colors duration-200",
        className,
      )}
      style={{ backgroundColor: c.bg, color: c.fg }}
    >
      <span className="h-[5px] w-[5px] rounded-full" style={{ backgroundColor: c.fg }} />
      {label}
    </span>
  );
}