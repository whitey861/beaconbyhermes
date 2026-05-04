import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";

const TYPE_BG: Record<string, string> = {
  standard: "var(--ws-50)",
  normal: "var(--warn-bg)",
  emergency: "var(--danger-bg)",
};
const TYPE_BORDER: Record<string, string> = {
  standard: "var(--ws)",
  normal: "var(--warn)",
  emergency: "var(--danger)",
};
const TYPE_FG: Record<string, string> = {
  standard: "var(--ws)",
  normal: "var(--warn)",
  emergency: "var(--danger)",
};

export default function ChangeCalendarPage() {
  const { currentWorkspaceId } = useWorkspace();
  const navigate = useNavigate();
  const [changes, setChanges] = useState<any[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  useEffect(() => {
    if (!currentWorkspaceId) return;
    supabase
      .from("itil_changes")
      .select("id, change_number, title, type, status, planned_start, planned_end")
      .eq("workspace_id", currentWorkspaceId)
      .not("planned_start", "is", null)
      .then(({ data }) => { if (data) setChanges(data); });
  }, [currentWorkspaceId]);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: 42 }, (_, i) => {
    const day = i - firstDay + 1;
    if (day < 1 || day > daysInMonth) return null;
    return day;
  });

  const getChangesForDay = (day: number) => {
    const date = new Date(year, month, day);
    return changes.filter(c => {
      const start = new Date(c.planned_start);
      const end = c.planned_end ? new Date(c.planned_end) : start;
      return date >= new Date(start.getFullYear(), start.getMonth(), start.getDate()) &&
             date <= new Date(end.getFullYear(), end.getMonth(), end.getDate());
    });
  };

  const today = new Date();
  const isToday = (d: number) => d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  return (
    <div className="max-w-6xl mx-auto px-6 py-6 space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/changes")}><ArrowLeft className="h-4 w-4" /></Button>
        <h1 className="font-display" style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)" }}>Change Calendar</h1>
      </div>

      <div style={{ background: "var(--surface)", border: "1px solid hsl(var(--border))", borderRadius: 12, overflow: "hidden" }}>
        <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}><ChevronLeft className="h-4 w-4" /></Button>
          <div className="font-display" style={{ fontSize: 16, fontWeight: 600, color: "var(--text)" }}>
            {currentMonth.toLocaleDateString("en-AU", { month: "long", year: "numeric" })}
          </div>
          <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}><ChevronRight className="h-4 w-4" /></Button>
        </div>
        <div className="grid grid-cols-7" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => (
            <div key={d} style={{
              padding: "8px 10px",
              fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em",
              color: "var(--text-3)", background: "var(--surface-2)",
            }}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, i) => (
            <div
              key={i}
              style={{
                minHeight: 110,
                padding: 6,
                background: !day ? "var(--surface-2)" : "var(--surface)",
                borderRight: (i % 7 !== 6) ? "1px solid hsl(var(--border))" : undefined,
                borderTop: i >= 7 ? "1px solid hsl(var(--border))" : undefined,
              }}
            >
              {day && (
                <>
                  <div style={{
                    fontSize: 12,
                    fontWeight: isToday(day) ? 700 : 500,
                    color: isToday(day) ? "var(--ws)" : "var(--text-3)",
                    marginBottom: 4,
                  }}>{day}</div>
                  <div className="space-y-1">
                    {getChangesForDay(day).slice(0, 3).map(c => {
                      const bg = TYPE_BG[c.type] || "var(--surface-3)";
                      const border = TYPE_BORDER[c.type] || "var(--text-4)";
                      const fg = TYPE_FG[c.type] || "var(--text-2)";
                      return (
                        <button
                          key={c.id}
                          onClick={() => navigate(`/agent/changes/${c.id}`)}
                          title={`${c.change_number}: ${c.title}`}
                          className="w-full text-left"
                          style={{
                            background: bg,
                            borderLeft: `3px solid ${border}`,
                            borderRadius: 8,
                            padding: 6,
                            color: "var(--text)",
                          }}
                        >
                          <div style={{ fontFamily: "ui-monospace, SFMono-Regular, monospace", fontSize: 10, color: fg, fontWeight: 600 }}>{c.change_number}</div>
                          <div className="truncate" style={{ fontSize: 12, fontWeight: 500, color: "var(--text)" }}>{c.title}</div>
                        </button>
                      );
                    })}
                    {getChangesForDay(day).length > 3 && (
                      <div style={{ fontSize: 10, color: "var(--text-3)", padding: "0 6px" }}>+{getChangesForDay(day).length - 3} more</div>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
