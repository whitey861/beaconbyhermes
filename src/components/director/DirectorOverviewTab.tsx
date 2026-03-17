import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { TrendingUp, TrendingDown, Minus, AlertTriangle, Clock, CheckCircle } from "lucide-react";
import { BarChart, Bar, ResponsiveContainer } from "recharts";
import { format, subDays, isSameDay, eachDayOfInterval, differenceInDays, differenceInHours } from "date-fns";
import type { WorkspaceInfo, DirectorDateRange } from "@/hooks/useDirectorReportData";

interface Props {
  requests: any[];
  priorRequests: any[];
  workspaces: WorkspaceInfo[];
  approvals: any[];
  dateRange: DirectorDateRange;
  comparePrior: boolean;
  loading: boolean;
  onNavigate: (tab: string) => void;
}

function TrendArrow({ current, prior }: { current: number; prior: number }) {
  if (current > prior) return <TrendingUp className="h-3 w-3 text-accent" />;
  if (current < prior) return <TrendingDown className="h-3 w-3 text-destructive" />;
  return <Minus className="h-3 w-3 text-muted-foreground" />;
}

function slaColor(pct: number) {
  if (pct >= 90) return "text-accent";
  if (pct >= 75) return "text-warning";
  return "text-destructive";
}

function csatColor(avg: number) {
  if (avg >= 4) return "text-accent";
  if (avg >= 3) return "text-warning";
  return "text-destructive";
}

export default function DirectorOverviewTab({ requests, priorRequests, workspaces, approvals, dateRange, comparePrior, loading, onNavigate }: Props) {
  const stats = useMemo(() => {
    const total = requests.length;
    const resolved = requests.filter(r => r.resolved_at).length;
    const open = requests.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved).length;
    const slaTotal = requests.filter(r => r.resolution_due_at).length;
    const slaOk = slaTotal > 0 ? Math.round(requests.filter(r => !r.sla_resolution_breached).length / slaTotal * 100) : 100;
    const resolvedReqs = requests.filter(r => r.resolved_at);
    const avgResHrs = resolvedReqs.length > 0
      ? Math.round(resolvedReqs.reduce((s, r) => s + (new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime()), 0) / resolvedReqs.length / 3600000 * 10) / 10
      : 0;
    const csatReqs = requests.filter(r => r.csat_rating);
    const avgCsat = csatReqs.length > 0 ? Math.round(csatReqs.reduce((s, r) => s + r.csat_rating, 0) / csatReqs.length * 10) / 10 : 0;

    // Prior period
    const pTotal = priorRequests.length;
    const pResolved = priorRequests.filter(r => r.resolved_at).length;
    const pOpen = priorRequests.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved).length;
    const pSlaTotal = priorRequests.length;
    const pSlaOk = pSlaTotal > 0 ? Math.round(priorRequests.filter(r => !r.sla_resolution_breached).length / pSlaTotal * 100) : 100;
    const pCsatReqs = priorRequests.filter(r => r.csat_rating);
    const pAvgCsat = pCsatReqs.length > 0 ? Math.round(pCsatReqs.reduce((s, r) => s + r.csat_rating, 0) / pCsatReqs.length * 10) / 10 : 0;

    return { total, resolved, open, slaOk, avgResHrs, avgCsat, pTotal, pResolved, pOpen, pSlaOk, pAvgCsat };
  }, [requests, priorRequests]);

  // Workspace cards
  const wsCards = useMemo(() => workspaces.map(ws => {
    const wsReqs = requests.filter(r => r.workspace_id === ws.id);
    const open = wsReqs.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved).length;
    const resolved = wsReqs.filter(r => r.resolved_at).length;
    const slaTotal = wsReqs.filter(r => r.resolution_due_at).length;
    const sla = slaTotal > 0 ? Math.round(wsReqs.filter(r => !r.sla_resolution_breached).length / slaTotal * 100) : 100;
    const csatReqs = wsReqs.filter(r => r.csat_rating);
    const avgCsat = csatReqs.length > 0 ? Math.round(csatReqs.reduce((s, r) => s + r.csat_rating, 0) / csatReqs.length * 10) / 10 : 0;

    // Last 7 days mini chart
    const last7 = eachDayOfInterval({ start: subDays(dateRange.to, 6), end: dateRange.to });
    const miniData = last7.map(d => ({
      v: wsReqs.filter(r => isSameDay(new Date(r.created_at), d)).length,
    }));

    return { ws, open, resolved, sla, avgCsat, miniData, total: wsReqs.length };
  }), [requests, workspaces, dateRange]);

  // Attention items
  const breaches7d = useMemo(() => {
    const cutoff = subDays(new Date(), 7);
    return requests.filter(r =>
      (r.sla_resolution_breached || r.sla_response_breached) &&
      new Date(r.created_at) >= cutoff
    ).slice(0, 10);
  }, [requests]);

  const longRunning = useMemo(() =>
    requests.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved && differenceInDays(new Date(), new Date(r.created_at)) > 14)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .slice(0, 10),
  [requests]);

  const pendingApprovals = useMemo(() =>
    approvals.filter(a => a.status === "pending")
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .slice(0, 10),
  [approvals]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  const kpis: { label: string; value: string | number; prior: number; color: string; raw?: number }[] = [
    { label: "Total Requests", value: stats.total, prior: stats.pTotal, color: "" },
    { label: "Resolved", value: stats.resolved, prior: stats.pResolved, color: stats.resolved > stats.total ? "text-accent" : "" },
    { label: "Open Backlog", value: stats.open, prior: stats.pOpen, color: stats.open > stats.pOpen ? "text-destructive" : "" },
    { label: "SLA Compliance", value: `${stats.slaOk}%`, prior: stats.pSlaOk, color: slaColor(stats.slaOk), raw: stats.slaOk },
    { label: "Avg Resolution", value: `${stats.avgResHrs}h`, prior: 0, color: "" },
    { label: "Avg CSAT", value: stats.avgCsat > 0 ? `${stats.avgCsat}/5` : "—", prior: stats.pAvgCsat, color: stats.avgCsat > 0 ? csatColor(stats.avgCsat) : "", raw: stats.avgCsat },
  ];

  const wsForReq = (wsId: string) => workspaces.find(w => w.id === wsId);

  return (
    <div className="space-y-4">
      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map(kpi => (
          <Card key={kpi.label}>
            <CardContent className="p-3 text-center">
              <p className={`text-xl font-bold ${kpi.color}`}>{kpi.value}</p>
              <p className="text-[10px] text-muted-foreground">{kpi.label}</p>
              {comparePrior && typeof kpi.prior === "number" && kpi.prior > 0 && (
                <div className="flex items-center justify-center gap-1 mt-0.5">
                  <TrendArrow current={typeof kpi.raw === "number" ? kpi.raw : (typeof kpi.value === "number" ? kpi.value : 0)} prior={kpi.prior} />
                  <span className="text-[9px] text-muted-foreground">vs {kpi.prior}</span>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Workspace Health Grid */}
      <div>
        <h2 className="text-sm font-semibold mb-2">Workspace Health</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          {wsCards.map(({ ws, open, resolved, sla, avgCsat, miniData, total }) => (
            <Card key={ws.id} className="overflow-hidden">
              <div className="h-1" style={{ backgroundColor: ws.colour }} />
              <CardContent className="p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">{ws.short_name}</span>
                  <Badge variant="outline" className="text-[9px]">{total} total</Badge>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold">{open}</span>
                  <span className="text-[10px] text-muted-foreground">open</span>
                </div>
                <div className="text-[10px] text-muted-foreground">Resolved: {resolved}</div>
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-muted-foreground">SLA</span>
                    <span className={`text-[10px] font-medium ${slaColor(sla)}`}>{sla}%</span>
                  </div>
                  <Progress value={sla} className="h-1.5" />
                </div>
                <div className="text-[10px] text-muted-foreground">CSAT: {avgCsat > 0 ? `${avgCsat} ★` : "—"}</div>
                <div className="h-8">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={miniData}>
                      <Bar dataKey="v" fill={ws.colour} radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <Button variant="ghost" size="sm" className="w-full h-6 text-[10px]" onClick={() => onNavigate("volume")}>View Detail →</Button>
              </CardContent>
            </Card>
          ))}
          {wsCards.length === 0 && <p className="text-xs text-muted-foreground col-span-full py-4">No workspaces found.</p>}
        </div>
      </div>

      {/* Attention Required */}
      <div>
        <h2 className="text-sm font-semibold mb-2 flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" style={{ color: "#D97706" }} /> Attention Required</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* SLA Breaches */}
          <Card>
            <CardHeader className="pb-1 pt-3 px-3"><CardTitle className="text-xs text-destructive">SLA Breaches (7d)</CardTitle></CardHeader>
            <CardContent className="px-3 pb-3">
              {breaches7d.length === 0 ? <p className="text-[10px] text-muted-foreground py-2">No breaches 🎉</p> : (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {breaches7d.map(r => (
                    <div key={r.id} className="flex items-center gap-1.5 text-[10px] py-0.5 border-b last:border-0">
                      <div className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: wsForReq(r.workspace_id)?.colour }} />
                      <span className="font-mono">{r.request_number}</span>
                      <span className="truncate flex-1 text-muted-foreground">{r.title}</span>
                      <Badge variant="outline" className="text-[8px] capitalize">{r.priority}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Long-running */}
          <Card>
            <CardHeader className="pb-1 pt-3 px-3"><CardTitle className="text-xs" style={{ color: "#D97706" }}>Long-running (&gt;14d)</CardTitle></CardHeader>
            <CardContent className="px-3 pb-3">
              {longRunning.length === 0 ? <p className="text-[10px] text-muted-foreground py-2">None</p> : (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {longRunning.map(r => (
                    <div key={r.id} className="flex items-center gap-1.5 text-[10px] py-0.5 border-b last:border-0">
                      <div className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: wsForReq(r.workspace_id)?.colour }} />
                      <span className="font-mono">{r.request_number}</span>
                      <span className="truncate flex-1 text-muted-foreground">{r.title}</span>
                      <span className="text-destructive font-medium">{differenceInDays(new Date(), new Date(r.created_at))}d</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pending Approvals */}
          <Card>
            <CardHeader className="pb-1 pt-3 px-3"><CardTitle className="text-xs text-primary">Pending Approvals</CardTitle></CardHeader>
            <CardContent className="px-3 pb-3">
              {pendingApprovals.length === 0 ? <p className="text-[10px] text-muted-foreground py-2">None pending</p> : (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {pendingApprovals.map(a => (
                    <div key={a.id} className="flex items-center gap-1.5 text-[10px] py-0.5 border-b last:border-0">
                      <Clock className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                      <span className="font-mono">{a.request?.request_number}</span>
                      <span className="truncate flex-1 text-muted-foreground">{a.approver?.full_name}</span>
                      <span className="text-muted-foreground">{differenceInDays(new Date(), new Date(a.created_at))}d</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Activity Feed */}
      <Card>
        <CardHeader className="pb-1"><CardTitle className="text-xs">Recent Activity (48h)</CardTitle></CardHeader>
        <CardContent>
          {(() => {
            const cutoff = subDays(new Date(), 2);
            const events: { time: Date; ws?: WorkspaceInfo; text: string; reqId?: string }[] = [];
            requests.forEach(r => {
              const created = new Date(r.created_at);
              if (created >= cutoff && (r.priority === "critical" || r.priority === "high")) {
                events.push({ time: created, ws: wsForReq(r.workspace_id), text: `New ${r.priority} request ${r.request_number}: ${r.title}`, reqId: r.id });
              }
              if (r.sla_resolution_breached && r.resolution_due_at && new Date(r.resolution_due_at) >= cutoff) {
                events.push({ time: new Date(r.resolution_due_at), ws: wsForReq(r.workspace_id), text: `SLA breach on ${r.request_number}`, reqId: r.id });
              }
            });
            events.sort((a, b) => b.time.getTime() - a.time.getTime());
            if (events.length === 0) return <p className="text-[10px] text-muted-foreground py-2">No significant events in last 48 hours.</p>;
            return (
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {events.slice(0, 20).map((e, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[10px] py-0.5 border-b last:border-0">
                    {e.ws && <div className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: e.ws.colour }} />}
                    <span className="text-muted-foreground">{format(e.time, "dd MMM HH:mm")}</span>
                    <span className="flex-1">{e.text}</span>
                  </div>
                ))}
              </div>
            );
          })()}
        </CardContent>
      </Card>
    </div>
  );
}
