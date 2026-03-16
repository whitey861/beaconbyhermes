import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateRange } from "./ReportDateRangePicker";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { format, eachDayOfInterval, isSameDay } from "date-fns";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, Legend } from "recharts";

const COLORS = ["hsl(213,66%,32%)", "hsl(152,100%,33%)", "hsl(38,92%,50%)", "hsl(263,84%,52%)", "hsl(0,84%,60%)"];

interface Props { workspaceId: string | null; dateRange: DateRange; }

export default function RequestVolumeReport({ workspaceId, dateRange }: Props) {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workspaceId) return;
    setLoading(true);
    supabase.from("requests")
      .select("id, created_at, resolved_at, closed_at, source, service:service_id(name, catalogue_groups:group_id(name))")
      .eq("workspace_id", workspaceId)
      .gte("created_at", dateRange.from.toISOString())
      .lte("created_at", dateRange.to.toISOString())
      .then(({ data }) => {
        setRequests(data ?? []);
        setLoading(false);
      });
  }, [workspaceId, dateRange]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  const days = eachDayOfInterval({ start: dateRange.from, end: dateRange.to });
  const lineData = days.map(d => ({
    date: format(d, "dd MMM"),
    created: requests.filter(r => isSameDay(new Date(r.created_at), d)).length,
    resolved: requests.filter(r => r.resolved_at && isSameDay(new Date(r.resolved_at), d)).length,
    closed: requests.filter(r => r.closed_at && isSameDay(new Date(r.closed_at), d)).length,
  }));

  const groupCounts: Record<string, number> = {};
  requests.forEach(r => {
    const g = r.service?.catalogue_groups?.name ?? "Uncategorised";
    groupCounts[g] = (groupCounts[g] || 0) + 1;
  });
  const barData = Object.entries(groupCounts).map(([name, count]) => ({ name, count }));

  const sourceCounts: Record<string, number> = {};
  requests.forEach(r => { const s = r.source ?? "portal"; sourceCounts[s] = (sourceCounts[s] || 0) + 1; });
  const pieData = Object.entries(sourceCounts).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("request_volume", ["Date", "Created", "Resolved", "Closed"], lineData.map(d => [d.date, d.created, d.resolved, d.closed]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{requests.length}</p><p className="text-xs text-muted-foreground">Created</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{requests.filter(r => r.resolved_at).length}</p><p className="text-xs text-muted-foreground">Resolved</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{requests.filter(r => r.closed_at).length}</p><p className="text-xs text-muted-foreground">Closed</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Volume Over Time</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={lineData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="created" stroke={COLORS[0]} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="resolved" stroke={COLORS[1]} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="closed" stroke={COLORS[2]} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">By Catalogue Group</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={barData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={120} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="count" fill={COLORS[0]} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">By Source</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
