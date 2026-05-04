import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Calendar as CalendarIcon, GitBranch } from "lucide-react";
import { PaginationControls, paginate } from "@/components/PaginationControls";
import { StatusPill, toneFromStatusName } from "@/components/atoms/StatusPill";

const TYPE_BORDER: Record<string, string> = {
  standard: "var(--ws-it, #1B4F8A)",
  normal: "var(--warn)",
  emergency: "var(--danger)",
};

const TYPE_TINT_BG: Record<string, string> = {
  standard: "var(--ws-50)",
  normal: "var(--warn-bg)",
  emergency: "var(--danger-bg)",
};
const TYPE_TINT_FG: Record<string, string> = {
  standard: "var(--ws)",
  normal: "var(--warn)",
  emergency: "var(--danger)",
};

const RISK_TINT: Record<string, { bg: string; fg: string; label: string }> = {
  low:    { bg: "var(--ok-bg)",     fg: "var(--ok)",     label: "Low risk" },
  medium: { bg: "var(--warn-bg)",   fg: "var(--warn)",   label: "Medium risk" },
  high:   { bg: "var(--danger-bg)", fg: "var(--danger)", label: "High risk" },
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft", submitted: "Submitted", under_review: "Under Review",
  approved: "Approved", rejected: "Rejected", scheduled: "Scheduled",
  in_progress: "In Progress", completed: "Completed", failed: "Failed", cancelled: "Cancelled",
};

const TABS = [
  { key: "all",          label: "All" },
  { key: "draft",        label: "Draft" },
  { key: "under_review", label: "Under Review" },
  { key: "approved",     label: "Approved" },
  { key: "scheduled",    label: "Scheduled" },
  { key: "in_progress",  label: "In Progress" },
  { key: "completed",    label: "Completed" },
];

function initials(name?: string) {
  if (!name) return "?";
  return name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase();
}

export default function ChangeListPage() {
  const { currentWorkspaceId } = useWorkspace();
  const navigate = useNavigate();
  const [changes, setChanges] = useState<any[]>([]);
  const [approvalCounts, setApprovalCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!currentWorkspaceId) return;
    setLoading(true);
    supabase
      .from("itil_changes")
      .select("*, assigned_to:assigned_to_id(full_name), requester:requester_id(full_name)")
      .eq("workspace_id", currentWorkspaceId)
      .order("created_at", { ascending: false })
      .then(({ data }) => { setChanges(data || []); setLoading(false); });
  }, [currentWorkspaceId]);

  useEffect(() => {
    if (changes.length === 0) return;
    supabase.from("itil_change_approvals")
      .select("change_id, status")
      .in("change_id", changes.map(c => c.id))
      .eq("status", "pending")
      .then(({ data }) => {
        const counts: Record<string, number> = {};
        data?.forEach((a: any) => { counts[a.change_id] = (counts[a.change_id] || 0) + 1; });
        setApprovalCounts(counts);
      });
  }, [changes]);

  const filtered = useMemo(() => changes.filter(c => {
    if (tab !== "all" && c.status !== tab) return false;
    if (search) {
      const s = search.toLowerCase();
      return c.title?.toLowerCase().includes(s) || c.change_number?.toLowerCase().includes(s);
    }
    return true;
  }), [changes, tab, search]);

  const visible = paginate(filtered, page);

  return (
    <div className="max-w-6xl mx-auto px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <h1 className="font-display" style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)" }}>Changes</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate("/agent/changes/calendar")} style={{ height: 36, borderRadius: 8 }}>
            <CalendarIcon className="h-4 w-4 mr-1.5" /> Calendar
          </Button>
          <Button onClick={() => navigate("/agent/changes/new")} style={{ backgroundColor: "var(--ws)", color: "var(--ws-text)", height: 36, borderRadius: 8 }} className="hover:opacity-90">
            <Plus className="h-4 w-4 mr-1.5" /> New Change
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "var(--ws)" }} />
        <Input
          placeholder="Search changes…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ paddingLeft: 36, height: 40, borderRadius: 10 }}
        />
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: "1px solid hsl(var(--border))" }} className="flex gap-1 overflow-x-auto">
        {TABS.map(t => {
          const active = tab === t.key;
          const count = t.key === "all" ? changes.length : changes.filter(c => c.status === t.key).length;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                padding: "10px 14px",
                fontSize: 13,
                fontWeight: active ? 600 : 500,
                color: active ? "var(--ws)" : "var(--text-3)",
                borderBottom: active ? "2px solid var(--ws)" : "2px solid transparent",
                marginBottom: -1,
                whiteSpace: "nowrap",
                background: "transparent",
              }}
            >
              {t.label} <span style={{ color: active ? "var(--ws)" : "var(--text-4)", fontWeight: 500 }}>({count})</span>
            </button>
          );
        })}
      </div>

      {/* Cards */}
      {loading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-24 animate-pulse bg-muted rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16" style={{ color: "var(--text-3)" }}>
          <GitBranch className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p style={{ fontSize: 14, fontWeight: 500 }}>No changes found</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map(c => {
            const accent = TYPE_BORDER[c.type] || "var(--text-3)";
            const typeBg = TYPE_TINT_BG[c.type] || "var(--surface-3)";
            const typeFg = TYPE_TINT_FG[c.type] || "var(--text-2)";
            const risk = RISK_TINT[c.risk_level];
            const pending = approvalCounts[c.id] || 0;
            const start = c.planned_start ? new Date(c.planned_start) : null;
            const end = c.planned_end ? new Date(c.planned_end) : null;
            return (
              <button
                key={c.id}
                onClick={() => navigate(`/agent/changes/${c.id}`)}
                className="w-full text-left transition-all hover:shadow-md"
                style={{
                  background: "var(--surface)",
                  border: "1px solid hsl(var(--border))",
                  borderLeft: `3px solid ${accent}`,
                  borderRadius: 12,
                  padding: "14px 18px",
                }}
              >
                {/* Row 1 */}
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span style={{
                    fontFamily: "ui-monospace, SFMono-Regular, monospace",
                    fontSize: 11.5, fontWeight: 600, color: "var(--ws)",
                    background: "var(--ws-50)", padding: "2px 8px", borderRadius: 6,
                  }}>{c.change_number}</span>
                  <span style={{
                    fontSize: 11, fontWeight: 600, color: typeFg,
                    background: typeBg, padding: "2px 8px", borderRadius: 5, textTransform: "capitalize",
                  }}>{c.type}</span>
                  <StatusPill label={STATUS_LABEL[c.status] || c.status} tone={toneFromStatusName(c.status)} />
                  {risk && (
                    <span style={{
                      fontSize: 11, fontWeight: 600, color: risk.fg,
                      background: risk.bg, padding: "2px 8px", borderRadius: 999,
                    }}>{risk.label}</span>
                  )}
                </div>

                {/* Row 2 */}
                <div className="flex items-center gap-3">
                  <span className="flex-1 truncate" style={{ fontSize: 15, fontWeight: 600, color: "var(--text)" }}>{c.title}</span>
                  {c.assigned_to && (
                    <div className="flex items-center gap-1.5">
                      <div style={{
                        width: 24, height: 24, borderRadius: 999,
                        background: "var(--ws-50)", color: "var(--ws)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 10, fontWeight: 600,
                      }}>{initials(c.assigned_to.full_name)}</div>
                      <span style={{ fontSize: 12, color: "var(--text-2)" }}>{c.assigned_to.full_name}</span>
                    </div>
                  )}
                </div>

                {/* Row 3 */}
                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                  <CalendarIcon size={12} style={{ color: "var(--text-3)" }} />
                  {start ? (
                    <span style={{ fontFamily: "ui-monospace, SFMono-Regular, monospace", fontSize: 12, color: "var(--text-3)" }}>
                      {start.toLocaleDateString("en-AU", { day: "2-digit", month: "short", year: "numeric" })} {start.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
                      {end && (<> → {end.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}</>)}
                    </span>
                  ) : (
                    <span style={{ fontSize: 12, color: "var(--text-4)" }}>No window scheduled</span>
                  )}
                  {pending > 0 && (
                    <span style={{
                      fontSize: 11, fontWeight: 600, color: "var(--warn)",
                      background: "var(--warn-bg)", padding: "2px 8px", borderRadius: 999,
                      marginLeft: "auto",
                    }}>
                      {pending} approval{pending !== 1 ? "s" : ""} pending
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <PaginationControls page={page} totalItems={filtered.length} onPageChange={setPage} />
    </div>
  );
}
