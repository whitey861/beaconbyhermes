import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { formatSchedule } from "@/lib/scheduleUtils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PaginationControls } from "@/components/PaginationControls";
import {
  CalendarClock, Plus, Play, Pause, Pencil, Trash2, Clock,
  RotateCcw, FileText, CalendarDays, Search, Filter
} from "lucide-react";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";

interface ScheduleTemplate {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  generates: string;
  request_assigned_to_id: string | null;
  request_assigned_team_id: string | null;
  change_assigned_to_id: string | null;
  total_generated: number;
  last_generated_at: string | null;
  next_run_at: string | null;
  created_by: string | null;
  scheduled_template_schedules: any[];
}

interface LogEntry {
  id: string;
  scheduled_for: string;
  ran_at: string | null;
  outcome: string;
  error_message: string | null;
  generated_request_id: string | null;
  generated_change_id: string | null;
  template_id: string;
  scheduled_templates: { name: string } | null;
}

export default function ScheduledTasksPage() {
  const navigate = useNavigate();
  const { currentWorkspaceId } = useWorkspace();
  const { user } = useAuth();
  const [templates, setTemplates] = useState<ScheduleTemplate[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [teams, setTeams] = useState<Record<string, string>>({});
  const [tab, setTab] = useState("schedules");
  const [logPage, setLogPage] = useState(0);
  const [logTotal, setLogTotal] = useState(0);
  const LOG_PER_PAGE = 25;

  useEffect(() => {
    if (!currentWorkspaceId) return;
    loadData();
  }, [currentWorkspaceId, tab, logPage]);

  async function loadData() {
    setLoading(true);
    
    // Load profiles & teams in parallel
    const [profilesRes, teamsRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name"),
      supabase.from("workspace_teams").select("id, name").eq("workspace_id", currentWorkspaceId!),
    ]);
    
    const pMap: Record<string, string> = {};
    profilesRes.data?.forEach(p => pMap[p.id] = p.full_name);
    setProfiles(pMap);
    
    const tMap: Record<string, string> = {};
    teamsRes.data?.forEach(t => tMap[t.id] = t.name);
    setTeams(tMap);

    if (tab === "schedules") {
      const { data } = await supabase
        .from("scheduled_templates")
        .select(`
          id, name, description, is_active, generates,
          request_assigned_to_id, request_assigned_team_id, change_assigned_to_id,
          total_generated, last_generated_at, next_run_at, created_by,
          scheduled_template_schedules (
            id, frequency, interval_value, days_of_week, monthly_pattern,
            monthly_date, monthly_weekday, run_time, advance_notice_days,
            starts_at, ends_at, skip_on_weekends, next_run_at, last_run_at,
            last_run_outcome, is_active
          )
        `)
        .eq("workspace_id", currentWorkspaceId!)
        .order("created_at", { ascending: false });
      
      setTemplates((data as any) || []);
    } else {
      const from = logPage * LOG_PER_PAGE;
      const { data, count } = await supabase
        .from("scheduled_generation_log")
        .select(`
          id, scheduled_for, ran_at, outcome, error_message,
          generated_request_id, generated_change_id, template_id,
          scheduled_templates (name)
        `, { count: "exact" })
        .order("ran_at", { ascending: false })
        .range(from, from + LOG_PER_PAGE - 1);
      
      setLogs((data as any) || []);
      setLogTotal(count || 0);
    }
    
    setLoading(false);
  }

  async function toggleActive(template: ScheduleTemplate) {
    const newActive = !template.is_active;
    await supabase.from("scheduled_templates")
      .update({ is_active: newActive })
      .eq("id", template.id);
    toast.success(newActive ? "Schedule activated" : "Schedule paused");
    loadData();
  }

  async function deleteTemplate(id: string) {
    await supabase.from("scheduled_templates").delete().eq("id", id);
    toast.success("Schedule deleted");
    loadData();
  }

  async function duplicateTemplate(template: ScheduleTemplate) {
    const { data: original } = await supabase
      .from("scheduled_templates")
      .select("*")
      .eq("id", template.id)
      .single();
    
    if (!original) return;
    
    const { id, created_at, updated_at, total_generated, last_generated_at, next_run_at, ...rest } = original as any;
    const { data: newTemplate } = await supabase
      .from("scheduled_templates")
      .insert({ ...rest, name: `${rest.name} (Copy)`, is_active: false, created_by: user?.id })
      .select("id")
      .single();
    
    if (newTemplate) {
      // Copy schedules
      const { data: schedules } = await supabase
        .from("scheduled_template_schedules")
        .select("*")
        .eq("template_id", template.id);
      
      if (schedules?.length) {
        for (const s of schedules) {
          const { id: sid, created_at: sca, updated_at: sua, last_run_at, last_run_outcome, last_run_message, next_run_at: nra, ...sRest } = s as any;
          await supabase.from("scheduled_template_schedules")
            .insert({ ...sRest, template_id: newTemplate.id, is_active: false });
        }
      }
      
      toast.success("Schedule duplicated");
      navigate(`/agent/scheduled/${newTemplate.id}/edit`);
    }
  }

  const filtered = templates.filter(t => {
    if (statusFilter === "active" && !t.is_active) return false;
    if (statusFilter === "paused" && t.is_active) return false;
    if (typeFilter === "request" && t.generates !== "request") return false;
    if (typeFilter === "change" && t.generates !== "change") return false;
    if (search && !t.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const outcomeBadge = (outcome: string) => {
    switch (outcome) {
      case "success": return <Badge className="bg-accent text-accent-foreground">Success</Badge>;
      case "error": return <Badge variant="destructive">Error</Badge>;
      case "skipped": return <Badge variant="secondary">Skipped</Badge>;
      default: return <Badge variant="outline">{outcome}</Badge>;
    }
  };

  const Chip = ({ active, onClick, children }: any) => (
    <button
      onClick={onClick}
      className="inline-flex items-center px-3 h-7 rounded-full text-[11px] font-semibold transition-colors"
      style={{
        background: active ? "var(--ws-50)" : "var(--surface-3)",
        color: active ? "var(--ws)" : "var(--text-3)",
      }}
    >{children}</button>
  );

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pt-8 pb-12 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight" style={{ fontFamily: "var(--font-display, Sora, Inter, sans-serif)" }}>Scheduled Tasks</h1>
          <p className="text-[13px] mt-1" style={{ color: "var(--text-3)" }}>Automatically generated requests and changes</p>
        </div>
        <Button onClick={() => navigate("/agent/scheduled/new")} className="h-10 px-4 text-[13px] font-semibold text-white" style={{ background: "var(--ws)" }}>
          <Plus className="h-4 w-4 mr-1.5" /> New Schedule
        </Button>
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="schedules" className="gap-1.5">
            <CalendarClock className="h-4 w-4" />
            Schedules
          </TabsTrigger>
          <TabsTrigger value="log" className="gap-1.5">
            <FileText className="h-4 w-4" />
            Generation Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="schedules" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "var(--text-3)" }} />
              <Input placeholder="Search schedules..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide mr-1" style={{ color: "var(--text-4)" }}>Status</span>
              <Chip active={statusFilter === "all"} onClick={() => setStatusFilter("all")}>All</Chip>
              <Chip active={statusFilter === "active"} onClick={() => setStatusFilter("active")}>Active</Chip>
              <Chip active={statusFilter === "paused"} onClick={() => setStatusFilter("paused")}>Paused</Chip>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide mr-1" style={{ color: "var(--text-4)" }}>Generates</span>
              <Chip active={typeFilter === "all"} onClick={() => setTypeFilter("all")}>All</Chip>
              <Chip active={typeFilter === "request"} onClick={() => setTypeFilter("request")}>Requests</Chip>
              <Chip active={typeFilter === "change"} onClick={() => setTypeFilter("change")}>Changes</Chip>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-32 bg-muted/50 rounded-lg animate-pulse" />)}</div>
          ) : filtered.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <CalendarClock className="h-12 w-12 text-muted-foreground/40 mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-1">No scheduled tasks yet</h3>
                <p className="text-sm text-muted-foreground mb-4">Create your first schedule to automate repetitive IT tasks.</p>
                <Button onClick={() => navigate("/agent/scheduled/new")} className="gap-2">
                  <Plus className="h-4 w-4" /> New Schedule
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filtered.map(t => {
                const sched = t.scheduled_template_schedules?.[0];
                const nextRun = t.next_run_at ? new Date(t.next_run_at) : null;
                const now = new Date();
                const isOverdue = nextRun && nextRun < now;
                const isToday = nextRun && nextRun.toDateString() === now.toDateString() && !isOverdue;
                const nextChipBg = isOverdue ? "var(--danger-bg)" : isToday ? "#FEF3C7" : "var(--surface-3)";
                const nextChipFg = isOverdue ? "var(--danger)" : isToday ? "#92400E" : "var(--text-3)";
                const assignedName = t.generates === "request" 
                  ? profiles[t.request_assigned_to_id || ""]
                  : profiles[t.change_assigned_to_id || ""];
                const teamName = teams[t.request_assigned_team_id || ""];
                const isChange = t.generates === "change";

                return (
                  <div
                    key={t.id}
                    onClick={() => navigate(`/agent/scheduled/${t.id}`)}
                    className="group relative bg-white cursor-pointer transition-shadow hover:shadow-md"
                    style={{
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      borderLeft: `3px solid ${t.is_active ? "var(--ok)" : "var(--border-strong)"}`,
                      padding: 16,
                    }}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[14px] font-semibold truncate" style={{ color: "var(--text)" }}>{t.name}</span>
                          <span
                            className="inline-flex items-center px-2 h-[20px] text-[10px] font-semibold rounded-full shrink-0"
                            style={{
                              background: isChange ? "#FEF3C7" : "var(--ws-50)",
                              color: isChange ? "#92400E" : "var(--ws)",
                            }}
                          >{isChange ? "Change" : "Request"}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                          <Switch checked={t.is_active} onCheckedChange={() => toggleActive(t)} />
                          <div className="hidden group-hover:flex items-center gap-0.5">
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px]" onClick={() => navigate(`/agent/scheduled/${t.id}/edit`)}>
                              <Pencil className="h-3 w-3 mr-1" /> Edit
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px]" onClick={() => duplicateTemplate(t)}>
                              <RotateCcw className="h-3 w-3 mr-1" /> Run Now
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-destructive">
                                  <Trash2 className="h-3 w-3 mr-1" /> Delete
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete schedule?</AlertDialogTitle>
                                  <AlertDialogDescription>This will permanently delete this schedule and its history.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => deleteTemplate(t.id)}>Delete</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </div>
                      </div>

                      {sched && (
                        <p className="text-[13px] flex items-center gap-1.5" style={{ color: "var(--text-2)" }}>
                          <Clock className="h-3.5 w-3.5" style={{ color: "var(--text-3)" }} />
                          {formatSchedule(sched)}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-[12px]" style={{ color: "var(--text-3)" }}>
                        {assignedName && (
                          <span className="inline-flex items-center gap-1.5">
                            <Avatar className="h-5 w-5">
                              <AvatarFallback className="text-[9px]">{assignedName.split(" ").map(n => n[0]).join("").slice(0,2)}</AvatarFallback>
                            </Avatar>
                            Assigned to {assignedName}{teamName ? ` in ${teamName}` : ""}
                          </span>
                        )}
                        {t.last_generated_at && (
                          <span className="inline-flex items-center px-2 h-[20px] rounded-full text-[10px] font-medium" style={{ background: "var(--surface-3)", color: "var(--text-3)" }}>
                            Last run {formatDistanceToNow(new Date(t.last_generated_at), { addSuffix: true })}
                          </span>
                        )}
                        {nextRun && (
                          <span className="inline-flex items-center px-2 h-[20px] rounded-full text-[10px] font-semibold" style={{ background: nextChipBg, color: nextChipFg }}>
                            {isOverdue ? "Overdue · " : "Next "}{format(nextRun, "d MMM HH:mm")}{!isOverdue && !isToday && ` · in ${formatDistanceToNow(nextRun)}`}
                            {isToday ? " · today" : ""}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px]" style={{ color: "var(--text-4)" }}>Generated {t.total_generated} times total</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="log" className="space-y-4">
          <Card>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Template</TableHead>
                    <TableHead>Scheduled For</TableHead>
                    <TableHead>Outcome</TableHead>
                    <TableHead>Record</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">No generation logs yet</TableCell>
                    </TableRow>
                  ) : logs.map(log => (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm">{log.ran_at ? format(new Date(log.ran_at), "d MMM yyyy HH:mm") : "—"}</TableCell>
                      <TableCell className="text-sm font-medium">{(log.scheduled_templates as any)?.name || "—"}</TableCell>
                      <TableCell className="text-sm">{format(new Date(log.scheduled_for), "d MMM yyyy HH:mm")}</TableCell>
                      <TableCell>{outcomeBadge(log.outcome)}</TableCell>
                      <TableCell>
                        {log.generated_request_id && (
                          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => navigate(`/agent/requests/${log.generated_request_id}`)}>
                            View Request
                          </Button>
                        )}
                        {log.generated_change_id && (
                          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => navigate(`/agent/changes/${log.generated_change_id}`)}>
                            View Change
                          </Button>
                        )}
                        {log.error_message && <span className="text-xs text-destructive">{log.error_message}</span>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {logTotal > LOG_PER_PAGE && (
              <div className="p-4 border-t">
                <PaginationControls page={logPage} totalItems={logTotal} onPageChange={setLogPage} pageSize={LOG_PER_PAGE} />
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
