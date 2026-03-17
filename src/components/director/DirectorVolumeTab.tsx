import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { exportCSV } from "@/lib/reportExport";
import { Download, Table2, BarChart3 } from "lucide-react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from "recharts";
import { format, eachDayOfInterval, eachWeekOfInterval, eachMonthOfInterval, isSameDay, isSameWeek, isSameMonth } from "date-fns";
import type { WorkspaceInfo, DirectorDateRange } from "@/hooks/useDirectorReportData";

interface Props {
  requests: any[];
  priorRequests: any[];
  workspaces: WorkspaceInfo[];
  dateRange: DirectorDateRange;
  comparePrior: boolean;
}

const PRIORITY_COLORS: Record<string, string> = { critical: "hsl(0,84%,60%)", high: "hsl(38,92%,50%)", medium: "hsl(48,96%,53%)", low: "hsl(213,66%,32%)" };
const SOURCE_COLORS = ["hsl(213,66%,32%)", "hsl(152,100%,33%)", "hsl(38,92%,50%)", "hsl(263,84%,52%)", "hsl(0,84%,60%)"];

export default function DirectorVolumeTab({ requests, priorRequests, workspaces, dateRange, comparePrior }: Props) {
  const [granularity, setGranularity] = useState<"daily" | "weekly" | "monthly">("daily");
  const [showTableFor, setShowTableFor] = useState<Record<string, boolean>>({});

  const toggleTable = (key: string) => setShowTableFor(prev => ({ ...prev, [key]: !prev[key] }));

  // Chart 1: Volume over time per workspace
  const timeData = useMemo(() => {
    const intervals = granularity === "daily"
      ? eachDayOfInterval({ start: dateRange.from, end: dateRange.to })
      : granularity === "weekly"
      ? eachWeekOfInterval({ start: dateRange.from, end: dateRange.to })
      : eachMonthOfInterval({ start: dateRange.from, end: dateRange.to });

    const isSame = granularity === "daily" ? isSameDay : granularity === "weekly" ? isSameWeek : isSameMonth;
    const fmt = granularity === "daily" ? "dd MMM" : granularity === "weekly" ? "dd MMM" : "MMM yyyy";

    return intervals.map(d => {
      const row: any = { date: format(d, fmt) };
      workspaces.forEach(ws => {
        row[ws.short_name] = requests.filter(r => r.workspace_id === ws.id && isSame(new Date(r.created_at), d)).length;
      });
      return row;
    });
  }, [requests, workspaces, dateRange, granularity]);

  // Chart 2: Created vs Resolved totals
  const crData = useMemo(() => {
    const intervals = granularity === "daily"
      ? eachDayOfInterval({ start: dateRange.from, end: dateRange.to })
      : granularity === "weekly"
      ? eachWeekOfInterval({ start: dateRange.from, end: dateRange.to })
      : eachMonthOfInterval({ start: dateRange.from, end: dateRange.to });
    const isSame = granularity === "daily" ? isSameDay : granularity === "weekly" ? isSameWeek : isSameMonth;
    const fmt = granularity === "daily" ? "dd MMM" : granularity === "weekly" ? "dd MMM" : "MMM yyyy";

    return intervals.map(d => ({
      date: format(d, fmt),
      created: requests.filter(r => isSame(new Date(r.created_at), d)).length,
      resolved: requests.filter(r => r.resolved_at && isSame(new Date(r.resolved_at), d)).length,
    }));
  }, [requests, dateRange, granularity]);

  // Chart 3: Volume by workspace
  const wsVolume = useMemo(() =>
    workspaces.map(ws => ({
      name: ws.short_name,
      count: requests.filter(r => r.workspace_id === ws.id).length,
      colour: ws.colour,
    })).sort((a, b) => b.count - a.count),
  [requests, workspaces]);

  // Chart 4: Priority by workspace
  const priorityData = useMemo(() =>
    workspaces.map(ws => {
      const wsReqs = requests.filter(r => r.workspace_id === ws.id);
      return {
        name: ws.short_name,
        critical: wsReqs.filter(r => r.priority === "critical").length,
        high: wsReqs.filter(r => r.priority === "high").length,
        medium: wsReqs.filter(r => r.priority === "medium").length,
        low: wsReqs.filter(r => r.priority === "low").length,
      };
    }),
  [requests, workspaces]);

  // Chart 5: Source breakdown
  const sourceData = useMemo(() => {
    const counts: Record<string, number> = {};
    requests.forEach(r => { const s = r.source ?? "portal"; counts[s] = (counts[s] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [requests]);

  // Detail table
  const detailTable = useMemo(() => {
    const rows: { workspace: string; group: string; service: string; created: number; resolved: number; open: number }[] = [];
    const groups: Record<string, any> = {};
    requests.forEach(r => {
      const ws = workspaces.find(w => w.id === r.workspace_id)?.short_name ?? "?";
      const grp = r.service?.catalogue_groups?.name ?? "Uncategorised";
      const svc = r.service?.name ?? "—";
      const key = `${ws}|${grp}|${svc}`;
      if (!groups[key]) groups[key] = { workspace: ws, group: grp, service: svc, created: 0, resolved: 0, open: 0 };
      groups[key].created++;
      if (r.resolved_at) groups[key].resolved++;
      if (!r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved) groups[key].open++;
    });
    return Object.values(groups) as typeof rows;
  }, [requests, workspaces]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-1">
          {(["daily", "weekly", "monthly"] as const).map(g => (
            <Button key={g} size="sm" variant={granularity === g ? "default" : "outline"} className="h-6 text-[10px] px-2" onClick={() => setGranularity(g)}>
              {g.charAt(0).toUpperCase() + g.slice(1)}
            </Button>
          ))}
        </div>
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("volume_detail", ["Workspace", "Group", "Service", "Created", "Resolved", "Open"],
            detailTable.map(d => [d.workspace, d.group, d.service, d.created, d.resolved, d.open]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      {/* Chart 1 */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Request Volume Over Time</CardTitle>
          <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => toggleTable("vol")}>{showTableFor.vol ? <BarChart3 className="h-3 w-3" /> : <Table2 className="h-3 w-3" />}</Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {showTableFor.vol ? (
            <div className="overflow-x-auto max-h-64">
              <table className="w-full table-dense text-xs">
                <thead><tr className="border-b"><th className="text-left">Date</th>{workspaces.map(ws => <th key={ws.id} className="text-right">{ws.short_name}</th>)}</tr></thead>
                <tbody>{timeData.map((d, i) => <tr key={i} className="border-b"><td>{d.date}</td>{workspaces.map(ws => <td key={ws.id} className="text-right">{d[ws.short_name]}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : (
            <div className="min-w-[400px]">
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={timeData}>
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
            </div>
          )}
        </CardContent>
      </Card>

      {/* Chart 2 */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Created vs Resolved</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <div className="min-w-[400px]">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={crData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis dataKey="date" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="created" name="Created" fill="hsl(213,66%,32%)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="hsl(152,100%,33%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 3 */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Volume by Workspace</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={wsVolume} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis type="number" tick={{ fontSize: 9 }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={60} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Bar dataKey="count" name="Requests" radius={[0, 4, 4, 0]}>
                  {wsVolume.map((d, i) => <Cell key={i} fill={d.colour} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Chart 4 */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Priority by Workspace</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={priorityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="critical" stackId="a" fill={PRIORITY_COLORS.critical} />
                <Bar dataKey="high" stackId="a" fill={PRIORITY_COLORS.high} />
                <Bar dataKey="medium" stackId="a" fill={PRIORITY_COLORS.medium} />
                <Bar dataKey="low" stackId="a" fill={PRIORITY_COLORS.low} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Chart 5 - Source */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Request Source Breakdown</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={sourceData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                {sourceData.map((_, i) => <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Detail Table */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Detail by Workspace, Group & Service</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Group</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Service</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Created</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Resolved</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Open</th>
              </tr></thead>
              <tbody>
                {detailTable.sort((a, b) => b.created - a.created).slice(0, 50).map((d, i) => (
                  <tr key={i} className="border-b">
                    <td className="text-xs font-medium">{d.workspace}</td>
                    <td className="text-xs text-muted-foreground">{d.group}</td>
                    <td className="text-xs">{d.service}</td>
                    <td className="text-xs text-right">{d.created}</td>
                    <td className="text-xs text-right">{d.resolved}</td>
                    <td className="text-xs text-right">{d.open}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
