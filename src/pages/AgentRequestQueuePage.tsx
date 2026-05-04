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
  Plus, Search, ShieldAlert, Lock, ChevronUp, ChevronDown,
  ChevronLeft, ChevronRight, X, CheckCircle2,
} from "lucide-react";
import { Tabs } from "@/components/ui/tabs";
import { PriorityDot } from "@/components/atoms/PriorityDot";
import { StatusPill, toneFromStatusName } from "@/components/atoms/StatusPill";

const PRIORITY_BORDER: Record<string, string> = {
  critical: "#DC2626",
  high: "#EA580C",
  medium: "#CA8A04",
  low: "#2563EB",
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

const SectionLabel = ({ children, className = "" }: any) => (
  <div className={`text-[10px] font-bold uppercase tracking-[0.08em] ${className}`} style={{ color: "var(--text-3)" }}>{children}</div>
);

function Avatar24({ name, dashed = false }: { name?: string | null; dashed?: boolean }) {
  if (dashed) {
    return (
      <span
        className="inline-flex h-6 w-6 items-center justify-center rounded-[8px] border border-dashed shrink-0"
        style={{ borderColor: "var(--text-4)" }}
      />
    );
  }
  const initials = (name ?? "?").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  return (
    <span
      className="inline-flex h-6 w-6 items-center justify-center rounded-[8px] text-[10px] font-semibold shrink-0"
      style={{ backgroundColor: "var(--ws-50)", color: "var(--ws)" }}
    >
      {initials}
    </span>
  );
}

function SLACell({ createdAt, dueAt }: { createdAt: string; dueAt: string | null }) {
  if (!dueAt) return <span className="text-xs" style={{ color: "var(--text-4)" }}>—</span>;
  const due = new Date(dueAt).getTime();
  const now = Date.now();
  const created = new Date(createdAt).getTime();
  const total = Math.max(due - created, 1);
  const remaining = due - now;

  if (remaining <= 0) {
    const overdueMs = -remaining;
    const days = Math.floor(overdueMs / 86400000);
    const hours = Math.floor((overdueMs % 86400000) / 3600000);
    return (
      <span className="text-[12px] font-bold tnum" style={{ color: "var(--danger)" }}>
        Overdue {days}d {hours}h
      </span>
    );
  }
  const pct = remaining / total;
  if (pct < 0.25) {
    const hours = Math.floor(remaining / 3600000);
    const days = Math.floor(hours / 24);
    const label = days >= 1 ? `${days}d ${hours % 24}h left` : `${hours}h left`;
    return (
      <span className="text-[12px] font-semibold tnum" style={{ color: "var(--warn)" }}>{label}</span>
    );
  }
  const fillPct = Math.max(0, Math.min(100, ((now - created) / total) * 100));
  return (
    <div className="w-full h-[6px] rounded-[3px]" style={{ backgroundColor: "var(--ok-bg)" }}>
      <div className="h-full rounded-[3px]" style={{ width: `${fillPct}%`, backgroundColor: "var(--ok)" }} />
    </div>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
      style={{ backgroundColor: "var(--ws-50)", color: "var(--ws)" }}
    >
      {label}
      <button onClick={onRemove} className="inline-flex items-center justify-center h-3.5 w-3.5 rounded-full hover:opacity-70" aria-label={`Remove ${label}`}>
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

function EmptyState({ kind }: { kind: "filtered" | "clear" | "unassigned"; }) {
  const wsTint = "var(--ws-50)";
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {kind === "clear" ? (
        <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
          <circle cx="28" cy="28" r="26" fill="var(--ok-bg)" />
          <path d="M18 28l7 7 13-15" stroke="var(--ok)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
          <rect x="8" y="14" width="48" height="36" rx="4" fill={wsTint} />
          <rect x="14" y="22" width="36" height="3" rx="1.5" fill="var(--ws)" opacity="0.4" />
          <rect x="14" y="30" width="24" height="3" rx="1.5" fill="var(--ws)" opacity="0.25" />
          <rect x="14" y="38" width="30" height="3" rx="1.5" fill="var(--ws)" opacity="0.25" />
        </svg>
      )}
      <p className="mt-4 text-[14px]" style={{ color: "var(--text-3)" }}>
        {kind === "filtered" && "No requests match your filters"}
        {kind === "clear" && "Queue is clear — nice work."}
        {kind === "unassigned" && "Nothing waiting for an owner."}
      </p>
    </div>
  );
}

type SortKey = "number" | "title" | "priority" | "updated";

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
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sortKey, setSortKey] = useState<SortKey>("updated");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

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
    const priOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
    const sorted = [...result].sort((a, b) => {
      let va: any, vb: any;
      switch (sortKey) {
        case "number": va = a.request_number ?? ""; vb = b.request_number ?? ""; break;
        case "title": va = a.title ?? ""; vb = b.title ?? ""; break;
        case "priority": va = priOrder[a.priority] ?? 9; vb = priOrder[b.priority] ?? 9; break;
        default: va = new Date(a.updated_at).getTime(); vb = new Date(b.updated_at).getTime();
      }
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [requests, tab, filterStatus, filterPriority, search, user, sortKey, sortDir]);

  const counts = useMemo(() => ({
    all: requests.length,
    mine: requests.filter(r => r.assigned_to_id === user?.id).length,
    unassigned: requests.filter(r => !r.assigned_to_id).length,
    breached: requests.filter(r => r.sla_response_breached || r.sla_resolution_breached).length,
    approval: requests.filter(r => r.approval_status === "pending").length,
  }), [requests, user]);

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const start = filtered.length === 0 ? 0 : page * PAGE_SIZE + 1;
  const end = Math.min((page + 1) * PAGE_SIZE, filtered.length);
  const payPeriod = isPayroll ? getPayPeriod() : null;

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir("asc"); }
  };

  const sortIcon = (k: SortKey) => {
    const active = sortKey === k;
    const Icon = active && sortDir === "asc" ? ChevronUp : ChevronDown;
    return <Icon className="h-3 w-3 inline ml-1" style={{ color: active ? "var(--ws)" : "var(--text-4)" }} />;
  };

  const activeFilters: { key: string; label: string; clear: () => void }[] = [];
  if (filterStatus !== "all") {
    const s = statuses.find(x => x.id === filterStatus);
    activeFilters.push({ key: "status", label: `Status: ${s?.name ?? "—"}`, clear: () => { setFilterStatus("all"); setPage(0); } });
  }
  if (filterPriority !== "all") {
    activeFilters.push({ key: "pri", label: `Priority: ${filterPriority}`, clear: () => { setFilterPriority("all"); setPage(0); } });
  }
  if (search) {
    activeFilters.push({ key: "search", label: `Search: "${search}"`, clear: () => { setSearch(""); setPage(0); } });
  }

  const clearAllFilters = () => { setFilterStatus("all"); setFilterPriority("all"); setSearch(""); setPage(0); };

  const togglePageSelection = () => {
    const allSelected = paged.every(r => selected.has(r.id));
    const next = new Set(selected);
    if (allSelected) paged.forEach(r => next.delete(r.id));
    else paged.forEach(r => next.add(r.id));
    setSelected(next);
  };
  const toggleRow = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const TABS: { value: string; label: string; count?: number; tone?: "danger" }[] = [
    { value: "all", label: "All", count: counts.all },
    { value: "mine", label: "Mine", count: counts.mine },
    { value: "unassigned", label: "Unassigned", count: counts.unassigned },
    { value: "breached", label: "SLA Breached", count: counts.breached, tone: "danger" },
    { value: "approval", label: "Approval", count: counts.approval },
    { value: "recent", label: "Recent" },
  ];
  if (requests.some(r => r.legacy_source === "manageengine")) TABS.push({ value: "imported", label: "ME Import" });
  if (isHR && isTeamLeadOrAdmin) TABS.push({ value: "sensitive", label: "Sensitive" });

  const emptyKind: "filtered" | "clear" | "unassigned" =
    activeFilters.length > 0 ? "filtered"
    : tab === "unassigned" ? "unassigned"
    : "clear";

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{currentWorkspaceShortName} Requests</h1>
        <Button size="sm" onClick={() => navigate("/agent/requests/new")}>
          <Plus className="h-4 w-4 mr-1" /> <span className="hidden sm:inline">New Request</span><span className="sm:hidden">New</span>
        </Button>
      </div>

      {isPayroll && payPeriod && (
        <div className="rounded-lg px-4 py-2.5 flex items-center gap-2" style={{ backgroundColor: "var(--ws-50)", border: "1px solid var(--ws-100)" }}>
          <span className="text-xs font-semibold" style={{ color: "var(--ws)" }}>Current Pay Period:</span>
          <span className="text-xs">{payPeriod.start} — {payPeriod.end}</span>
        </div>
      )}

      {/* Underline tabs */}
      <Tabs value={tab} onValueChange={v => { setTab(v); setPage(0); }}>
        <div className="overflow-x-auto" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex gap-5 w-max md:w-auto">
            {TABS.map(t => {
              const active = tab === t.value;
              return (
                <button
                  key={t.value}
                  onClick={() => { setTab(t.value); setPage(0); }}
                  className="pb-2 text-[13px] whitespace-nowrap transition-colors"
                  style={{
                    color: active ? "var(--ws)" : "var(--text-3)",
                    fontWeight: active ? 600 : 400,
                    borderBottom: active ? "2px solid var(--ws)" : "2px solid transparent",
                    marginBottom: "-1px",
                  }}
                >
                  {t.label}
                  {typeof t.count === "number" && (
                    <span
                      className="ml-1 tnum"
                      style={{ color: t.tone === "danger" && t.count > 0 ? "var(--danger)" : undefined }}
                    >
                      ({t.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </Tabs>

      {/* Filter row */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "var(--text-4)" }} />
          <Input
            placeholder="Search requests..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(0); }}
            className="pl-9 h-9 text-sm rounded-[8px]"
          />
        </div>
        <Select value={filterStatus} onValueChange={v => { setFilterStatus(v); setPage(0); }}>
          <SelectTrigger className="w-[160px] h-9 text-xs rounded-[8px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {statuses.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterPriority} onValueChange={v => { setFilterPriority(v); setPage(0); }}>
          <SelectTrigger className="w-[140px] h-9 text-xs rounded-[8px]"><SelectValue placeholder="Priority" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priorities</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <SectionLabel>Active filters</SectionLabel>
          {activeFilters.map(f => <FilterChip key={f.key} label={f.label} onRemove={f.clear} />)}
          <button onClick={clearAllFilters} className="text-[12px] hover:underline" style={{ color: "var(--ws)" }}>
            Clear all filters
          </button>
        </div>
      )}

      {/* Mobile cards */}
      <div className="md:hidden space-y-2">
        {loading ? Array.from({ length: 5 }).map((_, i) => (
          <Card key={i}><CardContent className="p-3"><div className="h-16 animate-pulse bg-muted rounded" /></CardContent></Card>
        )) : paged.length === 0 ? (
          <EmptyState kind={emptyKind} />
        ) : paged.map(r => (
          <Card
            key={r.id}
            className="active:opacity-80 transition-colors cursor-pointer overflow-hidden"
            style={{ borderLeft: `3px solid ${PRIORITY_BORDER[r.priority] ?? PRIORITY_BORDER.medium}` }}
            onClick={() => navigate(`/agent/requests/${r.id}`)}
          >
            <CardContent className="p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-mono font-semibold rounded px-1.5 py-0.5" style={{ backgroundColor: "var(--ws-50)", color: "var(--ws)" }}>
                  {r.request_number}
                </span>
                <StatusPill label={r.workflow_statuses?.name ?? "—"} tone={toneFromStatusName(r.workflow_statuses?.name)} />
              </div>
              <p className="text-sm font-medium line-clamp-1 flex items-center gap-1">
                {r.is_sensitive && <ShieldAlert className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--danger)" }} />}
                {r.title}
              </p>
              {r.service?.catalogue_groups?.name && (
                <div className="text-[11px]" style={{ color: "var(--text-3)" }}>{r.service.catalogue_groups.name}</div>
              )}
              <div className="flex items-center gap-3 text-xs" style={{ color: "var(--text-3)" }}>
                <span className="truncate">{r.requester?.full_name}</span>
                <span className="inline-flex items-center gap-1.5"><PriorityDot priority={r.priority} /> <span className="capitalize">{r.priority}</span></span>
                {r.resolution_due_at && (
                  <div className="ml-auto shrink-0 w-24"><SLACell createdAt={r.created_at} dueAt={r.resolution_due_at} /></div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block rounded-lg overflow-hidden border" style={{ borderColor: "hsl(var(--border))" }}>
        <table className="w-full" style={{ borderCollapse: "collapse" }}>
          <thead style={{ backgroundColor: "var(--surface-2)", borderBottom: "1px solid hsl(var(--border))" }}>
            <tr>
              <th className="w-[36px] px-3 py-2 text-left">
                <input
                  type="checkbox"
                  className="cursor-pointer"
                  checked={paged.length > 0 && paged.every(r => selected.has(r.id))}
                  onChange={togglePageSelection}
                />
              </th>
              {[
                { k: "number" as SortKey, label: "Number", w: "96px" },
                { k: "title" as SortKey, label: "Title", w: "auto" },
                { k: null, label: "Requester", w: "140px" },
                { k: null, label: "Assigned", w: "140px" },
                { k: "priority" as SortKey, label: "Priority", w: "80px" },
                { k: null, label: "SLA", w: "120px" },
                { k: null, label: "Status", w: "110px" },
              ].map((c) => (
                <th
                  key={c.label}
                  className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-[0.08em] select-none"
                  style={{ color: "var(--text-3)", width: c.w === "auto" ? undefined : c.w }}
                >
                  {c.k ? (
                    <button onClick={() => toggleSort(c.k as SortKey)} className="inline-flex items-center hover:text-foreground">
                      {c.label}{sortIcon(c.k as SortKey)}
                    </button>
                  ) : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? Array.from({ length: 6 }).map((_, i) => (
              <tr key={i} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <td colSpan={8} className="px-3 py-3"><div className="h-4 bg-muted rounded animate-pulse" /></td>
              </tr>
            )) : paged.length === 0 ? (
              <tr><td colSpan={8}><EmptyState kind={emptyKind} /></td></tr>
            ) : paged.map(r => {
              const borderColor = PRIORITY_BORDER[r.priority] ?? PRIORITY_BORDER.medium;
              const isSelected = selected.has(r.id);
              return (
                <tr
                  key={r.id}
                  className="cursor-pointer transition-colors group"
                  style={{
                    height: "44px",
                    borderBottom: "1px solid hsl(var(--border))",
                    boxShadow: `inset 3px 0 0 0 ${borderColor}`,
                    backgroundColor: isSelected ? "var(--ws-tint)" : undefined,
                  }}
                  onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.backgroundColor = "var(--ws-tint)"; }}
                  onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.backgroundColor = ""; }}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("input,button")) return;
                    navigate(`/agent/requests/${r.id}`);
                  }}
                >
                  <td className="px-3" onClick={e => e.stopPropagation()}>
                    <input type="checkbox" className="cursor-pointer" checked={isSelected} onChange={() => toggleRow(r.id)} />
                  </td>
                  <td className="px-3">
                    <span
                      className="inline-block font-mono text-[11.5px] font-semibold rounded px-1.5 py-0.5 whitespace-nowrap"
                      style={{ backgroundColor: "var(--ws-50)", color: "var(--ws)" }}
                    >
                      {r.request_number}
                    </span>
                  </td>
                  <td className="px-3 max-w-0">
                    <div className="flex items-center gap-1.5 text-[13.5px] font-medium truncate" style={{ color: "var(--text)" }}>
                      {r.is_sensitive && <ShieldAlert className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--danger)" }} />}
                      {r.is_confidential && <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--warn)" }} />}
                      <span className="truncate">{r.title}</span>
                    </div>
                    {r.service?.catalogue_groups?.name && (
                      <div className="text-[11px] truncate" style={{ color: "var(--text-3)" }}>{r.service.catalogue_groups.name}</div>
                    )}
                  </td>
                  <td className="px-3">
                    <div className="flex items-center gap-2">
                      <Avatar24 name={r.requester?.full_name} />
                      <span className="text-[12px] truncate">{r.requester?.full_name}</span>
                    </div>
                  </td>
                  <td className="px-3">
                    {r.assigned_to ? (
                      <div className="flex items-center gap-2">
                        <Avatar24 name={r.assigned_to.full_name} />
                        <span className="text-[12px] truncate">{r.assigned_to.full_name}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Avatar24 dashed />
                        <span className="text-[12px] italic" style={{ color: "var(--text-4)" }}>Unassigned</span>
                      </div>
                    )}
                  </td>
                  <td className="px-3">
                    <span className="inline-flex items-center gap-1.5 text-[12px] capitalize">
                      <PriorityDot priority={r.priority} /> {r.priority}
                    </span>
                  </td>
                  <td className="px-3">
                    <SLACell createdAt={r.created_at} dueAt={r.resolution_due_at} />
                  </td>
                  <td className="px-3">
                    <StatusPill label={r.workflow_statuses?.name ?? "—"} tone={toneFromStatusName(r.workflow_statuses?.name)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-[12px]" style={{ color: "var(--text-3)" }}>
            Showing {start}–{end} of {filtered.length} requests
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 rounded-[8px]" disabled={page === 0} onClick={() => setPage(page - 1)}>
              <ChevronLeft className="h-3.5 w-3.5 mr-1" /> Previous
            </Button>
            <span className="text-[12px] font-semibold tnum px-2" style={{ color: "var(--ws)" }}>
              {page + 1} <span style={{ color: "var(--text-4)" }}>/ {totalPages}</span>
            </span>
            <Button variant="outline" size="sm" className="h-8 rounded-[8px]" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>
              Next <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 px-5 py-3 rounded-[12px]"
          style={{
            bottom: "20px",
            backgroundColor: "var(--ws-dark)",
            color: "#fff",
            boxShadow: "var(--shadow-3)",
            minWidth: "min(640px, 92vw)",
          }}
        >
          <span className="text-[13px] font-semibold">{selected.size} selected</span>
          <div className="flex items-center gap-2">
            {["Assign", "Change Priority", "Change Status", "Export"].map(a => (
              <button
                key={a}
                className="h-8 px-3 text-[12px] font-medium rounded-[7px] border transition-colors hover:bg-white/10"
                style={{ borderColor: "rgba(255,255,255,0.4)", color: "#fff" }}
              >
                {a}
              </button>
            ))}
          </div>
          <button
            onClick={() => setSelected(new Set())}
            className="ml-auto text-[12px] hover:text-white"
            style={{ color: "rgba(255,255,255,0.6)" }}
          >
            Clear selection ×
          </button>
        </div>
      )}
    </div>
  );
}
