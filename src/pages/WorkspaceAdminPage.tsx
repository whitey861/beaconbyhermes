import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Navigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

export default function WorkspaceAdminPage() {
  const { isAgent, isSuperAdmin } = useAuth();
  const { currentWorkspaceId, currentWorkspaceName, currentWorkspaceRole } = useWorkspace();
  const [stats, setStats] = useState({ agents: 0, teams: 0, openRequests: 0 });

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
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">{currentWorkspaceName} — Settings</h1>
        <p className="text-sm text-muted-foreground">Manage workspace configuration</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{stats.agents}</p><p className="text-xs text-muted-foreground">Agents</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{stats.teams}</p><p className="text-xs text-muted-foreground">Teams</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{stats.openRequests}</p><p className="text-xs text-muted-foreground">Requests</p></CardContent></Card>
      </div>

      <Tabs defaultValue="agents">
        <TabsList className="flex-wrap">
          <TabsTrigger value="agents" className="text-xs gap-1"><Users className="h-3 w-3" /> Agents & Teams</TabsTrigger>
          <TabsTrigger value="catalogue" className="text-xs gap-1"><Layers className="h-3 w-3" /> Catalogue</TabsTrigger>
          <TabsTrigger value="workflows" className="text-xs gap-1"><GitBranch className="h-3 w-3" /> Workflows</TabsTrigger>
          <TabsTrigger value="forms" className="text-xs gap-1"><FileText className="h-3 w-3" /> Forms</TabsTrigger>
          <TabsTrigger value="sla" className="text-xs gap-1"><Clock className="h-3 w-3" /> SLA</TabsTrigger>
          <TabsTrigger value="approvals" className="text-xs gap-1"><CheckSquare className="h-3 w-3" /> Approvals</TabsTrigger>
          <TabsTrigger value="quick-actions" className="text-xs gap-1"><Zap className="h-3 w-3" /> Quick Actions</TabsTrigger>
        </TabsList>
        <TabsContent value="agents"><WorkspaceAgentsTab workspaceId={currentWorkspaceId} /></TabsContent>
        <TabsContent value="catalogue"><WorkspaceCatalogueAdminTab workspaceId={currentWorkspaceId} /></TabsContent>
        <TabsContent value="workflows"><WorkspaceWorkflowsTab workspaceId={currentWorkspaceId} /></TabsContent>
        <TabsContent value="forms"><WorkspaceFormsTab workspaceId={currentWorkspaceId} /></TabsContent>
        <TabsContent value="sla"><WorkspaceSLATab workspaceId={currentWorkspaceId} /></TabsContent>
        <TabsContent value="approvals"><WorkspaceApprovalChainsTab workspaceId={currentWorkspaceId} /></TabsContent>
        <TabsContent value="quick-actions"><QuickActionsAdminTab scopeWorkspaceId={currentWorkspaceId} /></TabsContent>
      </Tabs>
    </div>
  );
}
