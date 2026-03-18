import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SLAProgressBar } from "@/components/SLAProgressBar";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Inbox, Plus, Search, Filter, ShieldAlert, Lock, CheckCircle2,
} from "lucide-react";
import { PaginationControls } from "@/components/PaginationControls";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const PRIORITY_COLORS: Record<string, string> = {
  critical: "bg-destructive text-destructive-foreground",
  high: "bg-warning text-warning-foreground",
  medium: "bg-primary/10 text-primary",
  low: "bg-muted text-muted-foreground",
};

const PAGE_SIZE = 25;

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

export default function AgentRequestQueuePage() {
  const { currentWorkspaceId, currentWorkspaceShortName, currentWorkspaceSlug } = useWorkspace();
  const { user, agentWorkspaces } = useAuth();
  const navigate = useNavigate();

  const [requests, setRequests] = useState<any[]>([]);
  const [statuses, setStatuses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [page, setPage] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  const isHR = currentWorkspaceSlug === "hr";
  const isPayroll = currentWorkspaceSlug === "payroll";
  const currentAgentWorkspace = agentWorkspaces.find(w => w.workspace_id === currentWorkspaceId);
  const isTeamLeadOrAdmin = currentAgentWorkspace?.workspace_role === "team_lead" || currentAgentWorkspace?.workspace_role === "workspace_admin";

  useEffect(() => {
    if (!currentWorkspaceId) return;
    loadData();
  }, [currentWorkspaceId]);

  const loadData = async () => {
    if (!currentWorkspaceId) return;
    setLoading(true);

    const { data: wfs } = await supabase.from("request_workflows").select("id").eq("workspace_id", currentWorkspaceId);
    if (wfs && wfs.length > 0) {
      const { data: sts } = await supabase.from("workflow_statuses")
        .select("id, name, slug, colour, is_closed, is_resolved, is_cancelled")
        .in("workflow_id", wfs.map(w => w.id)).order("sort_order");
      if (sts) setStatuses(sts);
    }

    const { data } = await supabase.from("requests").select(`
      id, request_number, title, priority, created_at, updated_at,
      assigned_to_id, itil_type, source, response_due_at, resolution_due_at,
      sla_response_breached, sla_resolution_breached, approval_status,
      is_sensitive, is_confidential, status_id, legacy_source, legacy_id,
      requester:requester_id(id, full_name, avatar_url),
      assigned_to:assigned_to_id(id, full_name, avatar_url),
      service:service_id(name, group_id, catalogue_groups:group_id(name)),
      workflow_statuses:status_id(id, name, slug, colour, is_closed, is_cancelled)
    `).eq("workspace_id", currentWorkspaceId).order("created_at", { ascending: false });

    if (data) setRequests(data);
    setLoading(false);
  };

  const filtered = useMemo(() => {
    let result = requests;
    if (tab === "mine") result = result.filter(r => r.assigned_to_id === user?.id);
    if (tab === "unassigned") result = result.filter(r => !r.assigned_to_id);
    if (tab === "breached") result = result.filter(r => r.sla_response_breached || r.sla_resolution_breached);
    if (tab === "approval") result = result.filter(r => r.approval_status === "pending");
    if (tab === "recent") result = result.slice(0, 50);
    if (tab === "sensitive") result = result.filter(r => r.is_sensitive);
    if (tab === "imported") result = result.filter(r => r.legacy_source === "manageengine");
    if (filterStatus !== "all") result = result.filter(r => r.workflow_statuses?.id === filterStatus);
    if (filterPriority !== "all") result = result.filter(r => r.priority === filterPriority);
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(r => r.title?.toLowerCase().includes(s) || r.request_number?.toLowerCase().includes(s) || r.requester?.full_name?.toLowerCase().includes(s));
    }
    return result;
  }, [requests, tab, filterStatus, filterPriority, search, user]);

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const initials = (name: string | undefined) => name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) ?? "?";
  const payPeriod = isPayroll ? getPayPeriod() : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{currentWorkspaceShortName} Requests</h1>
        <Button size="sm" onClick={() => navigate("/agent/requests/new")}><Plus className="h-4 w-4 mr-1" /> <span className="hidden sm:inline">New Request</span><span className="sm:hidden">New</span></Button>
      </div>

      {isPayroll && payPeriod && (
        <div className="bg-primary/5 border border-primary/20 rounded-lg px-4 py-2.5 flex items-center gap-2">
          <span className="text-xs font-medium text-primary">Current Pay Period:</span>
          <span className="text-xs">{payPeriod.start} — {payPeriod.end}</span>
        </div>
      )}

      <Tabs value={tab} onValueChange={v => { setTab(v); setPage(0); }}>
        <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
          <TabsList className="h-8 w-max md:w-auto">
            <TabsTrigger value="all" className="text-xs h-7">All</TabsTrigger>
            <TabsTrigger value="mine" className="text-xs h-7">Mine</TabsTrigger>
            <TabsTrigger value="unassigned" className="text-xs h-7">Unassigned</TabsTrigger>
            <TabsTrigger value="breached" className="text-xs h-7">Breached</TabsTrigger>
            <TabsTrigger value="approval" className="text-xs h-7">Approval</TabsTrigger>
            <TabsTrigger value="recent" className="text-xs h-7">Recent</TabsTrigger>
            {requests.some(r => r.legacy_source === "manageengine") && (
              <TabsTrigger value="imported" className="text-xs h-7">ME Import</TabsTrigger>
            )}
            {isHR && isTeamLeadOrAdmin && (
              <TabsTrigger value="sensitive" className="text-xs h-7"><ShieldAlert className="h-3 w-3 mr-1" /> Sensitive</TabsTrigger>
            )}
          </TabsList>
        </div>
      </Tabs>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Search requests..." value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} className="pl-8 h-8 text-sm" />
        </div>
        <Button variant={showFilters ? "secondary" : "outline"} size="sm" onClick={() => setShowFilters(!showFilters)}>
          <Filter className="h-3.5 w-3.5 mr-1" /> <span className="hidden sm:inline">Filters</span>
        </Button>
      </div>

      {showFilters && (
        <div className="flex gap-3 flex-wrap">
          <Select value={filterStatus} onValueChange={v => { setFilterStatus(v); setPage(0); }}>
            <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {statuses.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterPriority} onValueChange={v => { setFilterPriority(v); setPage(0); }}>
            <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Mobile card list */}
      <div className="md:hidden space-y-2">
        {loading ? Array.from({ length: 5 }).map((_, i) => (
          <Card key={i}><CardContent className="p-3"><div className="h-16 animate-pulse bg-muted rounded" /></CardContent></Card>
        )) : paged.length === 0 ? (
          <Card><CardContent className="py-8 text-center">
            <CheckCircle2 className="h-8 w-8 text-accent/50 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No open requests. Great work!</p>
          </CardContent></Card>
        ) : paged.map(r => (
          <Card key={r.id} className="active:bg-muted/50 transition-colors" onClick={() => navigate(`/agent/requests/${r.id}`)}>
            <CardContent className="p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-muted-foreground">{r.request_number}</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 whitespace-nowrap" style={{ backgroundColor: `${r.workflow_statuses?.colour}20`, color: r.workflow_statuses?.colour }}>
                  {r.workflow_statuses?.name}
                </Badge>
              </div>
              <p className="text-sm font-medium line-clamp-1 flex items-center gap-1">
                {r.is_sensitive && <ShieldAlert className="h-3.5 w-3.5 text-destructive shrink-0" />}
                {r.title}
                {tab === "imported" && r.legacy_source === "manageengine" && (
                  <Badge variant="outline" className="text-[9px] px-1 border-blue-400/40 text-blue-600 shrink-0 ml-1">From ME</Badge>
                )}
              </p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="truncate">{r.requester?.full_name}</span>
                <Badge variant="secondary" className={`text-[10px] px-1.5 ${PRIORITY_COLORS[r.priority]}`}>{r.priority}</Badge>
                {r.resolution_due_at && <div className="ml-auto shrink-0"><SLAProgressBar createdAt={r.created_at} dueAt={r.resolution_due_at} compact /></div>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Desktop table */}
      <Card className="hidden md:block">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[110px] text-2xs">Number</TableHead>
                <TableHead className="text-2xs">Title</TableHead>
                <TableHead className="text-2xs w-[140px]">Requester</TableHead>
                <TableHead className="text-2xs w-[140px]">Service</TableHead>
                <TableHead className="text-2xs w-[120px]">Assigned To</TableHead>
                <TableHead className="text-2xs w-[100px]">Status</TableHead>
                <TableHead className="text-2xs w-[80px]">Priority</TableHead>
                <TableHead className="text-2xs w-[140px]">SLA</TableHead>
                <TableHead className="text-2xs w-[90px]">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>{Array.from({ length: 9 }).map((_, j) => (
                  <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>
                ))}</TableRow>
              )) : paged.length === 0 ? (
                <TableRow><TableCell colSpan={9} className="text-center py-8">
                  <CheckCircle2 className="h-8 w-8 text-accent/50 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No open requests. Great work!</p>
                </TableCell></TableRow>
              ) : paged.map(r => (
                <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/agent/requests/${r.id}`)}>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {r.request_number}
                    {r.itil_type && <Badge variant="outline" className="ml-1 text-[10px] px-1">{r.itil_type === "incident" ? "INC" : "SR"}</Badge>}
                  </TableCell>
                  <TableCell className="text-sm font-medium truncate max-w-[250px]">
                    <span className="flex items-center gap-1.5">
                      {r.is_sensitive && <ShieldAlert className="h-3.5 w-3.5 text-destructive shrink-0" />}
                      {r.is_confidential && <Lock className="h-3.5 w-3.5 text-warning shrink-0" />}
                      {r.title}
                      {tab === "imported" && r.legacy_source === "manageengine" && (
                        <Badge variant="outline" className="text-[9px] px-1 border-blue-400/40 text-blue-600 shrink-0">From ManageEngine</Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Avatar className="h-5 w-5"><AvatarFallback className="text-[9px] bg-muted">{initials(r.requester?.full_name)}</AvatarFallback></Avatar>
                      <span className="text-xs truncate">{r.requester?.full_name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground truncate">{r.service?.name}</TableCell>
                  <TableCell>
                    {r.assigned_to ? (
                      <div className="flex items-center gap-1.5">
                        <Avatar className="h-5 w-5"><AvatarFallback className="text-[9px] bg-muted">{initials(r.assigned_to?.full_name)}</AvatarFallback></Avatar>
                        <span className="text-xs truncate">{r.assigned_to?.full_name}</span>
                      </div>
                    ) : <span className="text-xs text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-[10px] px-1.5 whitespace-nowrap" style={{ backgroundColor: `${r.workflow_statuses?.colour}20`, color: r.workflow_statuses?.colour }}>
                      {r.workflow_statuses?.name}
                    </Badge>
                  </TableCell>
                  <TableCell><Badge variant="secondary" className={`text-[10px] px-1.5 ${PRIORITY_COLORS[r.priority]}`}>{r.priority}</Badge></TableCell>
                  <TableCell><SLAProgressBar createdAt={r.created_at} dueAt={r.resolution_due_at} compact /></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(r.updated_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <PaginationControls page={page} totalItems={filtered.length} onPageChange={setPage} />
    </div>
  );
}
