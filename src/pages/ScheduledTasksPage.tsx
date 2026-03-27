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
  const [logPage, setLogPage] = useState(1);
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
      const from = (logPage - 1) * LOG_PER_PAGE;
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
      case "success": return <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">Success</Badge>;
      case "error": return <Badge variant="destructive">Error</Badge>;
      case "skipped": return <Badge variant="secondary">Skipped</Badge>;
      default: return <Badge variant="outline">{outcome}</Badge>;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Scheduled Tasks</h1>
          <p className="text-sm text-muted-foreground">Automatically generated requests and changes</p>
        </div>
        <Button onClick={() => navigate("/agent/scheduled/new")} className="gap-2">
          <Plus className="h-4 w-4" />
          New Schedule
        </Button>
      </div>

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
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search schedules..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="request">Requests</SelectItem>
                <SelectItem value="change">Changes</SelectItem>
              </SelectContent>
            </Select>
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
                const isOverdue = t.next_run_at && new Date(t.next_run_at) < new Date();
                const assignedName = t.generates === "request" 
                  ? profiles[t.request_assigned_to_id || ""]
                  : profiles[t.change_assigned_to_id || ""];
                const teamName = teams[t.request_assigned_team_id || ""];

                return (
                  <Card key={t.id} className={`overflow-hidden cursor-pointer hover:shadow-md transition-shadow ${isOverdue ? "ring-1 ring-amber-400" : ""}`}
                    onClick={() => navigate(`/agent/scheduled/${t.id}`)}>
                    <div className="flex">
                      <div className={`w-1.5 ${t.is_active ? "bg-green-500" : "bg-muted-foreground/30"}`} />
                      <CardContent className="flex-1 p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-foreground truncate">{t.name}</span>
                            <Badge variant={t.generates === "request" ? "default" : "secondary"} className="shrink-0 text-xs">
                              {t.generates === "request" ? "Request" : "Change"}
                            </Badge>
                            {isOverdue && <Badge className="bg-amber-100 text-amber-800 text-xs shrink-0">Overdue</Badge>}
                          </div>
                          <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                            <Switch checked={t.is_active} onCheckedChange={() => toggleActive(t)} />
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(`/agent/scheduled/${t.id}/edit`)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive">
                                  <Trash2 className="h-3.5 w-3.5" />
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

                        {t.description && (
                          <p className="text-sm text-muted-foreground truncate">{t.description}</p>
                        )}

                        {sched && (
                          <p className="text-sm text-foreground/70 flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5" />
                            {formatSchedule(sched)}
                          </p>
                        )}

                        {(assignedName || teamName) && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            {assignedName && (
                              <span className="flex items-center gap-1">
                                <Avatar className="h-5 w-5">
                                  <AvatarFallback className="text-[10px]">{assignedName.split(" ").map(n => n[0]).join("").slice(0,2)}</AvatarFallback>
                                </Avatar>
                                {assignedName}
                              </span>
                            )}
                            {teamName && <span>in {teamName}</span>}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          {t.last_generated_at && (
                            <span>Last run: {format(new Date(t.last_generated_at), "d MMM yyyy HH:mm")}</span>
                          )}
                          {t.next_run_at && (
                            <span>Next run: {format(new Date(t.next_run_at), "d MMM yyyy HH:mm")} ({formatDistanceToNow(new Date(t.next_run_at), { addSuffix: true })})</span>
                          )}
                          <span>Generated {t.total_generated} times</span>
                        </div>
                      </CardContent>
                    </div>
                  </Card>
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
                <PaginationControls currentPage={logPage} totalPages={Math.ceil(logTotal / LOG_PER_PAGE)} onPageChange={setLogPage} />
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
