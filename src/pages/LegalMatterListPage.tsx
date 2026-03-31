import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Briefcase, Plus, Scale, Search, AlertTriangle, Clock } from "lucide-react";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  intake: { label: "Intake", color: "#6B7280" },
  active: { label: "Active", color: "#3B82F6" },
  pending_external: { label: "Pending External", color: "#F59E0B" },
  pending_client: { label: "Pending Client", color: "#F59E0B" },
  under_review: { label: "Under Review", color: "#8B5CF6" },
  resolved: { label: "Resolved", color: "#10B981" },
  closed: { label: "Closed", color: "#6B7280" },
  exported: { label: "In TRIM", color: "#059669" },
};

const TYPE_LABELS: Record<string, { label: string; color: string }> = {
  contract: { label: "Contract", color: "#3B82F6" },
  legal_advice: { label: "Legal Advice", color: "#8B5CF6" },
  employment: { label: "Employment", color: "#EC4899" },
  planning: { label: "Planning", color: "#F59E0B" },
  foi_gipa: { label: "FOI/GIPA", color: "#EF4444" },
  litigation: { label: "Litigation", color: "#DC2626" },
  compliance: { label: "Compliance", color: "#059669" },
  property: { label: "Property", color: "#D97706" },
  insurance: { label: "Insurance", color: "#6366F1" },
  procurement: { label: "Procurement", color: "#0EA5E9" },
  governance: { label: "Governance", color: "#7C3AED" },
  other: { label: "Other", color: "#6B7280" },
};

export default function LegalMatterListPage() {
  const navigate = useNavigate();
  const { currentWorkspaceId } = useWorkspace();
  const { user } = useAuth();
  const [matters, setMatters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all_active");
  const [typeFilter, setTypeFilter] = useState("all");

  useEffect(() => {
    if (currentWorkspaceId) loadMatters();
  }, [currentWorkspaceId]);

  const loadMatters = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("legal_matters")
      .select(`
        *, 
        assigned_to:assigned_to_id(full_name, avatar_url),
        requesting_dept:requesting_department_id(name),
        milestones:legal_matter_milestones(id, due_date, completed_date, is_statutory),
        documents:legal_matter_documents(id)
      `)
      .eq("workspace_id", currentWorkspaceId)
      .order("created_at", { ascending: false });
    setMatters(data || []);
    setLoading(false);
  };

  const activeStatuses = ["intake", "active", "pending_external", "pending_client", "under_review"];

  const filtered = matters.filter(m => {
    if (statusFilter === "all_active" && !activeStatuses.includes(m.status)) return false;
    if (statusFilter !== "all" && statusFilter !== "all_active" && m.status !== statusFilter) return false;
    if (typeFilter !== "all" && m.matter_type !== typeFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return m.matter_number.toLowerCase().includes(q) || m.title.toLowerCase().includes(q);
    }
    return true;
  });

  const overdueCount = matters.filter(m => {
    const ms = m.milestones || [];
    return ms.some((ml: any) => !ml.completed_date && new Date(ml.due_date) < new Date());
  }).length;

  const statutoryThisWeek = matters.filter(m => {
    if (!m.statutory_deadline) return false;
    const dl = new Date(m.statutory_deadline);
    const now = new Date();
    const weekLater = new Date(Date.now() + 7 * 86400000);
    return dl >= now && dl <= weekLater && !["closed", "exported", "resolved"].includes(m.status);
  }).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold">Legal Matters</h1>
          <Badge variant="secondary" className="text-xs">{filtered.length}</Badge>
        </div>
        <Button onClick={() => navigate("/agent/matters/new")} size="sm">
          <Plus className="h-4 w-4 mr-1" /> New Matter
        </Button>
      </div>

      {/* Filter row */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by number or title..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px] h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all_active">Active Matters</SelectItem>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[150px] h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {Object.entries(TYPE_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {overdueCount > 0 && (
          <Button variant="outline" size="sm" className="text-destructive border-destructive/30 h-9"
            onClick={() => { setStatusFilter("all_active"); }}>
            <AlertTriangle className="h-3.5 w-3.5 mr-1" /> {overdueCount} Overdue
          </Button>
        )}
        {statutoryThisWeek > 0 && (
          <Button variant="outline" size="sm" className="text-warning border-warning/30 h-9">
            <Clock className="h-3.5 w-3.5 mr-1" /> {statutoryThisWeek} Deadline This Week
          </Button>
        )}
      </div>

      {/* Matter table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse bg-muted rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Briefcase className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No matters found</p>
            <p className="text-sm mt-1">Create a new matter or adjust your filters.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <div className="hidden md:grid grid-cols-[140px_1fr_120px_100px_160px_80px_60px_100px] gap-2 px-4 py-2 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wide">
            <span>Matter #</span>
            <span>Title</span>
            <span>Type</span>
            <span>Status</span>
            <span>Assigned To</span>
            <span>Dept</span>
            <span>Docs</span>
            <span>Deadline</span>
          </div>
          {filtered.map(m => {
            const statusInfo = STATUS_LABELS[m.status] || STATUS_LABELS.intake;
            const typeInfo = TYPE_LABELS[m.matter_type] || TYPE_LABELS.other;
            const deadlineDate = m.statutory_deadline ? new Date(m.statutory_deadline) : null;
            const isOverdue = deadlineDate && deadlineDate < new Date() && !["closed", "exported", "resolved"].includes(m.status);
            const isNear = deadlineDate && !isOverdue && (deadlineDate.getTime() - Date.now()) < 5 * 86400000;
            const docCount = m.documents?.length || 0;

            return (
              <div
                key={m.id}
                className="grid grid-cols-1 md:grid-cols-[140px_1fr_120px_100px_160px_80px_60px_100px] gap-2 px-4 py-3 border-t hover:bg-muted/30 cursor-pointer transition-colors items-center"
                onClick={() => navigate(`/agent/matters/${m.id}`)}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono font-medium" style={{ color: "#1E3A8A" }}>{m.matter_number}</span>
                  {m.is_privileged && (
                    <span title="Legal Professional Privilege"><Scale className="h-3.5 w-3.5 text-amber-600" /></span>
                  )}
                </div>
                <span className="text-sm truncate">{m.title}</span>
                <Badge variant="outline" className="text-2xs w-fit" style={{ borderColor: typeInfo.color, color: typeInfo.color }}>
                  {typeInfo.label}
                </Badge>
                <Badge className="text-2xs w-fit" style={{ backgroundColor: statusInfo.color + "20", color: statusInfo.color }}>
                  {statusInfo.label}
                </Badge>
                <span className="text-sm text-muted-foreground truncate">{m.assigned_to?.full_name || "—"}</span>
                <span className="text-xs text-muted-foreground truncate">{m.requesting_dept?.name || "—"}</span>
                <span className="text-xs text-muted-foreground">{docCount}</span>
                <span className={`text-xs ${isOverdue ? "text-destructive font-medium" : isNear ? "text-warning font-medium" : "text-muted-foreground"}`}>
                  {deadlineDate ? deadlineDate.toLocaleDateString("en-AU", { day: "numeric", month: "short" }) : "—"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
