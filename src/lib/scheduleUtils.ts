import { format, addDays, addWeeks, addMonths, setDate, startOfMonth, endOfMonth, getDay, isWeekend, isBefore, isAfter, parseISO } from "date-fns";

// Types
export interface ScheduleConfig {
  frequency: string;
  interval_value: number;
  days_of_week?: number[] | null;
  monthly_pattern?: string | null;
  monthly_date?: number | null;
  monthly_weekday?: number | null;
  run_time: string; // "HH:mm"
  advance_notice_days: number;
  cron_expression?: string | null;
  starts_at: string;
  ends_at?: string | null;
  skip_on_weekends: boolean;
  skip_on_public_holidays?: boolean;
}

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// Format schedule as plain English
export function formatSchedule(schedule: ScheduleConfig): string {
  const time = schedule.run_time?.slice(0, 5) || "08:00";
  let result = "";

  switch (schedule.frequency) {
    case "daily":
      if (schedule.skip_on_weekends) {
        result = `Every weekday at ${time}`;
      } else if (schedule.interval_value === 1) {
        result = `Every day at ${time}`;
      } else {
        result = `Every ${schedule.interval_value} days at ${time}`;
      }
      break;

    case "weekly": {
      const days = (schedule.days_of_week || []).map(d => DAY_NAMES[d]).join(" and ");
      if (schedule.interval_value === 1) {
        result = `Every ${days} at ${time}`;
      } else {
        result = `Every ${schedule.interval_value} weeks on ${days} at ${time}`;
      }
      break;
    }

    case "fortnightly": {
      const days = (schedule.days_of_week || []).map(d => DAY_NAMES[d]).join(" and ");
      result = `Every fortnight on ${days} at ${time}`;
      break;
    }

    case "monthly": {
      const interval = schedule.interval_value > 1 ? `Every ${schedule.interval_value} months` : "Monthly";
      switch (schedule.monthly_pattern) {
        case "specific_date":
          result = `${interval} on the ${ordinal(schedule.monthly_date || 1)} at ${time}`;
          break;
        case "first_weekday":
          result = `${interval} on the first ${DAY_NAMES[schedule.monthly_weekday || 0]} at ${time}`;
          break;
        case "last_weekday":
          result = `${interval} on the last ${DAY_NAMES[schedule.monthly_weekday || 0]} at ${time}`;
          break;
        case "first_business_day":
          result = `${interval} on the first business day at ${time}`;
          break;
        case "last_business_day":
          result = `${interval} on the last business day at ${time}`;
          break;
        default:
          result = `${interval} at ${time}`;
      }
      break;
    }

    case "quarterly": {
      if (schedule.monthly_pattern === "first_weekday") {
        result = `Quarterly on the first ${DAY_NAMES[schedule.monthly_weekday || 0]} at ${time}`;
      } else if (schedule.monthly_pattern === "specific_date") {
        result = `Quarterly on the ${ordinal(schedule.monthly_date || 1)} at ${time}`;
      } else {
        result = `Quarterly at ${time}`;
      }
      break;
    }

    case "biannual":
      result = `Every 6 months on the ${ordinal(schedule.monthly_date || 1)} at ${time}`;
      break;

    case "annual": {
      const startsAt = schedule.starts_at ? parseISO(schedule.starts_at) : new Date();
      const monthName = format(startsAt, "MMMM");
      if (schedule.monthly_pattern === "specific_date") {
        result = `Annually on ${schedule.monthly_date || 1} ${monthName} at ${time}`;
      } else {
        result = `Annually in ${monthName} at ${time}`;
      }
      break;
    }

    case "custom_cron":
      result = `Custom: ${schedule.cron_expression || "not set"}`;
      break;

    default:
      result = `${schedule.frequency} at ${time}`;
  }

  if (schedule.advance_notice_days > 0) {
    result += ` (record created ${schedule.advance_notice_days} days in advance)`;
  }
  if (schedule.ends_at) {
    result += ` until ${format(parseISO(schedule.ends_at), "d MMM yyyy")}`;
  }

  return result;
}

// Calculate next run date from a reference date
export function calculateNextRun(schedule: ScheduleConfig, from: Date): Date | null {
  const [hours, minutes] = (schedule.run_time || "08:00").split(":").map(Number);
  const startsAt = parseISO(schedule.starts_at);
  const endsAt = schedule.ends_at ? parseISO(schedule.ends_at) : null;

  let candidate: Date | null = null;

  // Ensure 'from' is at least starts_at
  let ref = isBefore(from, startsAt) ? startsAt : from;

  switch (schedule.frequency) {
    case "daily": {
      candidate = new Date(ref);
      candidate.setHours(hours, minutes, 0, 0);
      if (candidate <= from) candidate = addDays(candidate, 1);
      // Skip by interval
      if (schedule.interval_value > 1) {
        const daysSinceStart = Math.floor((candidate.getTime() - startsAt.getTime()) / 86400000);
        const remainder = daysSinceStart % schedule.interval_value;
        if (remainder !== 0) candidate = addDays(candidate, schedule.interval_value - remainder);
      }
      if (schedule.skip_on_weekends) {
        while (isWeekend(candidate)) candidate = addDays(candidate, 1);
      }
      break;
    }

    case "weekly":
    case "fortnightly": {
      const daysOfWeek = schedule.days_of_week || [0]; // 0=Mon
      const intervalWeeks = schedule.frequency === "fortnightly" ? 2 : (schedule.interval_value || 1);
      
      // Try each day this week and next few weeks
      candidate = null;
      for (let weekOffset = 0; weekOffset < intervalWeeks * 4; weekOffset++) {
        for (const dow of daysOfWeek) {
          const d = new Date(ref);
          // Get to the start of the current week (Monday)
          const currentDow = (d.getDay() + 6) % 7; // Convert Sun=0 to Mon=0
          d.setDate(d.getDate() - currentDow + dow + weekOffset * 7);
          d.setHours(hours, minutes, 0, 0);
          if (d > from && d >= startsAt) {
            // Check interval
            const weeksSinceStart = Math.floor((d.getTime() - startsAt.getTime()) / (7 * 86400000));
            if (weeksSinceStart % intervalWeeks === 0) {
              if (!candidate || d < candidate) candidate = d;
            }
          }
        }
        if (candidate) break;
      }
      break;
    }

    case "monthly":
    case "quarterly":
    case "biannual": {
      const monthInterval = schedule.frequency === "quarterly" ? 3 : 
                            schedule.frequency === "biannual" ? 6 : 
                            (schedule.interval_value || 1);
      
      for (let i = 0; i < 24; i++) {
        const monthDate = addMonths(startOfMonth(ref), i);
        // Check if this month aligns with interval
        const monthsSinceStart = (monthDate.getFullYear() - startsAt.getFullYear()) * 12 + 
                                  monthDate.getMonth() - startsAt.getMonth();
        if (monthsSinceStart < 0) continue;
        if (monthsSinceStart % monthInterval !== 0) continue;
        
        const day = getMonthDay(monthDate, schedule);
        if (!day) continue;
        
        const d = new Date(monthDate.getFullYear(), monthDate.getMonth(), day, hours, minutes, 0, 0);
        if (d > from && d >= startsAt) {
          candidate = d;
          break;
        }
      }
      break;
    }

    case "annual": {
      for (let y = ref.getFullYear(); y <= ref.getFullYear() + 5; y++) {
        const monthDate = new Date(y, startsAt.getMonth(), 1);
        const day = getMonthDay(monthDate, schedule);
        if (!day) continue;
        const d = new Date(y, startsAt.getMonth(), day, hours, minutes, 0, 0);
        if (d > from && d >= startsAt) {
          candidate = d;
          break;
        }
      }
      break;
    }

    default:
      return null;
  }

  if (candidate && endsAt && isAfter(candidate, endsAt)) return null;
  return candidate;
}

function getMonthDay(monthStart: Date, schedule: ScheduleConfig): number | null {
  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const lastDay = endOfMonth(monthStart).getDate();

  switch (schedule.monthly_pattern) {
    case "specific_date":
      return Math.min(schedule.monthly_date || 1, lastDay);

    case "first_weekday": {
      const targetDow = ((schedule.monthly_weekday || 0) + 1) % 7; // Convert Mon=0 to Sun=0
      for (let d = 1; d <= lastDay; d++) {
        if (new Date(year, month, d).getDay() === targetDow) return d;
      }
      return null;
    }

    case "last_weekday": {
      const targetDow = ((schedule.monthly_weekday || 0) + 1) % 7;
      for (let d = lastDay; d >= 1; d--) {
        if (new Date(year, month, d).getDay() === targetDow) return d;
      }
      return null;
    }

    case "first_business_day": {
      for (let d = 1; d <= lastDay; d++) {
        const day = new Date(year, month, d).getDay();
        if (day !== 0 && day !== 6) return d;
      }
      return null;
    }

    case "last_business_day": {
      for (let d = lastDay; d >= 1; d--) {
        const day = new Date(year, month, d).getDay();
        if (day !== 0 && day !== 6) return d;
      }
      return null;
    }

    default:
      return schedule.monthly_date || 1;
  }
}

// Calculate next N occurrences
export function calculateNextOccurrences(schedule: ScheduleConfig, count: number, from?: Date): Date[] {
  const results: Date[] = [];
  let ref = from || new Date();
  for (let i = 0; i < count && i < 50; i++) {
    const next = calculateNextRun(schedule, ref);
    if (!next) break;
    results.push(next);
    ref = next;
  }
  return results;
}

// Token substitution
export function substituteTokens(text: string, runDate: Date, runNumber: number, nextRunDate?: Date | null): string {
  if (!text) return text;

  // Week range (Mon-Fri of the week)
  const dow = (runDate.getDay() + 6) % 7; // Mon=0
  const weekStart = addDays(runDate, -dow);
  const weekEnd = addDays(weekStart, 4);
  const weekRange = `${format(weekStart, "d")}–${format(weekEnd, "d MMMM yyyy")}`;

  // ISO week
  const startOfYear = new Date(runDate.getFullYear(), 0, 1);
  const weekNum = Math.ceil(((runDate.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7);

  // Financial year
  const fy = runDate.getMonth() >= 6 ? 
    `FY${runDate.getFullYear()}-${String(runDate.getFullYear() + 1).slice(2)}` :
    `FY${runDate.getFullYear() - 1}-${String(runDate.getFullYear()).slice(2)}`;

  // Quarter
  const q = Math.floor(runDate.getMonth() / 3) + 1;
  const quarter = `Q${q} ${runDate.getFullYear()}`;

  return text
    .replace(/\{\{date\}\}/g, format(runDate, "d MMMM yyyy"))
    .replace(/\{\{date_short\}\}/g, format(runDate, "dd/MM/yy"))
    .replace(/\{\{day\}\}/g, format(runDate, "EEEE"))
    .replace(/\{\{week\}\}/g, `Week ${weekNum}`)
    .replace(/\{\{week_range\}\}/g, weekRange)
    .replace(/\{\{month\}\}/g, format(runDate, "MMMM"))
    .replace(/\{\{month_year\}\}/g, format(runDate, "MMMM yyyy"))
    .replace(/\{\{quarter\}\}/g, quarter)
    .replace(/\{\{year\}\}/g, String(runDate.getFullYear()))
    .replace(/\{\{financial_year\}\}/g, fy)
    .replace(/\{\{run_number\}\}/g, `Run #${runNumber}`)
    .replace(/\{\{next_run_date\}\}/g, nextRunDate ? format(nextRunDate, "d MMMM yyyy") : "N/A");
}
