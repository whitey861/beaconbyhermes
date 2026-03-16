import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DateRange } from "./ReportDateRangePicker";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LineChart, Line } from "recharts";
import { format, eachWeekOfInterval } from "date-fns";

const COLORS = { response: "hsl(213,66%,32%)", resolution: "hsl(152,100%,33%)" };
const PRIORITIES = ["critical", "high", "medium", "low"];

interface Props { workspaceId: string | null; dateRange: DateRange; }

export default function SLAComplianceReport({ workspaceId, dateRange }: Props) {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workspaceId) return;
    setLoading(true);
    supabase.from("requests")
      .select("id, request_number, priority, response_due_at, resolution_due_at, first_responded_at, resolved_at, sla_response_breached, sla_resolution_breached, created_at, assigned_to:assigned_to_id(full_name)")
      .eq("workspace_id", workspaceId)
      .gte("created_at", dateRange.from.toISOString())
      .lte("created_at", dateRange.to.toISOString())
      .then(({ data }) => { setRequests(data ?? []); setLoading(false); });
  }, [workspaceId, dateRange]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  const complianceByPriority = PRIORITIES.map(p => {
    const filtered = requests.filter(r => r.priority === p);
    const total = filtered.length || 1;
    return {
      priority: p.charAt(0).toUpperCase() + p.slice(1),
      responseCompliance: Math.round(((filtered.filter(r => !r.sla_response_breached).length) / total) * 100),
      resolutionCompliance: Math.round(((filtered.filter(r => !r.sla_resolution_breached).length) / total) * 100),
    };
  });

  const breaches = requests.filter(r => r.sla_response_breached || r.sla_resolution_breached);

  const overallResponse = requests.length ? Math.round((requests.filter(r => !r.sla_response_breached).length / requests.length) * 100) : 100;
  const overallResolution = requests.length ? Math.round((requests.filter(r => !r.sla_resolution_breached).length / requests.length) * 100) : 100;

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("sla_breaches", ["Request", "Priority", "Response Due", "Resolution Due", "Assigned To"],
            breaches.map(b => [b.request_number, b.priority, b.response_due_at ?? "", b.resolution_due_at ?? "", b.assigned_to?.full_name ?? ""]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xl font-bold">{overallResponse}%</p>
          <p className="text-xs text-muted-foreground">Response SLA Compliance</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xl font-bold">{overallResolution}%</p>
          <p className="text-xs text-muted-foreground">Resolution SLA Compliance</p>
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Compliance by Priority</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={complianceByPriority}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis dataKey="priority" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="responseCompliance" name="Response %" fill={COLORS.response} radius={[4, 4, 0, 0]} />
              <Bar dataKey="resolutionCompliance" name="Resolution %" fill={COLORS.resolution} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">SLA Breaches ({breaches.length})</CardTitle></CardHeader>
        <CardContent>
          {breaches.length === 0 ? <p className="text-xs text-muted-foreground">No breaches — great job!</p> : (
            <div className="overflow-x-auto">
              <table className="w-full table-dense">
                <thead><tr className="border-b">
                  <th className="text-left text-xs font-medium text-muted-foreground">Request</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Priority</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Type</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Assigned To</th>
                </tr></thead>
                <tbody>
                  {breaches.slice(0, 20).map(b => (
                    <tr key={b.id} className="border-b">
                      <td className="text-xs font-mono">{b.request_number}</td>
                      <td><Badge variant="outline" className="text-[10px] capitalize">{b.priority}</Badge></td>
                      <td className="text-xs">
                        {b.sla_response_breached && <Badge variant="destructive" className="text-[9px] mr-1">Response</Badge>}
                        {b.sla_resolution_breached && <Badge variant="destructive" className="text-[9px]">Resolution</Badge>}
                      </td>
                      <td className="text-xs">{b.assigned_to?.full_name ?? "Unassigned"}</td>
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
