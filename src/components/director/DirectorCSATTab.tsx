import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { exportCSV } from "@/lib/reportExport";
import { Download, Star } from "lucide-react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine } from "recharts";
import { format, eachWeekOfInterval, isSameWeek } from "date-fns";
import type { WorkspaceInfo, DirectorDateRange } from "@/hooks/useDirectorReportData";

interface Props { requests: any[]; workspaces: WorkspaceInfo[]; dateRange: DirectorDateRange; }

export default function DirectorCSATTab({ requests, workspaces, dateRange }: Props) {
  const csatRequests = useMemo(() => requests.filter(r => r.csat_rating), [requests]);

  // Trend over time
  const trendData = useMemo(() => {
    const weeks = eachWeekOfInterval({ start: dateRange.from, end: dateRange.to });
    return weeks.map(w => {
      const row: any = { date: format(w, "dd MMM") };
      workspaces.forEach(ws => {
        const weekReqs = csatRequests.filter(r => r.workspace_id === ws.id && isSameWeek(new Date(r.csat_submitted_at || r.created_at), w));
        row[ws.short_name] = weekReqs.length > 0 ? Math.round(weekReqs.reduce((s, r) => s + r.csat_rating, 0) / weekReqs.length * 10) / 10 : null;
      });
      return row;
    });
  }, [csatRequests, workspaces, dateRange]);

  // Distribution
  const distData = useMemo(() => workspaces.map(ws => {
    const wsReqs = csatRequests.filter(r => r.workspace_id === ws.id);
    return {
      name: ws.short_name,
      "5★": wsReqs.filter(r => r.csat_rating === 5).length,
      "4★": wsReqs.filter(r => r.csat_rating === 4).length,
      "3★": wsReqs.filter(r => r.csat_rating === 3).length,
      "2★": wsReqs.filter(r => r.csat_rating === 2).length,
      "1★": wsReqs.filter(r => r.csat_rating === 1).length,
    };
  }), [csatRequests, workspaces]);

  // Top/bottom services
  const serviceStats = useMemo(() => {
    const byService: Record<string, { name: string; ws: string; sum: number; count: number }> = {};
    csatRequests.forEach(r => {
      const svc = r.service?.name ?? "Unknown";
      const ws = workspaces.find(w => w.id === r.workspace_id)?.short_name ?? "?";
      const key = `${ws}|${svc}`;
      if (!byService[key]) byService[key] = { name: svc, ws, sum: 0, count: 0 };
      byService[key].sum += r.csat_rating;
      byService[key].count++;
    });
    const all = Object.values(byService).filter(s => s.count >= 3).map(s => ({ ...s, avg: Math.round(s.sum / s.count * 10) / 10 }));
    return {
      top: [...all].filter(s => s.avg >= 4).sort((a, b) => b.avg - a.avg).slice(0, 10),
      bottom: [...all].filter(s => s.avg < 3.5).sort((a, b) => a.avg - b.avg).slice(0, 10),
    };
  }, [csatRequests, workspaces]);

  // Summary
  const totalSurveys = csatRequests.length;
  const avgRating = totalSurveys > 0 ? Math.round(csatRequests.reduce((s, r) => s + r.csat_rating, 0) / totalSurveys * 10) / 10 : 0;
  const pct45 = totalSurveys > 0 ? Math.round(csatRequests.filter(r => r.csat_rating >= 4).length / totalSurveys * 100) : 0;
  const pct12 = totalSurveys > 0 ? Math.round(csatRequests.filter(r => r.csat_rating <= 2).length / totalSurveys * 100) : 0;
  const nps = pct45 - pct12; // Simplified NPS-like

  // Verbatim comments
  const comments = useMemo(() =>
    csatRequests.filter(r => r.csat_comment).map(r => ({
      ...r,
      wsName: workspaces.find(w => w.id === r.workspace_id)?.short_name ?? "?",
      serviceName: r.service?.name ?? "—",
    })).sort((a, b) => a.csat_rating - b.csat_rating),
  [csatRequests, workspaces]);

  if (totalSurveys === 0) return (
    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
      <Star className="h-8 w-8 mb-2" />
      <p className="text-sm">No CSAT data available for this period.</p>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() =>
          exportCSV("csat_comments", ["Request#", "Workspace", "Service", "Rating", "Comment", "Date"],
            comments.map(c => [c.request_number, c.wsName, c.serviceName, c.csat_rating, c.csat_comment ?? "", format(new Date(c.csat_submitted_at || c.created_at), "dd MMM yyyy")]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold">{totalSurveys}</p><p className="text-[10px] text-muted-foreground">Surveys</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold">{avgRating}/5 ★</p><p className="text-[10px] text-muted-foreground">Average</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold text-accent">{pct45}%</p><p className="text-[10px] text-muted-foreground">4-5 Stars</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold text-destructive">{pct12}%</p><p className="text-[10px] text-muted-foreground">1-2 Stars</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className={`text-lg font-bold ${nps >= 0 ? "text-accent" : "text-destructive"}`}>{nps > 0 ? "+" : ""}{nps}</p><p className="text-[10px] text-muted-foreground">NPS Equiv</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold">{comments.length}</p><p className="text-[10px] text-muted-foreground">Comments</p></CardContent></Card>
      </div>

      {/* Trend */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">CSAT Trend Over Time</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis dataKey="date" tick={{ fontSize: 9 }} />
              <YAxis tick={{ fontSize: 9 }} domain={[1, 5]} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <ReferenceLine y={4} stroke="hsl(152,100%,33%)" strokeDasharray="3 3" label={{ value: "4.0 target", fontSize: 9 }} />
              {workspaces.map(ws => (
                <Line key={ws.id} type="monotone" dataKey={ws.short_name} stroke={ws.colour} strokeWidth={2} dot={false} connectNulls />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Distribution */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Rating Distribution</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={distData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,89%)" />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} />
              <YAxis tick={{ fontSize: 9 }} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="5★" fill="hsl(152,100%,33%)" />
              <Bar dataKey="4★" fill="hsl(152,60%,50%)" />
              <Bar dataKey="3★" fill="hsl(38,92%,50%)" />
              <Bar dataKey="2★" fill="hsl(25,95%,53%)" />
              <Bar dataKey="1★" fill="hsl(0,84%,60%)" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Top/Bottom services */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-accent">Top Rated Services (≥4.0)</CardTitle></CardHeader>
          <CardContent>
            {serviceStats.top.length === 0 ? <p className="text-[10px] text-muted-foreground">Min 3 responses required</p> : (
              <div className="space-y-1">
                {serviceStats.top.map((s, i) => (
                  <div key={i} className="flex items-center justify-between text-xs py-0.5 border-b last:border-0">
                    <span>{s.ws} — {s.name}</span>
                    <span className="font-medium text-accent">{s.avg} ★ ({s.count})</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-destructive">Lowest Rated Services (&lt;3.5)</CardTitle></CardHeader>
          <CardContent>
            {serviceStats.bottom.length === 0 ? <p className="text-[10px] text-muted-foreground">No low-rated services</p> : (
              <div className="space-y-1">
                {serviceStats.bottom.map((s, i) => (
                  <div key={i} className="flex items-center justify-between text-xs py-0.5 border-b last:border-0">
                    <span>{s.ws} — {s.name}</span>
                    <span className="font-medium text-destructive">{s.avg} ★ ({s.count})</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Verbatim comments */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">CSAT Comments ({comments.length})</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Request</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Rating</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Comment</th>
              </tr></thead>
              <tbody>
                {comments.slice(0, 30).map(c => (
                  <tr key={c.id} className="border-b">
                    <td className="text-xs font-mono">{c.request_number}</td>
                    <td className="text-xs">{c.wsName}</td>
                    <td className="text-xs">{"★".repeat(c.csat_rating)}{"☆".repeat(5 - c.csat_rating)}</td>
                    <td className="text-xs text-muted-foreground max-w-[300px] truncate">{c.csat_comment}</td>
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
