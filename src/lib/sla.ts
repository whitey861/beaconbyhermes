// SLA calculation utilities

export interface SLAPolicy {
  response_critical: number | null;
  response_high: number | null;
  response_medium: number | null;
  response_low: number | null;
  resolution_critical: number | null;
  resolution_high: number | null;
  resolution_medium: number | null;
  resolution_low: number | null;
  use_business_hours: boolean | null;
  business_start: string | null;
  business_end: string | null;
  business_days: string[] | null;
}

const DAY_MAP: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function parseTime(t: string): { h: number; m: number } {
  const [h, m] = t.split(":").map(Number);
  return { h, m };
}

export function getResponseMinutes(policy: SLAPolicy, priority: string): number {
  const key = `response_${priority}` as keyof SLAPolicy;
  return (policy[key] as number | null) ?? 240;
}

export function getResolutionMinutes(policy: SLAPolicy, priority: string): number {
  const key = `resolution_${priority}` as keyof SLAPolicy;
  return (policy[key] as number | null) ?? 1440;
}

export function addBusinessMinutes(
  startDate: Date,
  minutes: number,
  policy: SLAPolicy
): Date {
  if (!policy.use_business_hours) {
    return new Date(startDate.getTime() + minutes * 60000);
  }

  const start = parseTime(policy.business_start ?? "08:00");
  const end = parseTime(policy.business_end ?? "17:00");
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const businessDays = new Set((policy.business_days ?? ["Mon", "Tue", "Wed", "Thu", "Fri"]).map(d => DAY_MAP[d]));

  const dailyMinutes = (end.h * 60 + end.m) - (start.h * 60 + start.m);
  let remaining = minutes;
  const cursor = new Date(startDate);

  // Snap to next business time if outside
  const snapToBusinessStart = () => {
    while (!businessDays.has(cursor.getDay())) {
      cursor.setDate(cursor.getDate() + 1);
    }
    const curMin = cursor.getHours() * 60 + cursor.getMinutes();
    const startMin = start.h * 60 + start.m;
    const endMin = end.h * 60 + end.m;
    if (curMin < startMin) {
      cursor.setHours(start.h, start.m, 0, 0);
    } else if (curMin >= endMin) {
      cursor.setDate(cursor.getDate() + 1);
      while (!businessDays.has(cursor.getDay())) {
        cursor.setDate(cursor.getDate() + 1);
      }
      cursor.setHours(start.h, start.m, 0, 0);
    }
  };

  snapToBusinessStart();

  while (remaining > 0) {
    const curMin = cursor.getHours() * 60 + cursor.getMinutes();
    const endMin = end.h * 60 + end.m;
    const availableToday = endMin - curMin;

    if (remaining <= availableToday) {
      cursor.setMinutes(cursor.getMinutes() + remaining);
      remaining = 0;
    } else {
      remaining -= availableToday;
      cursor.setDate(cursor.getDate() + 1);
      while (!businessDays.has(cursor.getDay())) {
        cursor.setDate(cursor.getDate() + 1);
      }
      cursor.setHours(start.h, start.m, 0, 0);
    }
  }

  return cursor;
}

export type SLAStatus = "within" | "at_risk" | "breached";

export function getSLAStatus(dueAt: string | null | undefined): SLAStatus {
  if (!dueAt) return "within";
  const due = new Date(dueAt).getTime();
  const now = Date.now();
  if (now > due) return "breached";
  const total = due - now;
  const totalFromStart = due - (due - 86400000); // rough
  if (total < (due - Date.now()) * 0.25) return "at_risk";
  return "within";
}

export function getSLAProgress(createdAt: string, dueAt: string | null | undefined): number {
  if (!dueAt) return 0;
  const created = new Date(createdAt).getTime();
  const due = new Date(dueAt).getTime();
  const now = Date.now();
  const total = due - created;
  if (total <= 0) return 100;
  const elapsed = now - created;
  return Math.min(100, Math.max(0, (elapsed / total) * 100));
}

export function getSLAStatusFromProgress(progress: number): SLAStatus {
  if (progress >= 100) return "breached";
  if (progress >= 75) return "at_risk";
  return "within";
}

export function formatDueDate(dueAt: string | null | undefined): string {
  if (!dueAt) return "N/A";
  const due = new Date(dueAt);
  const now = new Date();
  const diff = due.getTime() - now.getTime();

  if (diff < 0) {
    const overdue = Math.abs(diff);
    const hours = Math.floor(overdue / 3600000);
    if (hours < 1) return `Overdue by ${Math.floor(overdue / 60000)}m`;
    if (hours < 24) return `Overdue by ${hours}h`;
    return `Overdue by ${Math.floor(hours / 24)}d`;
  }

  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return `${Math.floor(diff / 60000)}m remaining`;
  if (hours < 24) return `${hours}h remaining`;
  return `${Math.floor(hours / 24)}d remaining`;
}

export function formatMinutes(mins: number | null): string {
  if (!mins) return "N/A";
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
