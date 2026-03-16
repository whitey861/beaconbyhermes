import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateRange } from "./ReportDateRangePicker";
import { exportCSV } from "@/lib/reportExport";
import { Download } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from "recharts";
import { format, eachWeekOfInterval, isBefore, isAfter } from "date-fns";

const RATING_COLORS = ["hsl(0,84%,60%)", "hsl(38,92%,50%)", "hsl(38,70%,55%)", "hsl(152,60%,40%)", "hsl(152,100%,33%)"];

interface Props { workspaceId: string | null; dateRange: DateRange; }

export default function CSATReport({ workspaceId, dateRange }: Props) {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workspaceId) return;
    setLoading(true);
    supabase.from("requests")
      .select("id, request_number, csat_rating, csat_comment, csat_submitted_at, requester:requester_id(full_name), assigned_to:assigned_to_id(full_name)")
      .eq("workspace_id", workspaceId)
      .not("csat_rating", "is", null)
      .gte("csat_submitted_at", dateRange.from.toISOString())
      .lte("csat_submitted_at", dateRange.to.toISOString())
      .then(({ data }) => { setRequests(data ?? []); setLoading(false); });
  }, [workspaceId, dateRange]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  const avgRating = requests.length ? Math.round((requests.reduce((s, r) => s + r.csat_rating, 0) / requests.length) * 10) / 10 : 0;

  const distData = [1, 2, 3, 4, 5].map(r => ({
    rating: `${r}★`,
    count: requests.filter(req => req.csat_rating === r).length,
  }));

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("csat", ["Request", "Requester", "Rating", "Comment", "Agent", "Date"],
            requests.map(r => [r.request_number, r.requester?.full_name, r.csat_rating, r.csat_comment ?? "", r.assigned_to?.full_name ?? "", r.csat_submitted_at]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xl font-bold">{avgRating}/5</p>
          <p className="text-xs text-muted-foreground">Average CSAT</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xl font-bold">{requests.length}</p>
          <p className="text-xs text-muted-foreground">Responses</p>
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Rating Distribution</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={distData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis dataKey="rating" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {distData.map((_, i) => <Cell key={i} fill={RATING_COLORS[i]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">CSAT Responses</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Request</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Requester</th>
                <th className="text-center text-xs font-medium text-muted-foreground">Rating</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Comment</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Agent</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Date</th>
              </tr></thead>
              <tbody>
                {requests.slice(0, 20).map(r => (
                  <tr key={r.id} className="border-b">
                    <td className="text-xs font-mono">{r.request_number}</td>
                    <td className="text-xs">{r.requester?.full_name}</td>
                    <td className="text-xs text-center">{"★".repeat(r.csat_rating)}{"☆".repeat(5 - r.csat_rating)}</td>
                    <td className="text-xs truncate max-w-[200px]">{r.csat_comment ?? "—"}</td>
                    <td className="text-xs">{r.assigned_to?.full_name ?? "—"}</td>
                    <td className="text-xs">{r.csat_submitted_at ? format(new Date(r.csat_submitted_at), "dd MMM yyyy") : ""}</td>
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
