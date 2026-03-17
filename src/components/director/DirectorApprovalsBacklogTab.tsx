import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LineChart, Line } from "recharts";
import { differenceInDays, differenceInHours, format, eachDayOfInterval, isSameDay } from "date-fns";
import type { WorkspaceInfo, DirectorDateRange } from "@/hooks/useDirectorReportData";

interface Props { requests: any[]; approvals: any[]; workspaces: WorkspaceInfo[]; dateRange: DirectorDateRange; }

export default function DirectorApprovalsBacklogTab({ requests, approvals, workspaces, dateRange }: Props) {
  // Approval volume by workspace
  const approvalVolume = useMemo(() => {
    const byWs: Record<string, { total: number; approved: number; rejected: number; pending: number }> = {};
    workspaces.forEach(ws => { byWs[ws.id] = { total: 0, approved: 0, rejected: 0, pending: 0 }; });
    approvals.forEach(a => {
      const wsId = a.request?.workspace_id;
      if (!wsId || !byWs[wsId]) return;
      byWs[wsId].total++;
      if (a.status === "approved") byWs[wsId].approved++;
      else if (a.status === "rejected") byWs[wsId].rejected++;
      else byWs[wsId].pending++;
    });
    return workspaces.map(ws => ({ name: ws.short_name, ...byWs[ws.id] }));
  }, [approvals, workspaces]);

  // Avg time to decision
  const avgDecisionTime = useMemo(() => {
    const byWs: Record<string, { totalHrs: number; count: number }> = {};
    workspaces.forEach(ws => { byWs[ws.id] = { totalHrs: 0, count: 0 }; });
    approvals.filter(a => a.decided_at).forEach(a => {
      const wsId = a.request?.workspace_id;
      if (!wsId || !byWs[wsId]) return;
      byWs[wsId].totalHrs += differenceInHours(new Date(a.decided_at), new Date(a.created_at));
      byWs[wsId].count++;
    });
    return workspaces.map(ws => ({
      name: ws.short_name,
      avgHrs: byWs[ws.id].count > 0 ? Math.round(byWs[ws.id].totalHrs / byWs[ws.id].count) : 0,
    }));
  }, [approvals, workspaces]);

  // Pending approvals
  const pendingApprovals = useMemo(() =>
    approvals.filter(a => a.status === "pending").map(a => {
      const ws = workspaces.find(w => w.id === a.request?.workspace_id);
      const days = differenceInDays(new Date(), new Date(a.created_at));
      return { ...a, wsName: ws?.short_name ?? "?", wsColour: ws?.colour ?? "#888", daysWaiting: days };
    }).sort((a, b) => b.daysWaiting - a.daysWaiting),
  [approvals, workspaces]);

  // Rejections
  const rejections = useMemo(() =>
    approvals.filter(a => a.status === "rejected").map(a => ({
      ...a,
      wsName: workspaces.find(w => w.id === a.request?.workspace_id)?.short_name ?? "?",
    })),
  [approvals, workspaces]);

  // Backlog age profile
  const backlogAge = useMemo(() => {
    const openReqs = requests.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved);
    return workspaces.map(ws => {
      const wsOpen = openReqs.filter(r => r.workspace_id === ws.id);
      return {
        name: ws.short_name,
        "<1d": wsOpen.filter(r => differenceInDays(new Date(), new Date(r.created_at)) < 1).length,
        "1-3d": wsOpen.filter(r => { const d = differenceInDays(new Date(), new Date(r.created_at)); return d >= 1 && d < 3; }).length,
        "3-7d": wsOpen.filter(r => { const d = differenceInDays(new Date(), new Date(r.created_at)); return d >= 3 && d < 7; }).length,
        "1-2w": wsOpen.filter(r => { const d = differenceInDays(new Date(), new Date(r.created_at)); return d >= 7 && d < 14; }).length,
        ">2w": wsOpen.filter(r => differenceInDays(new Date(), new Date(r.created_at)) >= 14).length,
      };
    });
  }, [requests, workspaces]);

  // Backlog trend
  const backlogTrend = useMemo(() => {
    const days = eachDayOfInterval({ start: dateRange.from, end: dateRange.to });
    // Simplified: count requests created on or before each day that aren't resolved by that day
    return days.filter((_, i) => i % 3 === 0 || i === days.length - 1).map(d => {
      const row: any = { date: format(d, "dd MMM") };
      workspaces.forEach(ws => {
        row[ws.short_name] = requests.filter(r =>
          r.workspace_id === ws.id &&
          new Date(r.created_at) <= d &&
          (!r.resolved_at || new Date(r.resolved_at) > d) &&
          (!r.closed_at || new Date(r.closed_at) > d)
        ).length;
      });
      return row;
    });
  }, [requests, workspaces, dateRange]);

  // Current backlog table
  const currentBacklog = useMemo(() =>
    requests.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved)
      .map(r => ({
        ...r,
        wsName: workspaces.find(w => w.id === r.workspace_id)?.short_name ?? "?",
        daysOpen: differenceInDays(new Date(), new Date(r.created_at)),
      }))
      .sort((a, b) => {
        const pOrder = { critical: 0, high: 1, medium: 2, low: 3 };
        const pa = (pOrder as any)[a.priority] ?? 2;
        const pb = (pOrder as any)[b.priority] ?? 2;
        return pa !== pb ? pa - pb : b.daysOpen - a.daysOpen;
      }),
  [requests, workspaces]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("backlog", ["Request#", "Title", "Workspace", "Priority", "Assigned", "Days Open", "SLA Status"],
            currentBacklog.map(r => [r.request_number, r.title, r.wsName, r.priority, r.assigned_to?.full_name ?? "", r.daysOpen, r.sla_resolution_breached ? "Breached" : "OK"]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      {/* Approvals Section */}
      <h2 className="text-sm font-semibold">Approvals</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Approval Volume by Workspace</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={approvalVolume}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="approved" name="Approved" fill="hsl(152,100%,33%)" />
                <Bar dataKey="rejected" name="Rejected" fill="hsl(0,84%,60%)" />
                <Bar dataKey="pending" name="Pending" fill="hsl(38,92%,50%)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Avg Time to Decision (hrs)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={avgDecisionTime}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Bar dataKey="avgHrs" name="Avg Hours" fill="hsl(213,66%,32%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Pending approvals table */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Pending Approvals ({pendingApprovals.length})</CardTitle></CardHeader>
        <CardContent>
          {pendingApprovals.length === 0 ? <p className="text-[10px] text-muted-foreground py-2">None pending</p> : (
            <div className="overflow-x-auto">
              <table className="w-full table-dense">
                <thead><tr className="border-b">
                  <th className="text-left text-xs font-medium text-muted-foreground">Request</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Title</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Approver</th>
                  <th className="text-right text-xs font-medium text-muted-foreground">Days</th>
                </tr></thead>
                <tbody>
                  {pendingApprovals.slice(0, 30).map(a => (
                    <tr key={a.id} className={`border-b ${a.daysWaiting > 7 ? "bg-destructive/5" : a.daysWaiting > 3 ? "bg-warning/5" : ""}`}>
                      <td className="text-xs font-mono">{a.request?.request_number}</td>
                      <td className="text-xs truncate max-w-[200px]">{a.request?.title}</td>
                      <td className="text-xs">{a.wsName}</td>
                      <td className="text-xs">{a.approver?.full_name}</td>
                      <td className="text-xs text-right font-medium">{a.daysWaiting}d</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Backlog Section */}
      <h2 className="text-sm font-semibold mt-6">Backlog</h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Backlog age profile */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Backlog Age Profile</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={backlogAge} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis type="number" tick={{ fontSize: 9 }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={50} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="<1d" stackId="a" fill="hsl(152,100%,33%)" />
                <Bar dataKey="1-3d" stackId="a" fill="hsl(152,60%,50%)" />
                <Bar dataKey="3-7d" stackId="a" fill="hsl(38,92%,50%)" />
                <Bar dataKey="1-2w" stackId="a" fill="hsl(25,95%,53%)" />
                <Bar dataKey=">2w" stackId="a" fill="hsl(0,84%,60%)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Backlog trend */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Backlog Trend</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={backlogTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis dataKey="date" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                {workspaces.map(ws => (
                  <Line key={ws.id} type="monotone" dataKey={ws.short_name} stroke={ws.colour} strokeWidth={2} dot={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Current backlog table */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Current Backlog ({currentBacklog.length})</CardTitle></CardHeader>
        <CardContent>
          {currentBacklog.length === 0 ? <p className="text-[10px] text-muted-foreground py-2">No open requests</p> : (
            <div className="overflow-x-auto">
              <table className="w-full table-dense">
                <thead><tr className="border-b">
                  <th className="text-left text-xs font-medium text-muted-foreground">Request</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Title</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Priority</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Assigned</th>
                  <th className="text-right text-xs font-medium text-muted-foreground">Days</th>
                  <th className="text-right text-xs font-medium text-muted-foreground">SLA</th>
                </tr></thead>
                <tbody>
                  {currentBacklog.slice(0, 50).map(r => (
                    <tr key={r.id} className="border-b">
                      <td className="text-xs font-mono">{r.request_number}</td>
                      <td className="text-xs truncate max-w-[200px]">{r.title}</td>
                      <td className="text-xs">{r.wsName}</td>
                      <td><Badge variant="outline" className="text-[9px] capitalize">{r.priority}</Badge></td>
                      <td className="text-xs">{r.assigned_to?.full_name ?? "Unassigned"}</td>
                      <td className="text-xs text-right">{r.daysOpen}d</td>
                      <td className="text-xs text-right">{r.sla_resolution_breached ? <Badge variant="destructive" className="text-[8px]">Breached</Badge> : <span className="text-accent">OK</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
