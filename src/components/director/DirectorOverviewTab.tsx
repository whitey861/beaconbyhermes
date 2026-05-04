import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { TrendingUp, TrendingDown, Minus, AlertTriangle, Clock } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format, subDays, isSameDay, eachDayOfInterval, differenceInDays } from "date-fns";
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

// Hardcoded workspace primary colours (must show regardless of active workspace)
const WS_COLOURS: Record<string, { primary: string; tint: string }> = {
  it:       { primary: "#1B4F8A", tint: "#DBE6F1" },
  hr:       { primary: "#6D28D9", tint: "#EBE0FD" },
  legal:    { primary: "#1E3A8A", tint: "#C7D2F0" },
  finance:  { primary: "#065F46", tint: "#B6D9CC" },
  payroll:  { primary: "#9D174D", tint: "#EFC0D3" },
};
const wsColour = (ws: WorkspaceInfo) => WS_COLOURS[ws.slug]?.primary ?? ws.colour ?? "#1B4F8A";
const wsTint = (ws: WorkspaceInfo) => WS_COLOURS[ws.slug]?.tint ?? "#E5E7EB";

function TrendArrow({ current, prior }: { current: number; prior: number }) {
  if (current > prior) return <TrendingUp className="h-3 w-3" style={{ color: "var(--ok)" }} />;
  if (current < prior) return <TrendingDown className="h-3 w-3" style={{ color: "var(--danger)" }} />;
  return <Minus className="h-3 w-3" style={{ color: "var(--text-3)" }} />;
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

    const pTotal = priorRequests.length;
    const pResolved = priorRequests.filter(r => r.resolved_at).length;
    const pOpen = priorRequests.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved).length;
    const pSlaTotal = priorRequests.filter(r => r.resolution_due_at).length;
    const pSlaOk = pSlaTotal > 0 ? Math.round(priorRequests.filter(r => !r.sla_resolution_breached).length / pSlaTotal * 100) : 100;
    const pCsatReqs = priorRequests.filter(r => r.csat_rating);
    const pAvgCsat = pCsatReqs.length > 0 ? Math.round(pCsatReqs.reduce((s, r) => s + r.csat_rating, 0) / pCsatReqs.length * 10) / 10 : 0;

    return { total, resolved, open, slaOk, avgResHrs, avgCsat, pTotal, pResolved, pOpen, pSlaOk, pAvgCsat };
  }, [requests, priorRequests]);

  const wsCards = useMemo(() => workspaces.map(ws => {
    const wsReqs = requests.filter(r => r.workspace_id === ws.id);
    const open = wsReqs.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved).length;
    const resolved = wsReqs.filter(r => r.resolved_at).length;
    const slaTotal = wsReqs.filter(r => r.resolution_due_at).length;
    const sla = slaTotal > 0 ? Math.round(wsReqs.filter(r => !r.sla_resolution_breached).length / slaTotal * 100) : 100;
    const csatReqs = wsReqs.filter(r => r.csat_rating);
    const avgCsat = csatReqs.length > 0 ? Math.round(csatReqs.reduce((s, r) => s + r.csat_rating, 0) / csatReqs.length * 10) / 10 : 0;
    return { ws, open, resolved, sla, avgCsat, total: wsReqs.length };
  }), [requests, workspaces]);

  // Stacked area chart — last 30 days, one series per workspace
  const stackedData = useMemo(() => {
    const days = eachDayOfInterval({ start: subDays(dateRange.to, 29), end: dateRange.to });
    return days.map(d => {
      const row: any = { date: format(d, "dd MMM") };
      workspaces.forEach(ws => {
        row[ws.slug] = requests.filter(r => r.workspace_id === ws.id && isSameDay(new Date(r.created_at), d)).length;
      });
      return row;
    });
  }, [requests, workspaces, dateRange]);

  // Attention items
  const breaches = useMemo(() => requests.filter(r => r.sla_resolution_breached || r.sla_response_breached), [requests]);
  const longRunning = useMemo(() => requests.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved && differenceInDays(new Date(), new Date(r.created_at)) > 14), [requests]);
  const pendingApprovals = useMemo(() => approvals.filter(a => a.status === "pending"), [approvals]);

  // Per-workspace breakdown for attention details
  const breakdownText = (items: any[]) => {
    const counts: Record<string, number> = {};
    items.forEach(r => {
      const ws = workspaces.find(w => w.id === r.workspace_id);
      if (!ws) return;
      counts[ws.short_name] = (counts[ws.short_name] || 0) + 1;
    });
    return Object.entries(counts).map(([n, c]) => `${n} — ${c}`).join(" · ") || "No items";
  };

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  // KPI definitions
  const kpis = [
    { key: "total", label: "Total Requests", value: stats.total, prior: stats.pTotal, raw: stats.total, suffix: "" },
    { key: "resolved", label: "Resolved", value: stats.resolved, prior: stats.pResolved, raw: stats.resolved, suffix: "" },
    { key: "open", label: "Open Backlog", value: stats.open, prior: stats.pOpen, raw: stats.open, suffix: "" },
    { key: "sla", label: "SLA Compliance", value: stats.slaOk, prior: stats.pSlaOk, raw: stats.slaOk, suffix: "%", highlight: true },
    { key: "avg", label: "Avg Resolution", value: stats.avgResHrs, prior: 0, raw: stats.avgResHrs, suffix: "h" },
    { key: "csat", label: "Avg CSAT", value: stats.avgCsat, prior: stats.pAvgCsat, raw: stats.avgCsat, suffix: "/5" },
  ];

  return (
    <div className="space-y-4">
      {/* Big KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map(k => {
          const delta = k.prior ? Math.round(((k.raw - k.prior) / k.prior) * 100) : 0;
          const isHighlight = k.highlight;
          return (
            <div
              key={k.key}
              className="rounded-[12px] p-4"
              style={{
                backgroundColor: isHighlight ? "var(--ws-50)" : "#fff",
                border: `1px solid ${isHighlight ? "var(--ws-100)" : "var(--border)"}`,
              }}
            >
              <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-3)" }}>{k.label}</p>
              <p className="mt-1 text-[30px] leading-none tnum" style={{ fontFamily: "Sora, system-ui, sans-serif", fontWeight: 600, color: isHighlight ? "var(--ws)" : "var(--text)" }}>
                {k.value}{k.suffix}
              </p>
              {comparePrior && k.prior > 0 ? (
                <div className="flex items-center gap-1 mt-1 text-[12px]">
                  <TrendArrow current={k.raw} prior={k.prior} />
                  <span style={{ color: "var(--text)" }}>{delta > 0 ? "+" : ""}{delta}%</span>
                  <span style={{ color: "var(--text-3)" }}>vs prior</span>
                </div>
              ) : (
                <div className="text-[12px] mt-1" style={{ color: "var(--text-3)" }}>—</div>
              )}
            </div>
          );
        })}
      </div>

      {/* Workspace health cards */}
      <div>
        <h2 className="text-[13px] font-semibold mb-2" style={{ color: "var(--text)" }}>Workspace Health</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {wsCards.map(({ ws, open, resolved, sla, avgCsat }) => {
            const colour = wsColour(ws);
            const tint = wsTint(ws);
            return (
              <div key={ws.id} className="rounded-[12px] overflow-hidden" style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}>
                <div className="h-1" style={{ backgroundColor: colour }} />
                <div className="p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex items-center justify-center text-white text-[11px] font-bold rounded-[8px]"
                      style={{ backgroundColor: colour, width: 22, height: 22 }}
                    >{ws.short_name?.slice(0, 2).toUpperCase()}</span>
                    <span className="text-[12px] font-semibold flex-1 truncate">{ws.name}</span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full" style={{ backgroundColor: tint, color: colour }}>{open} open</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span style={{ fontFamily: "Sora, system-ui, sans-serif", fontWeight: 600, fontSize: 26, color: "var(--text)" }} className="tnum">{resolved}</span>
                    <span className="text-[11px]" style={{ color: "var(--text-3)" }}>resolved</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span style={{ color: "var(--text-3)" }}>SLA</span>
                      <span className="font-semibold tnum" style={{ color: colour }}>{sla}%</span>
                    </div>
                    <div className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: tint }}>
                      <div className="h-full rounded-full" style={{ width: `${sla}%`, backgroundColor: colour }} />
                    </div>
                  </div>
                  <div className="text-[12px]" style={{ color: "var(--text-3)" }}>CSAT {avgCsat > 0 ? `${avgCsat} / 5` : "—"}</div>
                </div>
              </div>
            );
          })}
          {wsCards.length === 0 && <p className="text-xs col-span-full py-4" style={{ color: "var(--text-3)" }}>No workspaces found.</p>}
        </div>
      </div>

      {/* Stacked area chart + SLA rings */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4">
        <div className="rounded-[12px] p-4" style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}>
          <h3 className="text-[13px] font-semibold mb-2" style={{ color: "var(--text)" }}>Volume by workspace — 30 days</h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={stackedData} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fontFamily: "JetBrains Mono, monospace", fill: "var(--text-3)" }} axisLine={false} tickLine={false} interval={4} />
              <YAxis tick={{ fontSize: 10, fill: "var(--text-3)" }} axisLine={false} tickLine={false} allowDecimals={false} width={28} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              {workspaces.map(ws => (
                <Area
                  key={ws.id}
                  type="monotone"
                  dataKey={ws.slug}
                  stackId="1"
                  stroke={wsColour(ws)}
                  fill={wsColour(ws)}
                  fillOpacity={0.85}
                  name={ws.short_name}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* SLA compliance rings */}
        <div className="rounded-[12px] p-4" style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}>
          <h3 className="text-[13px] font-semibold mb-3" style={{ color: "var(--text)" }}>SLA Compliance</h3>
          <ul className="space-y-3">
            {wsCards.map(({ ws, sla }) => {
              const colour = wsColour(ws);
              const r = 18, c = 2 * Math.PI * r;
              const filled = (sla / 100) * c;
              return (
                <li key={ws.id} className="flex items-center gap-3">
                  <div className="relative flex-shrink-0" style={{ width: 42, height: 42 }}>
                    <svg width="42" height="42" viewBox="0 0 42 42" className="-rotate-90">
                      <circle cx="21" cy="21" r={r} fill="none" stroke="var(--border)" strokeWidth="3" />
                      <circle cx="21" cy="21" r={r} fill="none" stroke={colour} strokeWidth="3" strokeDasharray={`${filled} ${c}`} strokeLinecap="round" />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center tnum" style={{ fontFamily: "Sora, system-ui, sans-serif", fontWeight: 600, fontSize: 13, color: colour }}>{sla}%</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium truncate" style={{ color: "var(--text)" }}>{ws.name}</div>
                    <div className="text-[11px]" style={{ color: "var(--text-3)" }}>Target 90%</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Attention cards */}
      <div>
        <h2 className="text-[13px] font-semibold mb-2 flex items-center gap-1.5" style={{ color: "var(--text)" }}>
          <AlertTriangle className="h-4 w-4" style={{ color: "var(--warn)" }} /> Attention Required
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            { title: "SLA Breaches", count: breaches.length, items: breaches, fg: "var(--danger)", bg: "var(--danger-bg)" },
            { title: "Long-running (>14d)", count: longRunning.length, items: longRunning, fg: "var(--warn)", bg: "var(--warn-bg)" },
            { title: "Pending Approvals", count: pendingApprovals.length, items: pendingApprovals.map(a => ({ workspace_id: a.request?.workspace_id })), fg: "var(--status-assigned)", bg: "var(--status-assigned-bg)" },
          ].map(card => (
            <div key={card.title} className="rounded-[12px] p-4 flex flex-col gap-2" style={{ backgroundColor: card.bg }}>
              <div className="text-[12px] font-bold uppercase tracking-wider" style={{ color: card.fg }}>{card.title}</div>
              <div style={{ fontFamily: "Sora, system-ui, sans-serif", fontWeight: 600, fontSize: 28, color: card.fg }} className="tnum leading-none">{card.count}</div>
              <div className="text-[11px]" style={{ color: "var(--text-2)" }}>{breakdownText(card.items)}</div>
              <div className="mt-2">
                <Button
                  size="sm"
                  className="h-7 text-[11px] rounded-[7px] text-white px-2.5 hover:opacity-90"
                  style={{ backgroundColor: card.fg }}
                  onClick={() => onNavigate(card.title === "Pending Approvals" ? "approvals" : card.title === "SLA Breaches" ? "sla" : "volume")}
                >Open list →</Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Activity feed */}
      <div className="rounded-[12px] p-4" style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}>
        <h3 className="text-[13px] font-semibold mb-2 flex items-center gap-1.5" style={{ color: "var(--text)" }}>
          <Clock className="h-4 w-4" style={{ color: "var(--text-3)" }} /> Recent Activity (48h)
        </h3>
        {(() => {
          const cutoff = subDays(new Date(), 2);
          const events: { time: Date; ws?: WorkspaceInfo; text: string }[] = [];
          requests.forEach(r => {
            const created = new Date(r.created_at);
            const ws = workspaces.find(w => w.id === r.workspace_id);
            if (created >= cutoff && (r.priority === "critical" || r.priority === "high")) {
              events.push({ time: created, ws, text: `New ${r.priority} request ${r.request_number}: ${r.title}` });
            }
            if (r.sla_resolution_breached && r.resolution_due_at && new Date(r.resolution_due_at) >= cutoff) {
              events.push({ time: new Date(r.resolution_due_at), ws, text: `SLA breach on ${r.request_number}` });
            }
          });
          events.sort((a, b) => b.time.getTime() - a.time.getTime());
          if (events.length === 0) return <p className="text-[11px]" style={{ color: "var(--text-3)" }}>No significant events in last 48 hours.</p>;
          return (
            <ul className="space-y-1 max-h-48 overflow-y-auto">
              {events.slice(0, 20).map((e, i) => (
                <li key={i} className="flex items-center gap-2 text-[12px] py-1 border-b last:border-0" style={{ borderColor: "var(--border)" }}>
                  {e.ws && <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: wsColour(e.ws) }} />}
                  <span className="tnum" style={{ color: "var(--text-3)" }}>{format(e.time, "dd MMM HH:mm")}</span>
                  <span className="flex-1" style={{ color: "var(--text-2)" }}>{e.text}</span>
                </li>
              ))}
            </ul>
          );
        })()}
      </div>
    </div>
  );
}
