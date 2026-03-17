import { useState } from "react";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DiagnosticTreeAdmin from "@/components/deflection/DiagnosticTreeAdmin";
import SelfServiceAdmin from "@/components/deflection/SelfServiceAdmin";
import DeflectionAnalytics from "@/components/deflection/DeflectionAnalytics";

export default function DeflectionAdminPage() {
  const { currentWorkspaceId } = useWorkspace();
  const [activeTab, setActiveTab] = useState("analytics");

  if (!currentWorkspaceId) return null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Self-Service & Deflection</h1>
        <p className="text-sm text-muted-foreground">Manage troubleshooters, self-service actions, and view deflection analytics</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="analytics" className="text-xs">Analytics</TabsTrigger>
          <TabsTrigger value="trees" className="text-xs">Diagnostic Trees</TabsTrigger>
          <TabsTrigger value="actions" className="text-xs">Self-Service Actions</TabsTrigger>
        </TabsList>

        <TabsContent value="analytics">
          <DeflectionAnalytics workspaceId={currentWorkspaceId} />
        </TabsContent>
        <TabsContent value="trees">
          <DiagnosticTreeAdmin workspaceId={currentWorkspaceId} />
        </TabsContent>
        <TabsContent value="actions">
          <SelfServiceAdmin workspaceId={currentWorkspaceId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
