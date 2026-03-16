import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateRange } from "./ReportDateRangePicker";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface Props { dateRange: DateRange; }

export default function CrossWorkspaceReport({ dateRange }: Props) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      supabase.from("workspaces").select("id, name, short_name, colour"),
      supabase.from("requests")
        .select("id, workspace_id, resolved_at, closed_at, sla_response_breached, sla_resolution_breached, csat_rating, workflow_statuses:status_id(is_closed, is_resolved)")
        .gte("created_at", dateRange.from.toISOString())
        .lte("created_at", dateRange.to.toISOString()),
    ]).then(([wsRes, reqRes]) => {
      const workspaces = wsRes.data ?? [];
      const requests = reqRes.data ?? [];

      const result = workspaces.map(ws => {
        const wsReqs = requests.filter(r => r.workspace_id === ws.id);
        const total = wsReqs.length;
        const open = wsReqs.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved).length;
        const resolved = wsReqs.filter(r => r.resolved_at).length;
        const slaOk = total > 0 ? Math.round((wsReqs.filter(r => !r.sla_resolution_breached).length / total) * 100) : 100;
        const csatReqs = wsReqs.filter(r => r.csat_rating);
        const avgCsat = csatReqs.length > 0 ? Math.round((csatReqs.reduce((s, r) => s + r.csat_rating, 0) / csatReqs.length) * 10) / 10 : null;
        return { name: ws.short_name, colour: ws.colour, total, open, resolved, slaCompliance: slaOk, avgCsat };
      });
      setData(result);
      setLoading(false);
    });
  }, [dateRange]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("cross_workspace", ["Workspace", "Total", "Open", "Resolved", "SLA %", "CSAT"],
            data.map(d => [d.name, d.total, d.open, d.resolved, d.slaCompliance, d.avgCsat ?? "N/A"]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Volume per Workspace</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="total" name="Total" fill="hsl(213,66%,32%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="resolved" name="Resolved" fill="hsl(152,100%,33%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="open" name="Open" fill="hsl(38,92%,50%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Workspace Summary</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Open</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Resolved</th>
                <th className="text-right text-xs font-medium text-muted-foreground">SLA %</th>
                <th className="text-right text-xs font-medium text-muted-foreground">CSAT</th>
              </tr></thead>
              <tbody>
                {data.map(d => (
                  <tr key={d.name} className="border-b">
                    <td className="text-xs font-medium">{d.name}</td>
                    <td className="text-xs text-right">{d.open}</td>
                    <td className="text-xs text-right">{d.resolved}</td>
                    <td className="text-xs text-right">{d.slaCompliance}%</td>
                    <td className="text-xs text-right">{d.avgCsat ?? "—"}</td>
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
