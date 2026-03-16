import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DateRange } from "./ReportDateRangePicker";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

const BUCKETS = [
  { label: "<1d", maxHours: 24 },
  { label: "1-3d", maxHours: 72 },
  { label: "3-7d", maxHours: 168 },
  { label: "7-14d", maxHours: 336 },
  { label: ">14d", maxHours: Infinity },
];
const BUCKET_COLORS = ["hsl(152,100%,33%)", "hsl(213,66%,32%)", "hsl(38,92%,50%)", "hsl(263,84%,52%)", "hsl(0,84%,60%)"];

interface Props { workspaceId: string | null; dateRange: DateRange; }

export default function BacklogAgingReport({ workspaceId, dateRange }: Props) {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workspaceId) return;
    setLoading(true);
    supabase.from("requests")
      .select("id, request_number, title, priority, created_at, assigned_to:assigned_to_id(full_name), workflow_statuses:status_id(is_closed, is_resolved)")
      .eq("workspace_id", workspaceId)
      .then(({ data }) => {
        const open = (data ?? []).filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved);
        setRequests(open);
        setLoading(false);
      });
  }, [workspaceId, dateRange]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  const now = Date.now();
  const bucketData = BUCKETS.map((b, i) => {
    const prev = i > 0 ? BUCKETS[i - 1].maxHours : 0;
    const count = requests.filter(r => {
      const hrs = (now - new Date(r.created_at).getTime()) / 3600000;
      return hrs >= prev && hrs < b.maxHours;
    }).length;
    return { label: b.label, count };
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("backlog_aging", ["Request", "Title", "Priority", "Age (days)", "Assigned To"],
            requests.map(r => [r.request_number, r.title, r.priority, Math.round((now - new Date(r.created_at).getTime()) / 86400000), r.assigned_to?.full_name ?? ""]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      <Card>
        <CardContent className="p-4 text-center">
          <p className="text-2xl font-bold">{requests.length}</p>
          <p className="text-xs text-muted-foreground">Open Requests</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Open Requests by Age</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={bucketData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {bucketData.map((_, i) => <Cell key={i} fill={BUCKET_COLORS[i]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Open Requests Detail</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Request</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Title</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Priority</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Age</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Assigned</th>
              </tr></thead>
              <tbody>
                {requests.slice(0, 20).map(r => (
                  <tr key={r.id} className="border-b">
                    <td className="text-xs font-mono">{r.request_number}</td>
                    <td className="text-xs truncate max-w-[200px]">{r.title}</td>
                    <td><Badge variant="outline" className="text-[10px] capitalize">{r.priority}</Badge></td>
                    <td className="text-xs text-right">{Math.round((now - new Date(r.created_at).getTime()) / 86400000)}d</td>
                    <td className="text-xs">{r.assigned_to?.full_name ?? "—"}</td>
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
