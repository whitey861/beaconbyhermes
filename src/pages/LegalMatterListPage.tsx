import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusPill, toneFromStatusName } from "@/components/atoms/StatusPill";
import { Briefcase, Plus, Scale, Search, FileText, Mail } from "lucide-react";

const LEGAL = "#1E3A8A";
const LEGAL_50 = "#EEF1FA";

const STATUS_LABELS: Record<string, string> = {
  intake: "Intake",
  active: "Active",
  pending_external: "Pending External",
  pending_client: "Pending Client",
  under_review: "Under Review",
  resolved: "Resolved",
  closed: "Closed",
  exported: "In TRIM",
};

const STATUS_BORDER: Record<string, string> = {
  intake: "#2563EB",
  active: LEGAL,
  pending_external: "#D97706",
  pending_client: "#D97706",
  under_review: "#8B5CF6",
  resolved: "#059669",
  closed: "#9CA3AF",
  exported: "#059669",
};

const TYPE_LABELS: Record<string, string> = {
  contract: "Contract", legal_advice: "Legal Advice", employment: "Employment",
  planning: "Planning", foi_gipa: "FOI/GIPA", litigation: "Litigation",
  compliance: "Compliance", property: "Property", insurance: "Insurance",
  procurement: "Procurement", governance: "Governance", other: "Other",
};

const TABS: { key: string; label: string }[] = [
  { key: "all", label: "All" },
  { key: "intake", label: "Intake" },
  { key: "active_group", label: "Active" },
  { key: "pending_group", label: "Pending" },
  { key: "resolved", label: "Resolved" },
  { key: "closed", label: "Closed" },
  { key: "exported", label: "Exported" },
];

function initials(name?: string) {
  if (!name) return "?";
  return name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase();
}

export default function LegalMatterListPage() {
  const navigate = useNavigate();
  const { currentWorkspaceId } = useWorkspace();
  const [matters, setMatters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("active_group");

  useEffect(() => {
    if (!currentWorkspaceId) return;
    setLoading(true);
    supabase
      .from("legal_matters")
      .select(`
        *,
        assigned_to:assigned_to_id(full_name, avatar_url),
        requesting_dept:requesting_department_id(name),
        documents:legal_matter_documents(id, document_type)
      `)
      .eq("workspace_id", currentWorkspaceId)
      .order("created_at", { ascending: false })
      .then(({ data }) => { setMatters(data || []); setLoading(false); });
  }, [currentWorkspaceId]);

  const filtered = useMemo(() => matters.filter(m => {
    if (tab === "active_group" && !["active", "under_review"].includes(m.status)) return false;
    if (tab === "pending_group" && !["pending_external", "pending_client"].includes(m.status)) return false;
    if (!["all", "active_group", "pending_group"].includes(tab) && m.status !== tab) return false;
    if (search) {
      const q = search.toLowerCase();
      return m.matter_number.toLowerCase().includes(q) || m.title.toLowerCase().includes(q);
    }
    return true;
  }), [matters, tab, search]);

  return (
    <div data-ws="legal" className="max-w-6xl mx-auto px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display" style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)" }}>Legal Matters</h1>
          <p style={{ fontSize: 13, color: "var(--text-3)", marginTop: 4 }}>Active cases and matter register</p>
        </div>
        <Button
          onClick={() => navigate("/agent/matters/new")}
          style={{ backgroundColor: LEGAL, color: "#fff", height: 36, borderRadius: 8 }}
          className="hover:opacity-90"
        >
          <Plus className="h-4 w-4 mr-1.5" /> New Matter
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: LEGAL }} />
        <Input
          placeholder="Search by number or title…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ paddingLeft: 36, height: 40, borderRadius: 10 }}
        />
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: "1px solid hsl(var(--border))" }} className="flex gap-1 overflow-x-auto">
        {TABS.map(t => {
          const active = tab === t.key;
          const count = matters.filter(m => {
            if (t.key === "all") return true;
            if (t.key === "active_group") return ["active", "under_review"].includes(m.status);
            if (t.key === "pending_group") return ["pending_external", "pending_client"].includes(m.status);
            return m.status === t.key;
          }).length;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                padding: "10px 14px",
                fontSize: 13,
                fontWeight: active ? 600 : 500,
                color: active ? LEGAL : "var(--text-3)",
                borderBottom: active ? `2px solid ${LEGAL}` : "2px solid transparent",
                marginBottom: -1,
                whiteSpace: "nowrap",
                background: "transparent",
              }}
            >
              {t.label} <span style={{ color: active ? LEGAL : "var(--text-4)", fontWeight: 500 }}>({count})</span>
            </button>
          );
        })}
      </div>

      {/* Cards */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-24 animate-pulse bg-muted rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16" style={{ color: "var(--text-3)" }}>
          <Briefcase className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p style={{ fontSize: 14, fontWeight: 500 }}>No matters found</p>
          <p style={{ fontSize: 12, marginTop: 4 }}>Create a new matter or adjust your filters.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map(m => {
            const accent = STATUS_BORDER[m.status] || "#9CA3AF";
            const deadline = m.statutory_deadline ? new Date(m.statutory_deadline) : null;
            const now = Date.now();
            const isOverdue = deadline && deadline.getTime() < now && !["closed", "exported", "resolved"].includes(m.status);
            const isNear = deadline && !isOverdue && (deadline.getTime() - now) < 7 * 86400000;
            const docCount = (m.documents || []).filter((d: any) => d.document_type !== "email").length;
            const emailCount = (m.documents || []).filter((d: any) => d.document_type === "email").length;
            return (
              <button
                key={m.id}
                onClick={() => navigate(`/agent/matters/${m.id}`)}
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
                    fontSize: 11.5, fontWeight: 600, color: LEGAL,
                    background: LEGAL_50, padding: "2px 8px", borderRadius: 6,
                  }}>{m.matter_number}</span>
                  <span style={{
                    fontSize: 11, color: "var(--text-2)",
                    background: "var(--surface-3)", padding: "2px 8px", borderRadius: 5,
                  }}>{TYPE_LABELS[m.matter_type] || m.matter_type}</span>
                  <StatusPill label={STATUS_LABELS[m.status] || m.status} tone={toneFromStatusName(m.status)} />
                  {m.is_privileged && <Scale size={12} style={{ color: "#D97706" }} aria-label="Privileged" />}
                </div>

                {/* Row 2 */}
                <div className="flex items-center gap-3">
                  <span className="flex-1 truncate" style={{ fontSize: 15, fontWeight: 600, color: "var(--text)" }}>{m.title}</span>
                  {m.assigned_to && (
                    <div className="flex items-center gap-1.5">
                      <div style={{
                        width: 24, height: 24, borderRadius: 999,
                        background: LEGAL_50, color: LEGAL,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 10, fontWeight: 600,
                      }}>{initials(m.assigned_to.full_name)}</div>
                      <span style={{ fontSize: 12, color: "var(--text-2)" }}>{m.assigned_to.full_name}</span>
                    </div>
                  )}
                </div>

                {/* Row 3 */}
                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                  <span style={{ fontSize: 12, color: "var(--text-3)" }}>{m.requesting_dept?.name || "—"}</span>
                  <span style={{ fontSize: 12, color: "var(--text-3)" }}>·</span>
                  <span style={{ fontSize: 12, color: "var(--text-3)" }}>
                    Received {m.received_date ? new Date(m.received_date).toLocaleDateString("en-AU", { day: "numeric", month: "short" }) : "—"}
                  </span>
                  {deadline && (
                    <span style={{
                      fontSize: 11, fontWeight: 600, marginLeft: "auto",
                      padding: "2px 8px", borderRadius: 999,
                      background: isOverdue ? "var(--danger-bg)" : isNear ? "var(--warn-bg)" : "var(--surface-3)",
                      color: isOverdue ? "var(--danger)" : isNear ? "var(--warn)" : "var(--text-3)",
                    }}>
                      {isOverdue ? "Overdue · " : isNear ? "Due " : "Due "}
                      {deadline.toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                    </span>
                  )}
                </div>

                {/* Row 4 */}
                {(docCount > 0 || emailCount > 0) && (
                  <div className="flex items-center gap-2 mt-2">
                    {docCount > 0 && (
                      <span style={{ fontSize: 10, color: "var(--text-3)", background: "var(--surface-3)", padding: "2px 6px", borderRadius: 4 }} className="inline-flex items-center gap-1">
                        <FileText size={10} /> {docCount} doc{docCount !== 1 ? "s" : ""}
                      </span>
                    )}
                    {emailCount > 0 && (
                      <span style={{ fontSize: 10, color: "var(--text-3)", background: "var(--surface-3)", padding: "2px 6px", borderRadius: 4 }} className="inline-flex items-center gap-1">
                        <Mail size={10} /> {emailCount} email{emailCount !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
