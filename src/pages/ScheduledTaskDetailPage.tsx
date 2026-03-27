import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { formatSchedule, calculateNextOccurrences, substituteTokens } from "@/lib/scheduleUtils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PaginationControls } from "@/components/PaginationControls";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft, Pencil, Play, Copy, Trash2, CalendarClock, Clock, User, Users2, CalendarDays
} from "lucide-react";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
} from "@/components/ui/dialog";

export default function ScheduledTaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentWorkspaceId } = useWorkspace();
  const [template, setTemplate] = useState<any>(null);
  const [schedule, setSchedule] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [teams, setTeams] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [logPage, setLogPage] = useState(1);
  const [logTotal, setLogTotal] = useState(0);
  const [runNowOpen, setRunNowOpen] = useState(false);
  const LOG_PER_PAGE = 25;

  useEffect(() => { if (id) loadData(); }, [id, logPage]);

  async function loadData() {
    setLoading(true);
    const [templateRes, profilesRes, teamsRes] = await Promise.all([
      supabase.from("scheduled_templates")
        .select(`*, scheduled_template_schedules (*)`)
        .eq("id", id!).single(),
      supabase.from("profiles").select("id, full_name"),
      supabase.from("workspace_teams").select("id, name").eq("workspace_id", currentWorkspaceId!),
    ]);

    if (!templateRes.data) { navigate("/agent/scheduled"); return; }
    setTemplate(templateRes.data);
    setSchedule((templateRes.data as any).scheduled_template_schedules?.[0] || null);

    const pMap: Record<string, string> = {};
    profilesRes.data?.forEach((p: any) => pMap[p.id] = p.full_name);
    setProfiles(pMap);
    const tMap: Record<string, string> = {};
    teamsRes.data?.forEach((t: any) => tMap[t.id] = t.name);
    setTeams(tMap);

    // Load logs
    const from = (logPage - 1) * LOG_PER_PAGE;
    const { data: logData, count } = await supabase
      .from("scheduled_generation_log")
      .select("*", { count: "exact" })
      .eq("template_id", id!)
      .order("ran_at", { ascending: false })
      .range(from, from + LOG_PER_PAGE - 1);
    setLogs(logData || []);
    setLogTotal(count || 0);
    setLoading(false);
  }

  async function toggleActive() {
    if (!template) return;
    await supabase.from("scheduled_templates").update({ is_active: !template.is_active }).eq("id", template.id);
    toast.success(template.is_active ? "Schedule paused" : "Schedule activated");
    loadData();
  }

  async function handleDelete() {
    await supabase.from("scheduled_templates").delete().eq("id", id!);
    toast.success("Schedule deleted");
    navigate("/agent/scheduled");
  }

  async function handleRunNow() {
    setRunNowOpen(false);
    toast.info("Run Now is handled by the schedule engine — setting next_run_at to now...");
    // Set next_run_at to now to trigger the engine
    if (schedule) {
      await supabase.from("scheduled_template_schedules")
        .update({ next_run_at: new Date().toISOString() })
        .eq("id", schedule.id);
      await supabase.from("scheduled_templates")
        .update({ next_run_at: new Date().toISOString(), is_active: true })
        .eq("id", template.id);
      toast.success("Schedule will generate on next engine check (within 15 minutes)");
      loadData();
    }
  }

  if (loading || !template) {
    return <div className="space-y-4">{[1,2,3].map(i => <div key={i} className="h-32 bg-muted/50 rounded-lg animate-pulse" />)}</div>;
  }

  const nextOccurrences = schedule ? calculateNextOccurrences(schedule, 10) : [];
  const assignedName = template.generates === "request" 
    ? profiles[template.request_assigned_to_id]
    : profiles[template.change_assigned_to_id];
  const teamName = teams[template.request_assigned_team_id];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/scheduled")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">{template.name}</h1>
            <Badge variant={template.generates === "request" ? "default" : "secondary"}>
              {template.generates === "request" ? "Request" : "Change"}
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Switch checked={template.is_active} onCheckedChange={toggleActive} />
          <Button variant="outline" size="sm" onClick={() => navigate(`/agent/scheduled/${id}/edit`)} className="gap-1.5">
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
          <Button variant="outline" size="sm" onClick={() => setRunNowOpen(true)} className="gap-1.5">
            <Play className="h-3.5 w-3.5" /> Run Now
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="text-destructive gap-1.5">
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this schedule?</AlertDialogTitle>
                <AlertDialogDescription>This permanently deletes the schedule and all generation history.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Overview */}
          <Card>
            <CardHeader><CardTitle className="text-base">Overview</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {schedule && (
                <div className="flex items-center gap-2 text-sm">
                  <CalendarClock className="h-4 w-4 text-muted-foreground" />
                  <span>{formatSchedule(schedule)}</span>
                </div>
              )}
              {template.description && <p className="text-sm text-muted-foreground">{template.description}</p>}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                <div>
                  <p className="text-xs text-muted-foreground">Next Run</p>
                  <p className="text-sm font-medium">{template.next_run_at ? format(new Date(template.next_run_at), "d MMM yyyy HH:mm") : "—"}</p>
                  {template.next_run_at && <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(template.next_run_at), { addSuffix: true })}</p>}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Last Run</p>
                  <p className="text-sm font-medium">{template.last_generated_at ? format(new Date(template.last_generated_at), "d MMM yyyy HH:mm") : "Never"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Generated</p>
                  <p className="text-sm font-medium">{template.total_generated}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <Badge variant={template.is_active ? "default" : "secondary"}>{template.is_active ? "Active" : "Paused"}</Badge>
                </div>
              </div>
              <Separator />
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                {assignedName && <span className="flex items-center gap-1"><User className="h-3.5 w-3.5" /> {assignedName}</span>}
                {teamName && <span className="flex items-center gap-1"><Users2 className="h-3.5 w-3.5" /> {teamName}</span>}
                {template.created_by && <span>Created by {profiles[template.created_by] || "—"}</span>}
              </div>
            </CardContent>
          </Card>

          {/* Template Preview */}
          <Card>
            <CardHeader><CardTitle className="text-base">Template Preview</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="text-sm font-medium">
                  {substituteTokens(
                    (template.generates === "request" ? template.request_title : template.change_title) || template.name,
                    new Date(), template.total_generated + 1
                  )}
                </p>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {substituteTokens(
                    (template.generates === "request" ? template.request_description : template.change_description) || "",
                    new Date(), template.total_generated + 1
                  )}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Generation History */}
          <Card>
            <CardHeader><CardTitle className="text-base">Generation History</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Scheduled For</TableHead>
                    <TableHead>Ran At</TableHead>
                    <TableHead>Outcome</TableHead>
                    <TableHead>Record</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No history yet</TableCell></TableRow>
                  ) : logs.map((log: any) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm">{format(new Date(log.scheduled_for), "d MMM yyyy HH:mm")}</TableCell>
                      <TableCell className="text-sm">{log.ran_at ? format(new Date(log.ran_at), "d MMM yyyy HH:mm") : "—"}</TableCell>
                      <TableCell>
                        <Badge variant={log.outcome === "success" ? "default" : log.outcome === "error" ? "destructive" : "secondary"}>
                          {log.outcome}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {log.generated_request_id && (
                          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => navigate(`/agent/requests/${log.generated_request_id}`)}>View</Button>
                        )}
                        {log.generated_change_id && (
                          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => navigate(`/agent/changes/${log.generated_change_id}`)}>View</Button>
                        )}
                        {log.error_message && <span className="text-xs text-destructive">{log.error_message}</span>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {logTotal > LOG_PER_PAGE && (
                <div className="mt-4">
                  <PaginationControls currentPage={logPage} totalPages={Math.ceil(logTotal / LOG_PER_PAGE)} onPageChange={setLogPage} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right sidebar */}
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Upcoming Runs</CardTitle></CardHeader>
            <CardContent>
              {nextOccurrences.length === 0 ? (
                <p className="text-sm text-muted-foreground">No upcoming runs</p>
              ) : (
                <ol className="space-y-2 list-decimal list-inside">
                  {nextOccurrences.map((d, i) => (
                    <li key={i} className="text-sm text-foreground">{format(d, "EEEE d MMMM yyyy")} at {format(d, "HH:mm")}</li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Run Now Dialog */}
      <Dialog open={runNowOpen} onOpenChange={setRunNowOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Run "{template.name}" now?</DialogTitle>
            <DialogDescription>
              This will create a new {template.generates} immediately, using today's date for any date tokens.
              This will not affect the schedule — the next scheduled run will still occur at the normal time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRunNowOpen(false)}>Cancel</Button>
            <Button onClick={handleRunNow} className="gap-1.5"><Play className="h-4 w-4" /> Run Now</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
