import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine, LineChart, Line } from "recharts";
import { format, eachWeekOfInterval, isSameWeek, differenceInHours } from "date-fns";
import type { WorkspaceInfo, DirectorDateRange } from "@/hooks/useDirectorReportData";

interface Props { requests: any[]; workspaces: WorkspaceInfo[]; dateRange: DirectorDateRange; }

const PRIORITIES = ["critical", "high", "medium", "low"];

function slaColor(pct: number) {
  if (pct >= 90) return "hsl(152,100%,33%)";
  if (pct >= 75) return "hsl(38,92%,50%)";
  return "hsl(0,84%,60%)";
}

export default function DirectorSLATab({ requests, workspaces, dateRange }: Props) {
  // Chart 1: Compliance by workspace
  const wsCompliance = useMemo(() => workspaces.map(ws => {
    const wsReqs = requests.filter(r => r.workspace_id === ws.id && r.resolution_due_at);
    const t = wsReqs.length || 1;
    return {
      name: ws.short_name,
      response: Math.round(wsReqs.filter(r => !r.sla_response_breached).length / t * 100),
      resolution: Math.round(wsReqs.filter(r => !r.sla_resolution_breached).length / t * 100),
    };
  }), [requests, workspaces]);

  // Chart 2: Trend over time
  const trendData = useMemo(() => {
    const weeks = eachWeekOfInterval({ start: dateRange.from, end: dateRange.to });
    return weeks.map(w => {
      const row: any = { date: format(w, "dd MMM") };
      workspaces.forEach(ws => {
        const wsReqs = requests.filter(r => r.workspace_id === ws.id && r.resolution_due_at && isSameWeek(new Date(r.created_at), w));
        const t = wsReqs.length || 1;
        row[ws.short_name] = Math.round(wsReqs.filter(r => !r.sla_resolution_breached).length / t * 100);
      });
      return row;
    });
  }, [requests, workspaces, dateRange]);

  // Chart 3: By priority heatmap data
  const priorityData = useMemo(() => PRIORITIES.map(p => {
    const row: any = { priority: p.charAt(0).toUpperCase() + p.slice(1) };
    workspaces.forEach(ws => {
      const filtered = requests.filter(r => r.workspace_id === ws.id && r.priority === p && r.resolution_due_at);
      const t = filtered.length || 1;
      row[ws.short_name] = Math.round(filtered.filter(r => !r.sla_resolution_breached).length / t * 100);
    });
    return row;
  }), [requests, workspaces]);

  // Breach table
  const breaches = useMemo(() =>
    requests.filter(r => r.sla_resolution_breached || r.sla_response_breached)
      .map(r => ({
        ...r,
        wsName: workspaces.find(w => w.id === r.workspace_id)?.short_name ?? "?",
        hoursBreached: r.resolution_due_at && r.resolved_at
          ? Math.max(0, differenceInHours(new Date(r.resolved_at), new Date(r.resolution_due_at)))
          : r.resolution_due_at
          ? Math.max(0, differenceInHours(new Date(), new Date(r.resolution_due_at)))
          : 0,
      }))
      .sort((a, b) => b.hoursBreached - a.hoursBreached),
  [requests, workspaces]);

  // Summary stats
  const totalWithSLA = requests.filter(r => r.resolution_due_at).length;
  const slaMet = requests.filter(r => r.resolution_due_at && !r.sla_resolution_breached).length;
  const slaBreached = requests.filter(r => r.sla_resolution_breached).length;
  const avgBreachHrs = breaches.length > 0 ? Math.round(breaches.reduce((s, b) => s + b.hoursBreached, 0) / breaches.length) : 0;
  const worstBreach = breaches[0];

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("sla_breaches", ["Request#", "Title", "Workspace", "Priority", "Assigned", "Hours Breached"],
            breaches.map(b => [b.request_number, b.title, b.wsName, b.priority, b.assigned_to?.full_name ?? "", b.hoursBreached]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold">{requests.length}</p><p className="text-[10px] text-muted-foreground">Total in period</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold">{totalWithSLA}</p><p className="text-[10px] text-muted-foreground">With SLA ({totalWithSLA > 0 ? Math.round(totalWithSLA/requests.length*100) : 0}%)</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold text-accent">{slaMet}</p><p className="text-[10px] text-muted-foreground">SLA Met ({totalWithSLA > 0 ? Math.round(slaMet/totalWithSLA*100) : 100}%)</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold text-destructive">{slaBreached}</p><p className="text-[10px] text-muted-foreground">Breached</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold">{avgBreachHrs}h</p><p className="text-[10px] text-muted-foreground">Avg Breach Duration</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold text-destructive">{worstBreach ? `${worstBreach.hoursBreached}h` : "—"}</p><p className="text-[10px] text-muted-foreground">Worst: {worstBreach?.request_number ?? "—"}</p></CardContent></Card>
      </div>

      {/* Chart 1 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">SLA Compliance by Workspace</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <div className="min-w-[350px]">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={wsCompliance}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 9 }} domain={[0, 100]} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine y={90} stroke="hsl(152,100%,33%)" strokeDasharray="3 3" label={{ value: "90% target", fontSize: 9 }} />
                <Bar dataKey="response" name="Response %" fill="hsl(213,66%,32%)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolution" name="Resolution %" fill="hsl(152,100%,33%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 2 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">SLA Compliance Trend (Weekly)</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <div className="min-w-[400px]">
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis dataKey="date" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 9 }} domain={[0, 100]} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine y={90} stroke="hsl(152,100%,33%)" strokeDasharray="3 3" />
                {workspaces.map(ws => (
                  <Line key={ws.id} type="monotone" dataKey={ws.short_name} stroke={ws.colour} strokeWidth={2} dot={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 3: Priority heatmap as table */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">SLA by Priority & Workspace</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Priority</th>
                {workspaces.map(ws => <th key={ws.id} className="text-right text-xs font-medium text-muted-foreground">{ws.short_name}</th>)}
              </tr></thead>
              <tbody>
                {priorityData.map(row => (
                  <tr key={row.priority} className="border-b">
                    <td className="text-xs font-medium">{row.priority}</td>
                    {workspaces.map(ws => {
                      const val = row[ws.short_name] as number;
                      return (
                        <td key={ws.id} className="text-xs text-right">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium" style={{ backgroundColor: `${slaColor(val)}20`, color: slaColor(val) }}>{val}%</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Breach table */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Breach Detail ({breaches.length})</CardTitle></CardHeader>
        <CardContent>
          {breaches.length === 0 ? <p className="text-xs text-muted-foreground py-2">No SLA breaches — excellent!</p> : (
            <div className="overflow-x-auto">
              <table className="w-full table-dense">
                <thead><tr className="border-b">
                  <th className="text-left text-xs font-medium text-muted-foreground">Request</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Title</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Priority</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Assigned</th>
                  <th className="text-right text-xs font-medium text-muted-foreground">Hrs Over</th>
                </tr></thead>
                <tbody>
                  {breaches.slice(0, 30).map(b => (
                    <tr key={b.id} className="border-b">
                      <td className="text-xs font-mono">{b.request_number}</td>
                      <td className="text-xs truncate max-w-[200px]">{b.title}</td>
                      <td className="text-xs">{b.wsName}</td>
                      <td><Badge variant="outline" className="text-[9px] capitalize">{b.priority}</Badge></td>
                      <td className="text-xs">{b.assigned_to?.full_name ?? "Unassigned"}</td>
                      <td className="text-xs text-right text-destructive font-medium">{b.hoursBreached}h</td>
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
