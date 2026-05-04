import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Bug, Link2 } from "lucide-react";
import { PaginationControls, paginate } from "@/components/PaginationControls";
import { StatusPill, toneFromStatusName } from "@/components/atoms/StatusPill";

const STATUS_BORDER: Record<string, string> = {
  open: "var(--ws)",
  investigating: "var(--ws)",
  root_cause_identified: "var(--warn)",
  resolved: "var(--ok)",
  closed: "var(--text-4)",
};

const STATUS_LABEL: Record<string, string> = {
  open: "Open",
  investigating: "Investigating",
  root_cause_identified: "Root cause identified",
  resolved: "Resolved",
  closed: "Closed",
};

const PRIORITY_DOT: Record<string, string> = {
  critical: "var(--danger)",
  high: "#EA580C",
  medium: "var(--warn)",
  low: "var(--ok)",
};

const TABS = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "investigating", label: "Investigating" },
  { key: "known_error", label: "Known Errors" },
  { key: "resolved", label: "Resolved" },
];

function initials(name?: string) {
  if (!name) return "?";
  return name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase();
}

export default function ProblemListPage() {
  const { currentWorkspaceId } = useWorkspace();
  const navigate = useNavigate();
  const [problems, setProblems] = useState<any[]>([]);
  const [incidentCounts, setIncidentCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!currentWorkspaceId) return;
    setLoading(true);
    supabase
      .from("itil_problems")
      .select("*, assigned_to:assigned_to_id(full_name)")
      .eq("workspace_id", currentWorkspaceId)
      .order("created_at", { ascending: false })
      .then(({ data }) => { setProblems(data || []); setLoading(false); });
  }, [currentWorkspaceId]);

  useEffect(() => {
    if (problems.length === 0) return;
    supabase.from("itil_problem_requests").select("problem_id").in("problem_id", problems.map(p => p.id))
      .then(({ data }) => {
        const counts: Record<string, number> = {};
        data?.forEach((r: any) => { counts[r.problem_id] = (counts[r.problem_id] || 0) + 1; });
        setIncidentCounts(counts);
      });
  }, [problems]);

  const filtered = useMemo(() => problems.filter(p => {
    if (tab === "known_error" && !p.is_known_error) return false;
    if (!["all", "known_error"].includes(tab) && p.status !== tab) return false;
    if (search) {
      const s = search.toLowerCase();
      return p.title?.toLowerCase().includes(s) || p.problem_number?.toLowerCase().includes(s);
    }
    return true;
  }), [problems, tab, search]);

  const visible = paginate(filtered, page);

  return (
    <div className="max-w-6xl mx-auto px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <h1 className="font-display" style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)" }}>Problems</h1>
        <Button onClick={() => navigate("/agent/problems/new")} style={{ backgroundColor: "var(--ws)", color: "var(--ws-text)", height: 36, borderRadius: 8 }} className="hover:opacity-90">
          <Plus className="h-4 w-4 mr-1.5" /> New Problem
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "var(--ws)" }} />
        <Input placeholder="Search problems…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 36, height: 40, borderRadius: 10 }} />
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: "1px solid hsl(var(--border))" }} className="flex gap-1 overflow-x-auto">
        {TABS.map(t => {
          const active = tab === t.key;
          const count = t.key === "all"
            ? problems.length
            : t.key === "known_error"
              ? problems.filter(p => p.is_known_error).length
              : problems.filter(p => p.status === t.key).length;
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

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-24 animate-pulse bg-muted rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16" style={{ color: "var(--text-3)" }}>
          <Bug className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p style={{ fontSize: 14, fontWeight: 500 }}>No problems found</p>
          <p style={{ fontSize: 12, marginTop: 4 }}>That's a good thing.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map(p => {
            const accent = p.is_known_error ? "var(--warn)" : (STATUS_BORDER[p.status] || "var(--text-3)");
            const priorityColour = PRIORITY_DOT[p.priority] || "var(--text-4)";
            const incidents = incidentCounts[p.id] ?? 0;
            return (
              <button
                key={p.id}
                onClick={() => navigate(`/agent/problems/${p.id}`)}
                className="w-full text-left transition-all hover:shadow-md"
                style={{
                  background: "var(--surface)",
                  border: "1px solid hsl(var(--border))",
                  borderLeft: `3px solid ${accent}`,
                  borderRadius: 12,
                  padding: "14px 18px",
                }}
              >
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span style={{
                    fontFamily: "ui-monospace, SFMono-Regular, monospace",
                    fontSize: 11.5, fontWeight: 600, color: "var(--ws)",
                    background: "var(--ws-50)", padding: "2px 8px", borderRadius: 6,
                  }}>{p.problem_number}</span>
                  <StatusPill label={STATUS_LABEL[p.status] || p.status} tone={toneFromStatusName(p.status)} />
                  {p.is_known_error && (
                    <span style={{
                      fontSize: 11, fontWeight: 600, color: "var(--warn)",
                      background: "var(--warn-bg)", padding: "2px 8px", borderRadius: 999,
                    }}>Known Error</span>
                  )}
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--text-3)", textTransform: "capitalize" }}>
                    <span style={{ width: 8, height: 8, borderRadius: 999, background: priorityColour }} />
                    {p.priority}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="flex-1 truncate" style={{ fontSize: 15, fontWeight: 600, color: "var(--text)" }}>{p.title}</span>
                  {p.assigned_to && (
                    <div className="flex items-center gap-1.5">
                      <div style={{
                        width: 24, height: 24, borderRadius: 999,
                        background: "var(--ws-50)", color: "var(--ws)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 10, fontWeight: 600,
                      }}>{initials(p.assigned_to.full_name)}</div>
                      <span style={{ fontSize: 12, color: "var(--text-2)" }}>{p.assigned_to.full_name}</span>
                    </div>
                  )}
                </div>

                {incidents > 0 && (
                  <div className="mt-2">
                    <span style={{
                      fontSize: 10, color: "var(--text-3)",
                      background: "var(--surface-3)", padding: "2px 8px", borderRadius: 4,
                    }} className="inline-flex items-center gap-1">
                      <Link2 size={10} /> {incidents} linked incident{incidents !== 1 ? "s" : ""}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      <PaginationControls page={page} totalItems={filtered.length} onPageChange={setPage} />
    </div>
  );
}
