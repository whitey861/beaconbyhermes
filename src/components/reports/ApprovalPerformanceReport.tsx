import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DateRange } from "./ReportDateRangePicker";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const COLORS = { approved: "hsl(152,100%,33%)", rejected: "hsl(0,84%,60%)", pending: "hsl(38,92%,50%)" };

interface Props { workspaceId: string | null; dateRange: DateRange; }

export default function ApprovalPerformanceReport({ workspaceId, dateRange }: Props) {
  const [approvals, setApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workspaceId) return;
    setLoading(true);
    supabase.from("approval_instances")
      .select("id, status, created_at, decided_at, approver:approver_id(full_name), request:request_id(request_number, workspace_id)")
      .gte("created_at", dateRange.from.toISOString())
      .lte("created_at", dateRange.to.toISOString())
      .then(({ data }) => {
        const filtered = (data ?? []).filter((a: any) => a.request?.workspace_id === workspaceId);
        setApprovals(filtered);
        setLoading(false);
      });
  }, [workspaceId, dateRange]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  const approved = approvals.filter(a => a.status === "approved").length;
  const rejected = approvals.filter(a => a.status === "rejected").length;
  const pending = approvals.filter(a => a.status === "pending").length;

  const decidedApprovals = approvals.filter(a => a.decided_at);
  const avgDecisionMs = decidedApprovals.length > 0
    ? decidedApprovals.reduce((s, a) => s + (new Date(a.decided_at).getTime() - new Date(a.created_at).getTime()), 0) / decidedApprovals.length
    : 0;
  const avgDecisionHrs = Math.round(avgDecisionMs / 3600000 * 10) / 10;

  const pieData = [
    { name: "Approved", value: approved },
    { name: "Rejected", value: rejected },
    { name: "Pending", value: pending },
  ].filter(d => d.value > 0);

  const now = Date.now();

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("approvals", ["Request", "Approver", "Status", "Created", "Decided"],
            approvals.map(a => [a.request?.request_number, a.approver?.full_name, a.status, a.created_at, a.decided_at ?? ""]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{approvals.length}</p><p className="text-xs text-muted-foreground">Total</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-accent">{approved}</p><p className="text-xs text-muted-foreground">Approved</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-destructive">{rejected}</p><p className="text-xs text-muted-foreground">Rejected</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{avgDecisionHrs}h</p><p className="text-xs text-muted-foreground">Avg Decision Time</p></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Approval Rate</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {pieData.map((d) => <Cell key={d.name} fill={(COLORS as any)[d.name.toLowerCase()]} />)}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Pending Approvals ({pending})</CardTitle></CardHeader>
          <CardContent>
            {pending === 0 ? <p className="text-xs text-muted-foreground">No pending approvals</p> : (
              <div className="space-y-1">
                {approvals.filter(a => a.status === "pending").slice(0, 10).map(a => (
                  <div key={a.id} className="flex items-center justify-between text-xs border-b pb-1">
                    <span className="font-mono">{a.request?.request_number}</span>
                    <span>{a.approver?.full_name}</span>
                    <span className="text-muted-foreground">{Math.round((now - new Date(a.created_at).getTime()) / 86400000)}d ago</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
