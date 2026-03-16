import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateRange } from "./ReportDateRangePicker";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface Props { workspaceId: string | null; dateRange: DateRange; }

export default function CatalogueAnalysisReport({ workspaceId, dateRange }: Props) {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workspaceId) return;
    setLoading(true);
    supabase.from("requests")
      .select("id, created_at, resolved_at, service:service_id(name, catalogue_groups:group_id(name))")
      .eq("workspace_id", workspaceId)
      .gte("created_at", dateRange.from.toISOString())
      .lte("created_at", dateRange.to.toISOString())
      .then(({ data }) => { setRequests(data ?? []); setLoading(false); });
  }, [workspaceId, dateRange]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  const groupCounts: Record<string, number> = {};
  requests.forEach(r => { const g = r.service?.catalogue_groups?.name ?? "Uncategorised"; groupCounts[g] = (groupCounts[g] || 0) + 1; });
  const groupData = Object.entries(groupCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);

  const serviceStats: Record<string, { count: number; totalResMs: number; resolved: number }> = {};
  requests.forEach(r => {
    const s = r.service?.name ?? "Unknown";
    if (!serviceStats[s]) serviceStats[s] = { count: 0, totalResMs: 0, resolved: 0 };
    serviceStats[s].count++;
    if (r.resolved_at) {
      serviceStats[s].resolved++;
      serviceStats[s].totalResMs += new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime();
    }
  });
  const serviceData = Object.entries(serviceStats)
    .map(([name, s]) => ({ name, count: s.count, avgResHrs: s.resolved > 0 ? Math.round(s.totalResMs / s.resolved / 3600000 * 10) / 10 : 0 }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("catalogue_analysis", ["Service", "Volume", "Avg Resolution (hrs)"], serviceData.map(s => [s.name, s.count, s.avgResHrs]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Volume by Catalogue Group</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={groupData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={120} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="count" fill="hsl(213,66%,32%)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Top 10 Services</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">#</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Service</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Volume</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Avg Resolution</th>
              </tr></thead>
              <tbody>
                {serviceData.slice(0, 10).map((s, i) => (
                  <tr key={s.name} className="border-b">
                    <td className="text-xs text-muted-foreground">{i + 1}</td>
                    <td className="text-xs font-medium">{s.name}</td>
                    <td className="text-xs text-right">{s.count}</td>
                    <td className="text-xs text-right">{s.avgResHrs}h</td>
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
