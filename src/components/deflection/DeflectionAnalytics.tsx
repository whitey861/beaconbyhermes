import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingDown, TrendingUp, Clock, MessageSquare, Bot, Target } from "lucide-react";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

const COLORS = ["#1B4F8A", "#D97706", "#059669", "#DC2626", "#7C3AED", "#0891B2"];

interface DeflectionAnalyticsProps {
  workspaceId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  compact?: boolean;
}

export default function DeflectionAnalytics({ workspaceId, dateFrom, dateTo, compact }: DeflectionAnalyticsProps) {
  const [events, setEvents] = useState<any[]>([]);
  const [aiLogs, setAiLogs] = useState<any[]>([]);
  const [trees, setTrees] = useState<any[]>([]);
  const [actions, setActions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const from = dateFrom?.toISOString() ?? new Date(Date.now() - 30 * 86400000).toISOString();
      const to = dateTo?.toISOString() ?? new Date().toISOString();

      let evtQuery = supabase.from("deflection_events").select("*").gte("created_at", from).lte("created_at", to);
      let aiQuery = supabase.from("ai_assistant_logs").select("*").gte("created_at", from).lte("created_at", to);
      let treeQuery = supabase.from("diagnostic_trees").select("id, name, total_starts, total_deflections");
      let actionQuery = supabase.from("self_service_actions").select("id, name, total_uses");

      if (workspaceId) {
        evtQuery = evtQuery.eq("workspace_id", workspaceId);
        aiQuery = aiQuery.eq("workspace_id", workspaceId);
        treeQuery = treeQuery.eq("workspace_id", workspaceId);
        actionQuery = actionQuery.eq("workspace_id", workspaceId);
      }

      const [evtRes, aiRes, treeRes, actionRes] = await Promise.all([
        evtQuery, aiQuery, treeQuery, actionQuery,
      ]);

      setEvents(evtRes.data ?? []);
      setAiLogs(aiRes.data ?? []);
      setTrees(treeRes.data ?? []);
      setActions(actionRes.data ?? []);
      setLoading(false);
    };
    fetchData();
  }, [workspaceId, dateFrom?.getTime(), dateTo?.getTime()]);

  const stats = useMemo(() => {
    const deflected = events.filter(e => e.outcome?.startsWith("deflected_")).length;
    const submitted = events.filter(e => e.outcome === "submitted_anyway").length;
    const total = deflected + submitted;
    const deflectionRate = total > 0 ? (deflected / total * 100) : 0;
    const agentHoursSaved = deflected * 0.5;
    const aiConversations = aiLogs.length;
    const aiDeflected = aiLogs.filter(l => l.outcome === "deflected").length;
    const aiDeflectionRate = aiConversations > 0 ? (aiDeflected / aiConversations * 100) : 0;

    return { deflected, submitted, total, deflectionRate, agentHoursSaved, aiConversations, aiDeflectionRate };
  }, [events, aiLogs]);

  const entryPointData = useMemo(() => {
    const counts: Record<string, number> = {};
    events.filter(e => e.outcome?.startsWith("deflected_")).forEach(e => {
      counts[e.entry_point] = (counts[e.entry_point] ?? 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name: name.replace(/_/g, " "), value }));
  }, [events]);

  if (loading) return <div className="text-sm text-muted-foreground p-4">Loading deflection analytics...</div>;

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className={`grid gap-3 ${compact ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"}`}>
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xs text-muted-foreground">Deflection Rate</p>
          <p className={`text-2xl font-bold ${stats.deflectionRate >= 20 ? "text-green-600" : "text-amber-600"}`}>{stats.deflectionRate.toFixed(1)}%</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xs text-muted-foreground">Tickets Deflected</p>
          <p className="text-2xl font-bold text-green-600">{stats.deflected}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xs text-muted-foreground">Still Submitted</p>
          <p className="text-2xl font-bold">{stats.submitted}</p>
        </CardContent></Card>
        {!compact && (
          <>
            <Card><CardContent className="p-4 text-center">
              <p className="text-2xs text-muted-foreground">Agent Hours Saved</p>
              <p className="text-2xl font-bold text-[#1B4F8A]">{stats.agentHoursSaved.toFixed(1)}h</p>
            </CardContent></Card>
            <Card><CardContent className="p-4 text-center">
              <p className="text-2xs text-muted-foreground">AI Conversations</p>
              <p className="text-2xl font-bold">{stats.aiConversations}</p>
            </CardContent></Card>
            <Card><CardContent className="p-4 text-center">
              <p className="text-2xs text-muted-foreground">AI Deflection Rate</p>
              <p className="text-2xl font-bold">{stats.aiDeflectionRate.toFixed(1)}%</p>
            </CardContent></Card>
          </>
        )}
      </div>

      {!compact && (
        <>
          {/* Deflection by Entry Point */}
          {entryPointData.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Deflection by Channel</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={entryPointData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={90} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {entryPointData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Diagnostic Tree Performance */}
          {trees.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Diagnostic Tree Performance</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b text-left">
                      <th className="py-2 pr-4 text-xs font-medium text-muted-foreground">Tree Name</th>
                      <th className="py-2 pr-4 text-xs font-medium text-muted-foreground text-right">Starts</th>
                      <th className="py-2 pr-4 text-xs font-medium text-muted-foreground text-right">Deflected</th>
                      <th className="py-2 text-xs font-medium text-muted-foreground text-right">Rate</th>
                    </tr></thead>
                    <tbody>
                      {trees.map(t => (
                        <tr key={t.id} className="border-b last:border-0">
                          <td className="py-2 pr-4">{t.name}</td>
                          <td className="py-2 pr-4 text-right">{t.total_starts ?? 0}</td>
                          <td className="py-2 pr-4 text-right">{t.total_deflections ?? 0}</td>
                          <td className="py-2 text-right">
                            {t.total_starts > 0 ? `${((t.total_deflections ?? 0) / t.total_starts * 100).toFixed(1)}%` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Self-Service Action Usage */}
          {actions.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Self-Service Action Usage</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={actions}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="total_uses" fill="#1B4F8A" name="Uses" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
