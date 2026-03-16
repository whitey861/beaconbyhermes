import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SLAProgressBar } from "@/components/SLAProgressBar";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Inbox, CheckCircle2, AlertTriangle, Clock, Users, TrendingUp,
} from "lucide-react";

const PRIORITY_COLORS: Record<string, string> = {
  critical: "#EF4444", high: "#F59E0B", medium: "#3B82F6", low: "#6B7280",
};

export default function AgentDashboardPage() {
  const { currentWorkspaceId, currentWorkspaceShortName } = useWorkspace();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    open: 0, createdToday: 0, resolvedToday: 0, unassigned: 0, breached: 0, avgResolution: 0,
  });
  const [byStatus, setByStatus] = useState<{ name: string; value: number; color: string }[]>([]);
  const [byPriority, setByPriority] = useState<{ name: string; value: number; color: string }[]>([]);
  const [volumeByDay, setVolumeByDay] = useState<{ date: string; count: number }[]>([]);
  const [breachedRequests, setBreachedRequests] = useState<any[]>([]);
  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentWorkspaceId || !user) return;
    loadDashboard();
  }, [currentWorkspaceId, user]);

  const loadDashboard = async () => {
    if (!currentWorkspaceId || !user) return;
    setLoading(true);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayISO = today.toISOString();

    // Fetch all workspace requests with status info
    const { data: requests } = await supabase
      .from("requests")
      .select("id, title, request_number, priority, status_id, assigned_to_id, created_at, resolved_at, response_due_at, resolution_due_at, sla_response_breached, sla_resolution_breached, workflow_statuses:status_id(name, slug, colour, is_closed, is_resolved, is_cancelled)")
      .eq("workspace_id", currentWorkspaceId)
      .order("created_at", { ascending: false });

    if (!requests) { setLoading(false); return; }

    const activeReqs = requests.filter((r: any) => {
      const s = r.workflow_statuses;
      return !s?.is_closed && !s?.is_cancelled;
    });

    const openCount = activeReqs.length;
    const createdToday = requests.filter((r: any) => r.created_at >= todayISO).length;
    const resolvedToday = requests.filter((r: any) => r.resolved_at && r.resolved_at >= todayISO).length;
    const unassigned = activeReqs.filter((r: any) => !r.assigned_to_id).length;
    const breached = activeReqs.filter((r: any) => r.sla_response_breached || r.sla_resolution_breached).length;

    // Avg resolution (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
    const resolved = requests.filter((r: any) => r.resolved_at && r.resolved_at >= thirtyDaysAgo);
    const avgMs = resolved.length > 0
      ? resolved.reduce((sum: number, r: any) => sum + (new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime()), 0) / resolved.length
      : 0;
    const avgResolution = Math.round(avgMs / 3600000);

    setStats({ open: openCount, createdToday, resolvedToday, unassigned, breached, avgResolution });

    // By status
    const statusMap: Record<string, { count: number; color: string }> = {};
    activeReqs.forEach((r: any) => {
      const name = r.workflow_statuses?.name ?? "Unknown";
      const color = r.workflow_statuses?.colour ?? "#6B7280";
      if (!statusMap[name]) statusMap[name] = { count: 0, color };
      statusMap[name].count++;
    });
    setByStatus(Object.entries(statusMap).map(([name, v]) => ({ name, value: v.count, color: v.color })));

    // By priority
    const prioMap: Record<string, number> = {};
    activeReqs.forEach((r: any) => { prioMap[r.priority] = (prioMap[r.priority] || 0) + 1; });
    setByPriority(Object.entries(prioMap).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      value,
      color: PRIORITY_COLORS[name] ?? "#6B7280",
    })));

    // Volume by day (last 14 days)
    const days: Record<string, number> = {};
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      days[d.toISOString().slice(0, 10)] = 0;
    }
    requests.forEach((r: any) => {
      const day = r.created_at.slice(0, 10);
      if (days[day] !== undefined) days[day]++;
    });
    setVolumeByDay(Object.entries(days).map(([date, count]) => ({
      date: new Date(date).toLocaleDateString("en-AU", { day: "numeric", month: "short" }),
      count,
    })));

    // Breached/at-risk
    setBreachedRequests(activeReqs.filter((r: any) =>
      r.sla_response_breached || r.sla_resolution_breached ||
      (r.resolution_due_at && new Date(r.resolution_due_at).getTime() - Date.now() < 3600000)
    ).slice(0, 10));

    // My assigned
    setMyRequests(activeReqs.filter((r: any) => r.assigned_to_id === user?.id).slice(0, 10));

    setLoading(false);
  };

  const kpiCards = [
    { label: "Open", value: stats.open, icon: Inbox, color: "text-primary" },
    { label: "Created Today", value: stats.createdToday, icon: TrendingUp, color: "text-primary" },
    { label: "Resolved Today", value: stats.resolvedToday, icon: CheckCircle2, color: "text-accent" },
    { label: "Unassigned", value: stats.unassigned, icon: Users, color: "text-warning" },
    { label: "SLA Breached", value: stats.breached, icon: AlertTriangle, color: "text-destructive" },
    { label: "Avg Resolution", value: `${stats.avgResolution}h`, icon: Clock, color: "text-muted-foreground" },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-lg font-semibold">{currentWorkspaceShortName} Dashboard</h1>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}><CardContent className="p-4"><div className="h-12 animate-pulse bg-muted rounded" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-lg font-semibold">{currentWorkspaceShortName} Dashboard</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map(kpi => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-2xs text-muted-foreground uppercase tracking-wide">{kpi.label}</span>
                <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
              </div>
              <p className="text-xl font-bold">{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Request Volume (14 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={volumeByDay}>
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(213, 66%, 32%)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">By Status</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={byStatus} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={50} innerRadius={25}>
                    {byStatus.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">By Priority</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={byPriority} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={50} innerRadius={25}>
                    {byPriority.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Attention Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              SLA At Risk / Breached
            </CardTitle>
          </CardHeader>
          <CardContent>
            {breachedRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No at-risk requests ✓</p>
            ) : (
              <div className="space-y-2">
                {breachedRequests.map((r: any) => (
                  <div
                    key={r.id}
                    className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/agent/requests/${r.id}`)}
                  >
                    <span className="text-xs font-mono text-muted-foreground w-20 shrink-0">{r.request_number}</span>
                    <span className="text-sm truncate flex-1">{r.title}</span>
                    <SLAProgressBar
                      createdAt={r.created_at}
                      dueAt={r.resolution_due_at}
                      compact
                    />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Inbox className="h-4 w-4 text-primary" />
              My Assigned Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            {myRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No requests assigned to you</p>
            ) : (
              <div className="space-y-2">
                {myRequests.map((r: any) => (
                  <div
                    key={r.id}
                    className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/agent/requests/${r.id}`)}
                  >
                    <span className="text-xs font-mono text-muted-foreground w-20 shrink-0">{r.request_number}</span>
                    <span className="text-sm truncate flex-1">{r.title}</span>
                    <Badge
                      variant="secondary"
                      className="text-2xs shrink-0"
                      style={{ backgroundColor: `${r.workflow_statuses?.colour}20`, color: r.workflow_statuses?.colour }}
                    >
                      {r.workflow_statuses?.name}
                    </Badge>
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
