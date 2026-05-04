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
  AreaChart, Area, CartesianGrid, ReferenceLine,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Inbox, CheckCircle2, AlertTriangle, Clock, Users, TrendingUp,
  ShieldAlert, UserPlus, ClipboardCheck, CalendarDays, CalendarClock, Briefcase, Scale, Download,
  Flame, RefreshCw, Plus, ArrowRight, Hourglass,
} from "lucide-react";
import { PriorityDot } from "@/components/atoms/PriorityDot";

// Payroll pay period helper
function getPayPeriod(): { start: string; end: string } {
  const cycleStart = new Date("2024-01-08");
  const now = new Date();
  const diffMs = now.getTime() - cycleStart.getTime();
  const daysDiff = Math.floor(diffMs / 86400000);
  const periodsElapsed = Math.floor(daysDiff / 14);
  const currentStart = new Date(cycleStart.getTime() + periodsElapsed * 14 * 86400000);
  const currentEnd = new Date(currentStart.getTime() + 13 * 86400000);
  return {
    start: currentStart.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }),
    end: currentEnd.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }),
  };
}

const PRIORITY_COLORS: Record<string, string> = {
  critical: "#EF4444", high: "#F59E0B", medium: "#3B82F6", low: "#6B7280",
};

export default function AgentDashboardPage() {
  const { currentWorkspaceId, currentWorkspaceShortName, currentWorkspaceSlug } = useWorkspace();
  const { user, agentWorkspaces } = useAuth();
  const navigate = useNavigate();

  const isHR = currentWorkspaceSlug === "hr";
  const isPayroll = currentWorkspaceSlug === "payroll";
  const isLegal = currentWorkspaceSlug === "legal";
  const payPeriod = isPayroll ? getPayPeriod() : null;
  const currentAgentWorkspace = agentWorkspaces.find(w => w.workspace_id === currentWorkspaceId);
  const isTeamLeadOrAdmin = currentAgentWorkspace?.workspace_role === "team_lead" || currentAgentWorkspace?.workspace_role === "workspace_admin";

  const [stats, setStats] = useState({
    open: 0, createdToday: 0, resolvedToday: 0, unassigned: 0, breached: 0, avgResolution: 0,
  });
  const [hrStats, setHrStats] = useState({ onboarding: 0, sensitive: 0, pendingApproval: 0 });
  const [byStatus, setByStatus] = useState<{ name: string; value: number; color: string }[]>([]);
  const [byPriority, setByPriority] = useState<{ name: string; value: number; color: string }[]>([]);
  const [byCatalogueGroup, setByCatalogueGroup] = useState<{ name: string; value: number }[]>([]);
  const [volumeByDay, setVolumeByDay] = useState<{ date: string; created: number; resolved: number }[]>([]);
  const [breachedRequests, setBreachedRequests] = useState<any[]>([]);
  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [onboardingRequests, setOnboardingRequests] = useState<any[]>([]);
  const [upcomingSchedules, setUpcomingSchedules] = useState<any[]>([]);
  const [legalStats, setLegalStats] = useState({ openMatters: 0, overdueMilestones: 0, statutoryThisWeek: 0, awaitingExport: 0 });
  const [myMatters, setMyMatters] = useState<any[]>([]);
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

    const { data: requests } = await supabase
      .from("requests")
      .select("id, title, request_number, priority, status_id, assigned_to_id, created_at, resolved_at, response_due_at, resolution_due_at, sla_response_breached, sla_resolution_breached, is_sensitive, approval_status, service_id, workflow_statuses:status_id(name, slug, colour, is_closed, is_resolved, is_cancelled), service:service_id(name, group_id, catalogue_groups:group_id(name))")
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

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
    const resolved = requests.filter((r: any) => r.resolved_at && r.resolved_at >= thirtyDaysAgo);
    const avgMs = resolved.length > 0
      ? resolved.reduce((sum: number, r: any) => sum + (new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime()), 0) / resolved.length
      : 0;
    const avgResolution = Math.round(avgMs / 3600000);

    setStats({ open: openCount, createdToday, resolvedToday, unassigned, breached, avgResolution });

    // HR-specific stats
    if (isHR) {
      const onboardingReqs = activeReqs.filter((r: any) =>
        r.service?.name?.toLowerCase().includes("onboarding") || r.service?.name?.toLowerCase().includes("new starter")
      );
      setHrStats({
        onboarding: onboardingReqs.length,
        sensitive: activeReqs.filter((r: any) => r.is_sensitive).length,
        pendingApproval: activeReqs.filter((r: any) => r.approval_status === "pending").length,
      });
      setOnboardingRequests(onboardingReqs.slice(0, 5));
    }

    // Load upcoming schedules for IT workspace
    if (currentWorkspaceSlug === "it" && currentWorkspaceId) {
      const { data: schedData } = await supabase
        .from("scheduled_templates")
        .select("id, name, generates, next_run_at")
        .eq("workspace_id", currentWorkspaceId)
        .eq("is_active", true)
        .not("next_run_at", "is", null)
        .order("next_run_at", { ascending: true })
        .limit(5);
      setUpcomingSchedules(schedData || []);
    }

    // Legal matters stats
    if (isLegal && currentWorkspaceId && user) {
      const { data: mattersData } = await supabase
        .from("legal_matters")
        .select("id, status, statutory_deadline, milestones:legal_matter_milestones(id, due_date, completed_date), assigned_to_id")
        .eq("workspace_id", currentWorkspaceId);
      
      const matters = mattersData || [];
      const activeStatuses = ["intake", "active", "pending_external", "pending_client", "under_review"];
      const openMatters = matters.filter(m => activeStatuses.includes(m.status)).length;
      const overdueMilestones = matters.reduce((count, m) => {
        return count + ((m.milestones || []) as any[]).filter((ml: any) => !ml.completed_date && new Date(ml.due_date) < new Date()).length;
      }, 0);
      const now = new Date();
      const weekLater = new Date(Date.now() + 7 * 86400000);
      const statutoryThisWeek = matters.filter(m => 
        m.statutory_deadline && new Date(m.statutory_deadline) >= now && new Date(m.statutory_deadline) <= weekLater && activeStatuses.includes(m.status)
      ).length;
      const awaitingExport = matters.filter(m => m.status === "closed").length;
      setLegalStats({ openMatters, overdueMilestones, statutoryThisWeek, awaitingExport });
      setMyMatters(matters.filter(m => m.assigned_to_id === user?.id && activeStatuses.includes(m.status)).slice(0, 5));
    }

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

    // By catalogue group
    const groupMap: Record<string, number> = {};
    activeReqs.forEach((r: any) => {
      const groupName = r.service?.catalogue_groups?.name ?? "Uncategorised";
      groupMap[groupName] = (groupMap[groupName] || 0) + 1;
    });
    setByCatalogueGroup(
      Object.entries(groupMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name, value]) => ({ name, value }))
    );

    // Volume by day (last 14 days) — created vs resolved
    const created: Record<string, number> = {};
    const resolvedDay: Record<string, number> = {};
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      created[d] = 0; resolvedDay[d] = 0;
    }
    requests.forEach((r: any) => {
      const cd = r.created_at.slice(0, 10);
      if (created[cd] !== undefined) created[cd]++;
      if (r.resolved_at) {
        const rd = r.resolved_at.slice(0, 10);
        if (resolvedDay[rd] !== undefined) resolvedDay[rd]++;
      }
    });
    setVolumeByDay(Object.keys(created).map(date => ({
      date: new Date(date).toLocaleDateString("en-AU", { day: "numeric", month: "short" }),
      created: created[date],
      resolved: resolvedDay[date],
    })));

    setBreachedRequests(activeReqs.filter((r: any) =>
      r.sla_response_breached || r.sla_resolution_breached ||
      (r.resolution_due_at && new Date(r.resolution_due_at).getTime() - Date.now() < 3600000)
    ).slice(0, 10));

    setMyRequests(activeReqs.filter((r: any) => r.assigned_to_id === user?.id).slice(0, 10));

    setLoading(false);
  };

  const kpiCards = [
    { key: "open", label: "Open", value: stats.open, icon: Inbox,
      iconBg: "var(--ws-50)", iconFg: "var(--ws)",
      trend: `+${stats.createdToday} today`, trendTone: "muted" as const },
    { key: "unassigned", label: "Unassigned", value: stats.unassigned, icon: Users,
      iconBg: "var(--warn-bg)", iconFg: "var(--warn)",
      trend: stats.unassigned > 0 ? "Needs triage" : "All assigned",
      trendTone: stats.unassigned > 0 ? ("warn" as const) : ("muted" as const) },
    { key: "breached", label: "SLA Breached", value: stats.breached, icon: AlertTriangle,
      iconBg: "var(--danger-bg)", iconFg: "var(--danger)",
      trend: stats.breached > 0 ? `${stats.breached} overdue` : "On track",
      trendTone: stats.breached > 0 ? ("danger" as const) : ("ok" as const) },
    { key: "avg", label: "Avg Resolution", value: `${stats.avgResolution}h`, icon: Clock,
      iconBg: "var(--ok-bg)", iconFg: "var(--ok)",
      trend: `${stats.resolvedToday} resolved today`, trendTone: "muted" as const },
  ];

  const trendColour = (t: "muted" | "warn" | "danger" | "ok") =>
    t === "danger" ? "var(--danger)" :
    t === "warn"   ? "var(--warn)" :
    t === "ok"     ? "var(--ok)"   : "var(--text-3)";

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
          <Card key={kpi.label} className="ws-kpi-accent">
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

      {/* HR-specific KPI row */}
      {isHR && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-2xs text-muted-foreground uppercase tracking-wide">Onboarding</span>
                <UserPlus className="h-4 w-4 text-accent" />
              </div>
              <p className="text-xl font-bold">{hrStats.onboarding}</p>
            </CardContent>
          </Card>
          {isTeamLeadOrAdmin && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-2xs text-muted-foreground uppercase tracking-wide">Sensitive Matters</span>
                  <ShieldAlert className="h-4 w-4 text-destructive" />
                </div>
                <p className="text-xl font-bold">{hrStats.sensitive}</p>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-2xs text-muted-foreground uppercase tracking-wide">Pending Approval</span>
                <ClipboardCheck className="h-4 w-4 text-warning" />
              </div>
              <p className="text-xl font-bold">{hrStats.pendingApproval}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Legal Matters KPIs */}
      {isLegal && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-2xs text-muted-foreground uppercase tracking-wide">Open Matters</span>
                <Briefcase className="h-4 w-4 text-primary" />
              </div>
              <p className="text-xl font-bold">{legalStats.openMatters}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-2xs text-muted-foreground uppercase tracking-wide">Overdue Milestones</span>
                <AlertTriangle className="h-4 w-4 text-destructive" />
              </div>
              <p className="text-xl font-bold">{legalStats.overdueMilestones}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-2xs text-muted-foreground uppercase tracking-wide">Deadlines This Week</span>
                <Clock className="h-4 w-4 text-warning" />
              </div>
              <p className="text-xl font-bold">{legalStats.statutoryThisWeek}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-2xs text-muted-foreground uppercase tracking-wide">Awaiting Export</span>
                <Download className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-xl font-bold">{legalStats.awaitingExport}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Request Volume (14 days)</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <div className="min-w-[400px]">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={volumeByDay}>
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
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

      {/* By Catalogue Group (shown for all workspaces, especially useful for HR) */}
      {byCatalogueGroup.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">By Catalogue Group</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <div className="min-w-[350px]">
              <ResponsiveContainer width="100%" height={Math.max(120, byCatalogueGroup.length * 28)}>
                <BarChart data={byCatalogueGroup} layout="vertical" margin={{ left: 80 }}>
                  <XAxis type="number" tick={{ fontSize: 10 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={80} />
                  <Tooltip />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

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
                    className="flex items-center gap-2 md:gap-3 p-2 rounded-md hover:bg-muted/50 active:bg-muted/60 cursor-pointer transition-colors min-h-[44px]"
                    onClick={() => navigate(`/agent/requests/${r.id}`)}
                  >
                    <span className="text-xs font-mono text-muted-foreground shrink-0 hidden md:inline w-20">{r.request_number}</span>
                    <span className="text-sm truncate flex-1">{r.title}</span>
                    <SLAProgressBar createdAt={r.created_at} dueAt={r.resolution_due_at} compact />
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
                    className="flex items-center gap-2 md:gap-3 p-2 rounded-md hover:bg-muted/50 active:bg-muted/60 cursor-pointer transition-colors min-h-[44px]"
                    onClick={() => navigate(`/agent/requests/${r.id}`)}
                  >
                    <span className="text-xs font-mono text-muted-foreground shrink-0 hidden md:inline w-20">{r.request_number}</span>
                    <span className="text-sm truncate flex-1">{r.title}</span>
                    <Badge
                      variant="secondary"
                      className="text-2xs shrink-0 whitespace-nowrap"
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

      {/* HR: Onboarding in progress */}
      {isHR && onboardingRequests.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-accent" />
              Onboarding In Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {onboardingRequests.map((r: any) => (
                <div
                  key={r.id}
                  className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/agent/requests/${r.id}`)}
                >
                  <span className="text-xs font-mono text-muted-foreground w-20 shrink-0">{r.request_number}</span>
                  <span className="text-sm truncate flex-1">{r.title}</span>
                  <Badge
                    variant="secondary"
                    className="text-2xs shrink-0 whitespace-nowrap"
                    style={{ backgroundColor: `${r.workflow_statuses?.colour}20`, color: r.workflow_statuses?.colour }}
                  >
                    {r.workflow_statuses?.name}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upcoming Scheduled Tasks */}
      {currentWorkspaceSlug === "it" && upcomingSchedules.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              Upcoming Scheduled Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {upcomingSchedules.map((s: any) => (
                <div key={s.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/agent/scheduled/${s.id}`)}>
                  <span className="text-sm truncate flex-1">{s.name}</span>
                  <Badge variant={s.generates === "request" ? "default" : "secondary"} className="text-2xs shrink-0">
                    {s.generates === "request" ? "Request" : "Change"}
                  </Badge>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {s.next_run_at ? new Date(s.next_run_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}
                  </span>
                </div>
              ))}
            </div>
            <Button variant="link" size="sm" className="mt-2 h-auto p-0 text-xs" onClick={() => navigate("/agent/scheduled")}>
              View all schedules →
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
