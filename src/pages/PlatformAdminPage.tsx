import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Navigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Users, Building2, MapPin, Shield, Zap } from "lucide-react";
import UserManagementTab from "@/components/admin/UserManagementTab";
import WorkspaceManagementTab from "@/components/admin/WorkspaceManagementTab";
import OrgStructureTab from "@/components/admin/OrgStructureTab";
import AuditLogTab from "@/components/admin/AuditLogTab";
import QuickActionsAdminTab from "@/components/admin/QuickActionsAdminTab";

export default function PlatformAdminPage() {
  const { isSuperAdmin } = useAuth();
  const [stats, setStats] = useState({ users: 0, requests: 0, workspaces: 0 });

  useEffect(() => {
    Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("requests").select("id", { count: "exact", head: true }),
      supabase.from("workspaces").select("id", { count: "exact", head: true }),
    ]).then(([u, r, w]) => {
      setStats({ users: u.count ?? 0, requests: r.count ?? 0, workspaces: w.count ?? 0 });
    });
  }, []);

  if (!isSuperAdmin) return <Navigate to="/portal" replace />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Platform Administration</h1>
        <p className="text-sm text-muted-foreground">Manage users, workspaces, and platform configuration</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{stats.users}</p><p className="text-xs text-muted-foreground">Total Users</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{stats.requests}</p><p className="text-xs text-muted-foreground">All-Time Requests</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{stats.workspaces}</p><p className="text-xs text-muted-foreground">Workspaces</p></CardContent></Card>
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users" className="text-xs gap-1"><Users className="h-3 w-3" /> Users</TabsTrigger>
          <TabsTrigger value="workspaces" className="text-xs gap-1"><Building2 className="h-3 w-3" /> Workspaces</TabsTrigger>
          <TabsTrigger value="org" className="text-xs gap-1"><MapPin className="h-3 w-3" /> Org Structure</TabsTrigger>
          <TabsTrigger value="quick-actions" className="text-xs gap-1"><Zap className="h-3 w-3" /> Quick Actions</TabsTrigger>
          <TabsTrigger value="audit" className="text-xs gap-1"><Shield className="h-3 w-3" /> Audit Log</TabsTrigger>
        </TabsList>
        <TabsContent value="users"><UserManagementTab /></TabsContent>
        <TabsContent value="workspaces"><WorkspaceManagementTab /></TabsContent>
        <TabsContent value="org"><OrgStructureTab /></TabsContent>
        <TabsContent value="quick-actions"><QuickActionsAdminTab /></TabsContent>
        <TabsContent value="audit"><AuditLogTab /></TabsContent>
      </Tabs>
    </div>
  );
}
