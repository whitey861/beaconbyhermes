import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search, CheckCircle2, Circle, Clock, UserCircle2, ChevronRight, Activity } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

interface RequestRow {
  id: string;
  request_number: string;
  title: string;
  workspace_id: string;
  priority: string;
  status_id: string | null;
  assigned_to_id: string | null;
  created_at: string | null;
  updated_at: string | null;
  workflow_statuses: { id: string; name: string; colour: string | null; is_resolved?: boolean; is_closed?: boolean } | null;
  workspaces: { slug: string; short_name: string; colour: string | null } | null;
  assignee: { full_name: string | null } | null;
}

interface HistoryRow {
  id: string;
  request_id: string;
  change_type: string;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  note: string | null;
  created_at: string;
}

const PRIORITY_COLOURS: Record<string, string> = {
  critical: "#EF4444", high: "#F59E0B", medium: "#3B82F6", low: "#6B7280",
};

const FILTERS = ["All", "Active", "Resolved", "Closed"] as const;
type Filter = typeof FILTERS[number];

export default function RequestTrackingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [historyByReq, setHistoryByReq] = useState<Record<string, HistoryRow[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      const { data: reqs } = await supabase
        .from("requests")
        .select(`
          id, request_number, title, workspace_id, priority, status_id, assigned_to_id, created_at, updated_at,
          workflow_statuses(id, name, colour, is_resolved, is_closed),
          workspaces(slug, short_name, colour),
          assignee:profiles!requests_assigned_to_id_fkey(full_name)
        `)
        .eq("requester_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(50);

      if (cancelled) return;
      const list = (reqs as any[] | null) ?? [];
      setRequests(list as RequestRow[]);

      if (list.length > 0) {
        const ids = list.map(r => r.id);
        const { data: hist } = await supabase
          .from("request_history")
          .select("id, request_id, change_type, field_name, old_value, new_value, note, created_at")
          .in("request_id", ids)
          .order("created_at", { ascending: true });
        const grouped: Record<string, HistoryRow[]> = {};
        (hist ?? []).forEach((h: any) => {
          (grouped[h.request_id] ||= []).push(h);
        });
        if (!cancelled) setHistoryByReq(grouped);
      }
      if (!cancelled) setIsLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  const filtered = useMemo(() => {
    return requests.filter(r => {
      const s = r.workflow_statuses;
      if (filter === "Active" && (s?.is_resolved || s?.is_closed)) return false;
      if (filter === "Resolved" && !s?.is_resolved) return false;
      if (filter === "Closed" && !s?.is_closed) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!r.title.toLowerCase().includes(q) && !r.request_number.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [requests, filter, search]);

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-0 py-6 md:py-8 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 600, color: "var(--text)" }}>
            Request Tracking
          </h1>
          <p style={{ fontSize: 13, color: "var(--text-3)", marginTop: 4 }}>
            Status timeline and current assignee for every request you've submitted
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "var(--text-3)" }} />
          <Input
            placeholder="Search by title or request number…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-10"
            style={{ borderRadius: 10, background: "white" }}
          />
        </div>
        <div className="flex gap-1 border-b" style={{ borderColor: "var(--border)" }}>
          {FILTERS.map(f => {
            const active = filter === f;
            return (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className="px-3 py-2 text-sm transition-colors"
                style={{
                  color: active ? "var(--ws, var(--bcn-primary))" : "var(--text-3)",
                  fontWeight: active ? 600 : 500,
                  borderBottom: `2px solid ${active ? "var(--ws, var(--bcn-primary))" : "transparent"}`,
                  marginBottom: -1,
                }}
              >
                {f}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-44 w-full rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20" style={{ color: "var(--text-3)" }}>
          <Activity className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">No requests match the current filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(req => (
            <RequestTrackingCard
              key={req.id}
              req={req}
              history={historyByReq[req.id] ?? []}
              onOpen={() => navigate(`/portal/requests/${req.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function RequestTrackingCard({
  req, history, onOpen,
}: { req: RequestRow; history: HistoryRow[]; onOpen: () => void }) {
  const status = req.workflow_statuses;
  const ws = req.workspaces;
  const assignee = req.assignee?.full_name;

  // Build timeline: created → status changes → resolved/closed (if any)
  const statusChanges = history.filter(h => h.field_name === "status" || h.change_type === "status_change");

  type Step = { label: string; at: string; current?: boolean; done: boolean; note?: string | null };
  const steps: Step[] = [];
  if (req.created_at) {
    steps.push({ label: "Submitted", at: req.created_at, done: true });
  }
  statusChanges.forEach(h => {
    steps.push({
      label: h.new_value || "Status updated",
      at: h.created_at,
      done: true,
      note: h.note,
    });
  });
  if (steps.length > 0) steps[steps.length - 1].current = true;

  // If timeline has no status events, current status pill stands as the current step
  if (statusChanges.length === 0 && status) {
    steps.push({
      label: status.name,
      at: req.updated_at || req.created_at || new Date().toISOString(),
      done: true,
      current: true,
    });
  }

  const accent = ws?.colour || "var(--ws, var(--bcn-primary))";
  const initials = (assignee || "?").split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <article
      className="bg-white"
      style={{
        borderRadius: 12,
        border: "1px solid var(--border)",
        borderLeft: `3px solid ${accent}`,
        padding: "16px 18px",
      }}
    >
      {/* Top row */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <button onClick={onOpen} className="text-left flex-1 min-w-0 group">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="font-mono text-xs px-2 py-0.5 rounded"
              style={{ background: `${accent}14`, color: accent }}
            >
              {req.request_number}
            </span>
            <span style={{ fontSize: 12, color: "var(--text-3)" }}>{ws?.short_name}</span>
            {req.priority && (
              <Badge variant="secondary" className="text-2xs capitalize" style={{ color: PRIORITY_COLOURS[req.priority] }}>
                {req.priority}
              </Badge>
            )}
          </div>
          <h3 className="mt-1.5 font-medium text-[15px] truncate group-hover:underline" style={{ color: "var(--text)" }}>
            {req.title}
          </h3>
        </button>
        <div className="flex items-center gap-3 flex-shrink-0">
          {status && (
            <span
              className="text-xs px-2.5 py-1 rounded-full"
              style={{
                background: status.colour ? `${status.colour}14` : "var(--surface-3)",
                color: status.colour || "var(--text-2)",
                border: `1px solid ${status.colour ? `${status.colour}40` : "var(--border)"}`,
              }}
            >
              {status.name}
            </span>
          )}
          <button
            onClick={onOpen}
            className="p-1 rounded hover:bg-[var(--surface-2)] transition-colors"
            aria-label="Open request"
          >
            <ChevronRight className="h-4 w-4" style={{ color: "var(--text-3)" }} />
          </button>
        </div>
      </div>

      {/* Assignee row */}
      <div
        className="mt-3 flex items-center gap-3 px-3 py-2 rounded-lg"
        style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
      >
        <Avatar className="h-7 w-7">
          <AvatarFallback className="text-[11px]" style={{ background: accent, color: "white" }}>
            {assignee ? initials : <UserCircle2 className="h-4 w-4" />}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <div style={{ fontSize: 11, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: 0.4 }}>
            Current assignee
          </div>
          <div className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>
            {assignee || "Unassigned — pending triage"}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1.5 text-xs" style={{ color: "var(--text-3)" }}>
          <Clock className="h-3.5 w-3.5" />
          {req.updated_at && `Updated ${formatDistanceToNow(new Date(req.updated_at), { addSuffix: true })}`}
        </div>
      </div>

      {/* Timeline */}
      <div className="mt-4">
        <div style={{ fontSize: 11, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 8 }}>
          Status timeline
        </div>
        <ol className="relative pl-5">
          <span
            className="absolute left-[7px] top-1 bottom-1 w-px"
            style={{ background: "var(--border)" }}
            aria-hidden
          />
          {steps.map((s, i) => {
            const Icon = s.current ? Circle : CheckCircle2;
            const colour = s.current ? accent : "var(--ok, #10B981)";
            return (
              <li key={i} className="relative pb-3 last:pb-0">
                <span
                  className="absolute -left-5 top-0.5 flex items-center justify-center"
                  style={{ width: 14, height: 14, background: "white", borderRadius: 999 }}
                >
                  <Icon
                    className="h-3.5 w-3.5"
                    style={{ color: colour, fill: s.current ? "transparent" : `${colour}22` }}
                    strokeWidth={s.current ? 2.5 : 2}
                  />
                </span>
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    className="text-sm"
                    style={{
                      color: s.current ? "var(--text)" : "var(--text-2)",
                      fontWeight: s.current ? 600 : 500,
                    }}
                  >
                    {s.label}
                    {s.current && (
                      <span
                        className="ml-2 text-[10px] px-1.5 py-0.5 rounded"
                        style={{ background: `${accent}1a`, color: accent, fontWeight: 600, letterSpacing: 0.3 }}
                      >
                        CURRENT
                      </span>
                    )}
                  </span>
                  <span style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "var(--font-mono, ui-monospace)" }}>
                    {format(new Date(s.at), "d MMM yyyy · HH:mm")}
                  </span>
                </div>
                {s.note && (
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>{s.note}</p>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </article>
  );
}