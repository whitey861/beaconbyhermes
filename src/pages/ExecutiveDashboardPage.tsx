import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { printReport } from "@/lib/reportExport";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LineChart, Line } from "recharts";
import { subMonths, startOfMonth, endOfMonth, format, eachMonthOfInterval } from "date-fns";

export default function ExecutiveDashboardPage() {
  const { isSuperAdmin } = useAuth();
  const { currentWorkspaceId } = useWorkspace();
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const now = new Date();
  const threeMonthsAgo = startOfMonth(subMonths(now, 2));
  const months = eachMonthOfInterval({ start: threeMonthsAgo, end: now });

  useEffect(() => {
    setLoading(true);
    Promise.all([
      supabase.from("workspaces").select("id, name, short_name, colour"),
      supabase.from("requests")
        .select("id, workspace_id, created_at, resolved_at, closed_at, sla_response_breached, sla_resolution_breached, csat_rating, priority, service:service_id(name), workflow_statuses:status_id(is_closed, is_resolved)")
        .gte("created_at", threeMonthsAgo.toISOString()),
      supabase.from("approval_instances")
        .select("id, status, created_at")
        .gte("created_at", threeMonthsAgo.toISOString()),
    ]).then(([wsRes, reqRes, appRes]) => {
      setWorkspaces(wsRes.data ?? []);
      setRequests(reqRes.data ?? []);
      setApprovals(appRes.data ?? []);
      setLoading(false);
    });
  }, []);

  if (loading) return <p className="text-sm text-muted-foreground py-10 text-center">Loading executive dashboard...</p>;

  const totalReqs = requests.length;
  const resolvedReqs = requests.filter(r => r.resolved_at).length;
  const openReqs = requests.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved).length;
  const slaOk = totalReqs > 0 ? Math.round((requests.filter(r => !r.sla_resolution_breached).length / totalReqs) * 100) : 100;
  const csatReqs = requests.filter(r => r.csat_rating);
  const avgCsat = csatReqs.length > 0 ? Math.round((csatReqs.reduce((s, r) => s + r.csat_rating, 0) / csatReqs.length) * 10) / 10 : 0;

  const resolvedWithTime = requests.filter(r => r.resolved_at);
  const avgResHrs = resolvedWithTime.length > 0
    ? Math.round((resolvedWithTime.reduce((s, r) => s + (new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime()), 0) / resolvedWithTime.length) / 3600000 * 10) / 10
    : 0;

  // Sparkline data (per month)
  const sparkData = months.map(m => {
    const mEnd = endOfMonth(m);
    const mReqs = requests.filter(r => new Date(r.created_at) >= m && new Date(r.created_at) <= mEnd);
    const mTotal = mReqs.length;
    return {
      month: format(m, "MMM"),
      volume: mTotal,
      sla: mTotal > 0 ? Math.round((mReqs.filter(r => !r.sla_resolution_breached).length / mTotal) * 100) : 100,
      csat: (() => { const c = mReqs.filter(r => r.csat_rating); return c.length > 0 ? Math.round((c.reduce((s, r) => s + r.csat_rating, 0) / c.length) * 10) / 10 : 0; })(),
    };
  });

  // Per-workspace summary
  const wsSummary = workspaces.map(ws => {
    const wsReqs = requests.filter(r => r.workspace_id === ws.id);
    const wsTotal = wsReqs.length;
    const wsOpen = wsReqs.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved).length;
    const wsResolved = wsReqs.filter(r => r.resolved_at).length;
    const wsSla = wsTotal > 0 ? Math.round((wsReqs.filter(r => !r.sla_resolution_breached).length / wsTotal) * 100) : 100;
    const wsC = wsReqs.filter(r => r.csat_rating);
    const wsCsat = wsC.length > 0 ? Math.round((wsC.reduce((s, r) => s + r.csat_rating, 0) / wsC.length) * 10) / 10 : null;
    return { name: ws.short_name, colour: ws.colour, open: wsOpen, resolved: wsResolved, sla: wsSla, csat: wsCsat };
  });

  // Top 10 services
  const serviceCounts: Record<string, number> = {};
  requests.forEach(r => { const s = r.service?.name ?? "Unknown"; serviceCounts[s] = (serviceCounts[s] || 0) + 1; });
  const topServices = Object.entries(serviceCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);

  // Approval stats
  const totalApprovals = approvals.length;
  const approvedCount = approvals.filter(a => a.status === "approved").length;
  const rejectedCount = approvals.filter(a => a.status === "rejected").length;
  const pendingCount = approvals.filter(a => a.status === "pending").length;

  return (
    <div className="space-y-4 print:space-y-2" id="executive-report">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-lg font-semibold">Executive Dashboard</h1>
          <p className="text-sm text-muted-foreground">Monthly performance snapshot — last 3 months</p>
        </div>
        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={printReport}>
          <Printer className="h-3.5 w-3.5 mr-1" /> Print / PDF
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-5 gap-3 print:grid-cols-5">
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{totalReqs}</p><p className="text-xs text-muted-foreground">Total Requests</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{slaOk}%</p><p className="text-xs text-muted-foreground">SLA Compliance</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{avgCsat}/5</p><p className="text-xs text-muted-foreground">Avg CSAT</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{avgResHrs}h</p><p className="text-xs text-muted-foreground">Avg Resolution</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{openReqs}</p><p className="text-xs text-muted-foreground">Open Backlog</p></CardContent></Card>
      </div>

      {/* Sparkline Trends */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">3-Month Trends</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Volume</p>
              <ResponsiveContainer width="100%" height={60}>
                <LineChart data={sparkData}><Line type="monotone" dataKey="volume" stroke="hsl(213,66%,32%)" strokeWidth={2} dot={false} /><XAxis dataKey="month" hide /><YAxis hide /></LineChart>
              </ResponsiveContainer>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">SLA %</p>
              <ResponsiveContainer width="100%" height={60}>
                <LineChart data={sparkData}><Line type="monotone" dataKey="sla" stroke="hsl(152,100%,33%)" strokeWidth={2} dot={false} /><XAxis dataKey="month" hide /><YAxis hide domain={[0, 100]} /></LineChart>
              </ResponsiveContainer>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">CSAT</p>
              <ResponsiveContainer width="100%" height={60}>
                <LineChart data={sparkData}><Line type="monotone" dataKey="csat" stroke="hsl(38,92%,50%)" strokeWidth={2} dot={false} /><XAxis dataKey="month" hide /><YAxis hide domain={[0, 5]} /></LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Workspace Summary */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Per-Workspace Summary</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full table-dense">
            <thead><tr className="border-b">
              <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
              <th className="text-right text-xs font-medium text-muted-foreground">Open</th>
              <th className="text-right text-xs font-medium text-muted-foreground">Resolved</th>
              <th className="text-right text-xs font-medium text-muted-foreground">SLA %</th>
              <th className="text-right text-xs font-medium text-muted-foreground">CSAT</th>
            </tr></thead>
            <tbody>
              {wsSummary.map(ws => (
                <tr key={ws.name} className="border-b">
                  <td className="text-xs font-medium flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full inline-block" style={{ backgroundColor: ws.colour }} />
                    {ws.name}
                  </td>
                  <td className="text-xs text-right">{ws.open}</td>
                  <td className="text-xs text-right">{ws.resolved}</td>
                  <td className="text-xs text-right">{ws.sla}%</td>
                  <td className="text-xs text-right">{ws.csat ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Services */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Top 10 Services by Volume</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-1">
              {topServices.map(([name, count], i) => (
                <div key={name} className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground w-4">{i + 1}.</span>
                  <span className="flex-1 truncate">{name}</span>
                  <span className="font-medium">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Approval Stats */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Approval Statistics</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center"><p className="text-lg font-bold">{totalApprovals}</p><p className="text-xs text-muted-foreground">Total</p></div>
              <div className="text-center"><p className="text-lg font-bold text-accent">{approvedCount}</p><p className="text-xs text-muted-foreground">Approved</p></div>
              <div className="text-center"><p className="text-lg font-bold text-destructive">{rejectedCount}</p><p className="text-xs text-muted-foreground">Rejected</p></div>
              <div className="text-center"><p className="text-lg font-bold text-warning">{pendingCount}</p><p className="text-xs text-muted-foreground">Pending</p></div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
