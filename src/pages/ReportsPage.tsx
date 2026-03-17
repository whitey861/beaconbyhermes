import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ReportDateRangePicker, DateRange, getPresetRange } from "@/components/reports/ReportDateRangePicker";
import { Download, Printer } from "lucide-react";
import { printReport } from "@/lib/reportExport";
import RequestVolumeReport from "@/components/reports/RequestVolumeReport";
import SLAComplianceReport from "@/components/reports/SLAComplianceReport";
import AgentPerformanceReport from "@/components/reports/AgentPerformanceReport";
import CatalogueAnalysisReport from "@/components/reports/CatalogueAnalysisReport";
import BacklogAgingReport from "@/components/reports/BacklogAgingReport";
import CSATReport from "@/components/reports/CSATReport";
import ApprovalPerformanceReport from "@/components/reports/ApprovalPerformanceReport";
import CrossWorkspaceReport from "@/components/reports/CrossWorkspaceReport";

export default function ReportsPage() {
  const { isSuperAdmin } = useAuth();
  const { currentWorkspaceId } = useWorkspace();
  const [dateRange, setDateRange] = useState<DateRange>(getPresetRange("30d"));
  const [activeTab, setActiveTab] = useState("volume");

  return (
    <div className="space-y-4 print:space-y-2" id="report-content">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 print:hidden">
        <div>
          <h1 className="text-base sm:text-lg font-semibold">Reports & Analytics</h1>
          <p className="text-xs text-muted-foreground">Workspace performance insights</p>
        </div>
        <div className="flex items-center gap-2">
          <ReportDateRangePicker value={dateRange} onChange={setDateRange} />
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={printReport}>
            <Printer className="h-3.5 w-3.5 mr-1" /> <span className="hidden sm:inline">Print / </span>PDF
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 print:hidden">
          <TabsList className="w-max md:w-auto">
            <TabsTrigger value="volume" className="text-xs">Volume</TabsTrigger>
            <TabsTrigger value="sla" className="text-xs">SLA</TabsTrigger>
            <TabsTrigger value="agents" className="text-xs">Agents</TabsTrigger>
            <TabsTrigger value="catalogue" className="text-xs">Catalogue</TabsTrigger>
            <TabsTrigger value="backlog" className="text-xs">Backlog</TabsTrigger>
            <TabsTrigger value="csat" className="text-xs">CSAT</TabsTrigger>
            <TabsTrigger value="approvals" className="text-xs">Approvals</TabsTrigger>
            {isSuperAdmin && <TabsTrigger value="cross" className="text-xs">Cross-WS</TabsTrigger>}
          </TabsList>
        </div>

        <TabsContent value="volume">
          <RequestVolumeReport workspaceId={currentWorkspaceId} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="sla">
          <SLAComplianceReport workspaceId={currentWorkspaceId} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="agents">
          <AgentPerformanceReport workspaceId={currentWorkspaceId} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="catalogue">
          <CatalogueAnalysisReport workspaceId={currentWorkspaceId} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="backlog">
          <BacklogAgingReport workspaceId={currentWorkspaceId} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="csat">
          <CSATReport workspaceId={currentWorkspaceId} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="approvals">
          <ApprovalPerformanceReport workspaceId={currentWorkspaceId} dateRange={dateRange} />
        </TabsContent>
        {isSuperAdmin && (
          <TabsContent value="cross">
            <CrossWorkspaceReport dateRange={dateRange} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
