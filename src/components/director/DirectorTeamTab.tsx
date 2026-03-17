import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend, Treemap } from "recharts";
import type { WorkspaceInfo, DirectorDateRange } from "@/hooks/useDirectorReportData";

interface Props { requests: any[]; workspaces: WorkspaceInfo[]; dateRange: DirectorDateRange; }

export default function DirectorTeamTab({ requests, workspaces }: Props) {
  const agentData = useMemo(() => {
    const byAgent: Record<string, { name: string; wsName: string; wsColour: string; assigned: number; resolved: number; totalResMs: number; breaches: number; csatSum: number; csatCount: number; openCount: number }> = {};
    requests.forEach(r => {
      const aid = r.assigned_to_id;
      if (!aid) return;
      const ws = workspaces.find(w => w.id === r.workspace_id);
      if (!byAgent[aid]) byAgent[aid] = { name: r.assigned_to?.full_name ?? "Unknown", wsName: ws?.short_name ?? "?", wsColour: ws?.colour ?? "#888", assigned: 0, resolved: 0, totalResMs: 0, breaches: 0, csatSum: 0, csatCount: 0, openCount: 0 };
      byAgent[aid].assigned++;
      if (r.resolved_at) {
        byAgent[aid].resolved++;
        byAgent[aid].totalResMs += new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime();
      }
      if (!r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved) byAgent[aid].openCount++;
      if (r.sla_resolution_breached) byAgent[aid].breaches++;
      if (r.csat_rating) { byAgent[aid].csatSum += r.csat_rating; byAgent[aid].csatCount++; }
    });
    return Object.entries(byAgent).map(([id, a]) => ({
      id, ...a,
      avgResHrs: a.resolved > 0 ? Math.round(a.totalResMs / a.resolved / 3600000 * 10) / 10 : 0,
      slaCompliance: a.assigned > 0 ? Math.round((a.assigned - a.breaches) / a.assigned * 100) : 100,
      avgCsat: a.csatCount > 0 ? Math.round(a.csatSum / a.csatCount * 10) / 10 : null,
    }));
  }, [requests, workspaces]);

  const teamData = useMemo(() => {
    const byTeam: Record<string, { name: string; wsName: string; open: number; resolved: number; slaOk: number; total: number; csatSum: number; csatCount: number }> = {};
    requests.forEach(r => {
      const team = r.assigned_team?.name ?? "Unassigned";
      const ws = workspaces.find(w => w.id === r.workspace_id);
      const key = `${ws?.short_name}|${team}`;
      if (!byTeam[key]) byTeam[key] = { name: team, wsName: ws?.short_name ?? "?", open: 0, resolved: 0, slaOk: 0, total: 0, csatSum: 0, csatCount: 0 };
      byTeam[key].total++;
      if (r.resolved_at) byTeam[key].resolved++;
      if (!r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved) byTeam[key].open++;
      if (!r.sla_resolution_breached) byTeam[key].slaOk++;
      if (r.csat_rating) { byTeam[key].csatSum += r.csat_rating; byTeam[key].csatCount++; }
    });
    return Object.values(byTeam).map(t => ({
      ...t,
      slaCompliance: t.total > 0 ? Math.round(t.slaOk / t.total * 100) : 100,
      avgCsat: t.csatCount > 0 ? Math.round(t.csatSum / t.csatCount * 10) / 10 : null,
    }));
  }, [requests, workspaces]);

  const sortedByResolved = [...agentData].sort((a, b) => b.resolved - a.resolved);
  const sortedByTime = [...agentData].filter(a => a.resolved > 0).sort((a, b) => a.avgResHrs - b.avgResHrs);

  // Workload treemap
  const treemapData = agentData.filter(a => a.openCount > 0).map(a => ({
    name: `${a.name} (${a.openCount})`,
    size: a.openCount,
    fill: a.wsColour,
  }));

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("agent_performance", ["Agent", "Workspace", "Assigned", "Resolved", "Avg Res (hrs)", "SLA%", "Breaches", "CSAT"],
            agentData.map(a => [a.name, a.wsName, a.assigned, a.resolved, a.avgResHrs, a.slaCompliance, a.breaches, a.avgCsat ?? "N/A"]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      {/* Team Summary */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Team Summary</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Team</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Open</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Resolved</th>
                <th className="text-right text-xs font-medium text-muted-foreground">SLA%</th>
                <th className="text-right text-xs font-medium text-muted-foreground">CSAT</th>
              </tr></thead>
              <tbody>
                {teamData.sort((a, b) => b.total - a.total).map((t, i) => (
                  <tr key={i} className="border-b">
                    <td className="text-xs font-medium">{t.name}</td>
                    <td className="text-xs text-muted-foreground">{t.wsName}</td>
                    <td className="text-xs text-right">{t.open}</td>
                    <td className="text-xs text-right">{t.resolved}</td>
                    <td className="text-xs text-right">{t.slaCompliance}%</td>
                    <td className="text-xs text-right">{t.avgCsat ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Chart 1: Resolved per agent */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Requests Resolved per Agent</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={Math.max(200, sortedByResolved.length * 28)}>
            <BarChart data={sortedByResolved.slice(0, 20)} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis type="number" tick={{ fontSize: 9 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={100} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              <Bar dataKey="resolved" name="Resolved" radius={[0, 4, 4, 0]}>
                {sortedByResolved.slice(0, 20).map((a, i) => <Cell key={i} fill={a.wsColour} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Chart 2: Avg resolution time */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Avg Resolution Time per Agent</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={Math.max(200, sortedByTime.length * 28)}>
            <BarChart data={sortedByTime.slice(0, 20)} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis type="number" tick={{ fontSize: 9 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={100} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              <Bar dataKey="avgResHrs" name="Avg Hrs" fill="hsl(213,66%,32%)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Agent Table */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Agent Performance Table</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Agent</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Assigned</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Resolved</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Avg Hrs</th>
                <th className="text-right text-xs font-medium text-muted-foreground">SLA%</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Breaches</th>
                <th className="text-right text-xs font-medium text-muted-foreground">CSAT</th>
              </tr></thead>
              <tbody>
                {agentData.sort((a, b) => b.resolved - a.resolved).map(a => (
                  <tr key={a.id} className="border-b">
                    <td className="text-xs font-medium">{a.name}</td>
                    <td className="text-xs text-muted-foreground">{a.wsName}</td>
                    <td className="text-xs text-right">{a.assigned}</td>
                    <td className="text-xs text-right">{a.resolved}</td>
                    <td className="text-xs text-right">{a.avgResHrs}h</td>
                    <td className="text-xs text-right">{a.slaCompliance}%</td>
                    <td className="text-xs text-right">{a.breaches}</td>
                    <td className="text-xs text-right">{a.avgCsat ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Workload distribution */}
      {treemapData.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Current Workload Distribution</CardTitle></CardHeader>
          <CardContent>
            <p className="text-[10px] text-muted-foreground mb-2">Size = open requests assigned. Colour = workspace.</p>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {treemapData.sort((a, b) => b.size - a.size).map((d, i) => (
                <div key={i} className="rounded-md p-2 text-center" style={{ backgroundColor: `${d.fill}20`, borderLeft: `3px solid ${d.fill}` }}>
                  <p className="text-xs font-medium">{d.name}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
