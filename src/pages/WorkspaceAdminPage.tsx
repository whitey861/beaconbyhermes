import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Users, Layers, GitBranch, FileText, Clock, CheckSquare, Zap } from "lucide-react";
import WorkspaceAgentsTab from "@/components/admin/WorkspaceAgentsTab";
import WorkspaceCatalogueAdminTab from "@/components/admin/WorkspaceCatalogueAdminTab";
import WorkspaceWorkflowsTab from "@/components/admin/WorkspaceWorkflowsTab";
import WorkspaceFormsTab from "@/components/admin/WorkspaceFormsTab";
import WorkspaceSLATab from "@/components/admin/WorkspaceSLATab";
import WorkspaceApprovalChainsTab from "@/components/admin/WorkspaceApprovalChainsTab";
import QuickActionsAdminTab from "@/components/admin/QuickActionsAdminTab";

const TABS = [
  { id: "agents", label: "Agents & Teams", icon: Users },
  { id: "catalogue", label: "Catalogue", icon: Layers },
  { id: "workflows", label: "Workflows", icon: GitBranch },
  { id: "forms", label: "Forms", icon: FileText },
  { id: "sla", label: "SLA", icon: Clock },
  { id: "approvals", label: "Approvals", icon: CheckSquare },
  { id: "quick-actions", label: "Quick Actions", icon: Zap },
] as const;

export default function WorkspaceAdminPage() {
  const { isAgent, isSuperAdmin } = useAuth();
  const { currentWorkspaceId, currentWorkspaceName, currentWorkspaceRole } = useWorkspace();
  const [stats, setStats] = useState({ agents: 0, teams: 0, openRequests: 0 });
  const [tab, setTab] = useState<typeof TABS[number]["id"]>("agents");

  const canAdmin = currentWorkspaceRole === "workspace_admin" || currentWorkspaceRole === "admin" || isSuperAdmin;

  useEffect(() => {
    if (!currentWorkspaceId) return;
    Promise.all([
      supabase.from("workspace_agents").select("id", { count: "exact", head: true }).eq("workspace_id", currentWorkspaceId).eq("is_active", true),
      supabase.from("workspace_teams").select("id", { count: "exact", head: true }).eq("workspace_id", currentWorkspaceId),
      supabase.from("requests").select("id", { count: "exact", head: true }).eq("workspace_id", currentWorkspaceId),
    ]).then(([a, t, r]) => setStats({ agents: a.count ?? 0, teams: t.count ?? 0, openRequests: r.count ?? 0 }));
  }, [currentWorkspaceId]);

  if (!isAgent || !currentWorkspaceId) return <Navigate to="/portal" replace />;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pt-8 pb-12 space-y-6">
      <header>
        <h1 className="text-[28px] font-semibold leading-tight" style={{ fontFamily: "var(--font-display, Sora, Inter, sans-serif)" }}>
          {currentWorkspaceName} — Settings
        </h1>
        <p className="text-[13px] mt-1" style={{ color: "var(--text-3)" }}>Manage workspace configuration</p>
      </header>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Agents", value: stats.agents },
          { label: "Teams", value: stats.teams },
          { label: "Requests", value: stats.openRequests },
        ].map((s) => (
          <div key={s.label} className="rounded-[12px] border bg-white px-4 py-3" style={{ borderColor: "var(--border)" }}>
            <p className="text-[22px] font-semibold leading-none" style={{ color: "var(--text)" }}>{s.value}</p>
            <p className="text-[11px] uppercase tracking-wide mt-1" style={{ color: "var(--text-3)" }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Underline tabs */}
      <div className="border-b flex gap-1 overflow-x-auto" style={{ borderColor: "var(--border)" }}>
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className="relative flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-medium whitespace-nowrap transition-colors"
              style={{
                color: active ? "var(--ws)" : "var(--text-3)",
              }}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
              {active && (
                <span className="absolute left-0 right-0 -bottom-px h-[2px]" style={{ background: "var(--ws)" }} />
              )}
            </button>
          );
        })}
      </div>

      <div className="pt-2">
        {tab === "agents" && <WorkspaceAgentsTab workspaceId={currentWorkspaceId} />}
        {tab === "catalogue" && <WorkspaceCatalogueAdminTab workspaceId={currentWorkspaceId} />}
        {tab === "workflows" && <WorkspaceWorkflowsTab workspaceId={currentWorkspaceId} />}
        {tab === "forms" && <WorkspaceFormsTab workspaceId={currentWorkspaceId} />}
        {tab === "sla" && <WorkspaceSLATab workspaceId={currentWorkspaceId} />}
        {tab === "approvals" && <WorkspaceApprovalChainsTab workspaceId={currentWorkspaceId} />}
        {tab === "quick-actions" && <QuickActionsAdminTab scopeWorkspaceId={currentWorkspaceId} />}
      </div>
    </div>
  );
}
