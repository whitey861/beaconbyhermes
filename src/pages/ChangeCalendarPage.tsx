import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";

const TYPE_COLORS: Record<string, string> = {
  standard: "hsl(152, 100%, 33%)",
  normal: "hsl(213, 66%, 32%)",
  emergency: "hsl(0, 84%, 60%)",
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

  const prevMonth = () => setCurrentMonth(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentMonth(new Date(year, month + 1, 1));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/changes")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-lg font-semibold">Change Calendar</h1>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="icon" onClick={prevMonth}><ChevronLeft className="h-4 w-4" /></Button>
            <CardTitle className="text-sm">{currentMonth.toLocaleDateString("en-AU", { month: "long", year: "numeric" })}</CardTitle>
            <Button variant="ghost" size="icon" onClick={nextMonth}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-px bg-border rounded overflow-hidden">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
              <div key={d} className="bg-muted p-2 text-center text-2xs font-medium text-muted-foreground">{d}</div>
            ))}
            {days.map((day, i) => (
              <div key={i} className={`bg-card min-h-[80px] p-1 ${!day ? "bg-muted/30" : ""}`}>
                {day && (
                  <>
                    <span className="text-xs text-muted-foreground">{day}</span>
                    <div className="space-y-0.5 mt-0.5">
                      {getChangesForDay(day).map(c => (
                        <div
                          key={c.id}
                          className="text-[9px] px-1 py-0.5 rounded truncate cursor-pointer text-white"
                          style={{ backgroundColor: TYPE_COLORS[c.type] ?? TYPE_COLORS.normal }}
                          onClick={() => navigate(`/agent/changes/${c.id}`)}
                          title={`${c.change_number}: ${c.title}`}
                        >
                          {c.change_number}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
