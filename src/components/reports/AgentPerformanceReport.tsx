import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateRange } from "./ReportDateRangePicker";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const COLORS = ["hsl(213,66%,32%)", "hsl(152,100%,33%)", "hsl(38,92%,50%)"];

interface Props { workspaceId: string | null; dateRange: DateRange; }

export default function AgentPerformanceReport({ workspaceId, dateRange }: Props) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workspaceId) return;
    setLoading(true);

    Promise.all([
      supabase.from("requests")
        .select("id, assigned_to_id, resolved_at, created_at, sla_response_breached, sla_resolution_breached, csat_rating, assigned_to:profiles!requests_assigned_to_id_fkey(full_name)")
        .eq("workspace_id", workspaceId)
        .gte("created_at", dateRange.from.toISOString())
        .lte("created_at", dateRange.to.toISOString())
        .not("assigned_to_id", "is", null),
    ]).then(([reqRes]) => {
      const requests = reqRes.data ?? [];
      const byAgent: Record<string, { name: string; assigned: number; resolved: number; totalResMs: number; breaches: number; csatSum: number; csatCount: number }> = {};

      requests.forEach(r => {
        const aid = r.assigned_to_id;
        if (!aid) return;
        if (!byAgent[aid]) byAgent[aid] = { name: r.assigned_to?.full_name ?? "Unknown", assigned: 0, resolved: 0, totalResMs: 0, breaches: 0, csatSum: 0, csatCount: 0 };
        byAgent[aid].assigned++;
        if (r.resolved_at) {
          byAgent[aid].resolved++;
          byAgent[aid].totalResMs += new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime();
        }
        if (r.sla_response_breached || r.sla_resolution_breached) byAgent[aid].breaches++;
        if (r.csat_rating) { byAgent[aid].csatSum += r.csat_rating; byAgent[aid].csatCount++; }
      });

      setData(Object.values(byAgent).map(a => ({
        ...a,
        avgResHrs: a.resolved > 0 ? Math.round(a.totalResMs / a.resolved / 3600000 * 10) / 10 : 0,
        avgCsat: a.csatCount > 0 ? Math.round(a.csatSum / a.csatCount * 10) / 10 : null,
      })));
      setLoading(false);
    });
  }, [workspaceId, dateRange]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("agent_performance", ["Agent", "Assigned", "Resolved", "Avg Resolution (hrs)", "Breaches", "CSAT"],
            data.map(a => [a.name, a.assigned, a.resolved, a.avgResHrs, a.breaches, a.avgCsat ?? "N/A"]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Requests per Agent</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <div className="min-w-[350px]">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="assigned" name="Assigned" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill={COLORS[1]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Agent Performance Table</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Agent</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Assigned</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Resolved</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Avg Res (hrs)</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Breaches</th>
                <th className="text-right text-xs font-medium text-muted-foreground">CSAT</th>
              </tr></thead>
              <tbody>
                {data.map((a, i) => (
                  <tr key={i} className="border-b">
                    <td className="text-xs font-medium">{a.name}</td>
                    <td className="text-xs text-right">{a.assigned}</td>
                    <td className="text-xs text-right">{a.resolved}</td>
                    <td className="text-xs text-right">{a.avgResHrs}h</td>
                    <td className="text-xs text-right">{a.breaches}</td>
                    <td className="text-xs text-right">{a.avgCsat ?? "—"}</td>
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
