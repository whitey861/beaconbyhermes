import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { WorkspaceProvider } from "@/hooks/useWorkspace";
import { AppLayout } from "@/components/layout/AppLayout";
import AuthPage from "@/pages/AuthPage";
import PortalPage from "@/pages/PortalPage";
import WorkspaceCataloguePage from "@/pages/WorkspaceCataloguePage";
import SubmitRequestPage from "@/pages/SubmitRequestPage";
import MyRequestsPage from "@/pages/MyRequestsPage";
import RequestDetailPage from "@/pages/RequestDetailPage";
import ApprovalResponsePage from "@/pages/ApprovalResponsePage";
import AgentDashboardPage from "@/pages/AgentDashboardPage";
import AgentRequestQueuePage from "@/pages/AgentRequestQueuePage";
import AgentRequestDetailPage from "@/pages/AgentRequestDetailPage";
import AgentCreateRequestPage from "@/pages/AgentCreateRequestPage";
import ChangeListPage from "@/pages/ChangeListPage";
import ChangeDetailPage from "@/pages/ChangeDetailPage";
import ChangeCreatePage from "@/pages/ChangeCreatePage";
import ChangeCalendarPage from "@/pages/ChangeCalendarPage";
import ProblemListPage from "@/pages/ProblemListPage";
import ProblemDetailPage from "@/pages/ProblemDetailPage";
import ProblemCreatePage from "@/pages/ProblemCreatePage";
import AssetListPage from "@/pages/AssetListPage";
import AssetDetailPage from "@/pages/AssetDetailPage";
import AssetCreatePage from "@/pages/AssetCreatePage";
import KnowledgeBasePage from "@/pages/KnowledgeBasePage";
import KBCategoryPage from "@/pages/KBCategoryPage";
import KBArticlePage from "@/pages/KBArticlePage";
import AgentKBListPage from "@/pages/AgentKBListPage";
import AgentKBEditorPage from "@/pages/AgentKBEditorPage";
import AnnouncementManagePage from "@/pages/AnnouncementManagePage";
import AutomationRulesPage from "@/pages/AutomationRulesPage";
import CannedResponsesPage from "@/pages/CannedResponsesPage";
import NotificationsPage from "@/pages/NotificationsPage";
import NotificationPreferencesPage from "@/pages/NotificationPreferencesPage";
import ReportsPage from "@/pages/ReportsPage";
import DirectorReportsPage from "@/pages/DirectorReportsPage";
import ExecutiveDashboardPage from "@/pages/ExecutiveDashboardPage";
import PlatformAdminPage from "@/pages/PlatformAdminPage";
import DataImportPage from "@/pages/DataImportPage";
import WorkspaceAdminPage from "@/pages/WorkspaceAdminPage";
import ProfilePage from "@/pages/ProfilePage";
import PlaceholderPage from "@/pages/PlaceholderPage";
import IncidentQueuePage from "@/pages/IncidentQueuePage";
import ScheduledTasksPage from "@/pages/ScheduledTasksPage";
import ScheduledTaskFormPage from "@/pages/ScheduledTaskFormPage";
import ScheduledTaskDetailPage from "@/pages/ScheduledTaskDetailPage";
import HelpCentrePage from "@/pages/HelpCentrePage";
import HelpSectionPage from "@/pages/HelpSectionPage";
import HelpArticlePage from "@/pages/HelpArticlePage";
import HelpManualPage from "@/pages/HelpManualPage";
import HelpAdminPage from "@/pages/HelpAdminPage";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoutes() {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-primary-foreground text-xs font-bold">SH</span>
          </div>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!session) return <AuthPage />;

  return (
    <WorkspaceProvider>
      <AppLayout>
        <Routes>
          <Route path="/" element={<Navigate to="/portal" replace />} />
          <Route path="/portal" element={<PortalPage />} />
          <Route path="/portal/:workspaceSlug" element={<WorkspaceCataloguePage />} />
          <Route path="/portal/:workspaceSlug/:serviceId/new" element={<SubmitRequestPage />} />
          <Route path="/portal/requests/:requestId" element={<RequestDetailPage />} />
          <Route path="/portal/approvals/:approvalId" element={<ApprovalResponsePage />} />
          <Route path="/my-requests" element={<MyRequestsPage />} />
          <Route path="/knowledge" element={<KnowledgeBasePage />} />
          <Route path="/knowledge/:categoryId" element={<KBCategoryPage />} />
          <Route path="/knowledge/article/:articleId" element={<KBArticlePage />} />
          <Route path="/agent/dashboard" element={<AgentDashboardPage />} />
          <Route path="/agent/requests" element={<AgentRequestQueuePage />} />
          <Route path="/agent/requests/new" element={<AgentCreateRequestPage />} />
          <Route path="/agent/requests/:id" element={<AgentRequestDetailPage />} />
          <Route path="/agent/changes" element={<ChangeListPage />} />
          <Route path="/agent/changes/new" element={<ChangeCreatePage />} />
          <Route path="/agent/changes/calendar" element={<ChangeCalendarPage />} />
          <Route path="/agent/changes/:id" element={<ChangeDetailPage />} />
          <Route path="/agent/problems" element={<ProblemListPage />} />
          <Route path="/agent/problems/new" element={<ProblemCreatePage />} />
          <Route path="/agent/problems/:id" element={<ProblemDetailPage />} />
          <Route path="/agent/assets" element={<AssetListPage />} />
          <Route path="/agent/assets/new" element={<AssetCreatePage />} />
          <Route path="/agent/assets/:id" element={<AssetDetailPage />} />
          <Route path="/agent/kb" element={<AgentKBListPage />} />
          <Route path="/agent/kb/new" element={<AgentKBEditorPage />} />
          <Route path="/agent/kb/:id" element={<AgentKBEditorPage />} />
          <Route path="/agent/announcements" element={<AnnouncementManagePage />} />
          <Route path="/agent/automation" element={<AutomationRulesPage />} />
          <Route path="/agent/canned-responses" element={<CannedResponsesPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile/notifications" element={<NotificationPreferencesPage />} />
          <Route path="/agent/reports" element={<ReportsPage />} />
          <Route path="/director-reports" element={<DirectorReportsPage />} />
          <Route path="/reports/executive" element={<ExecutiveDashboardPage />} />
          <Route path="/agent/incidents" element={<IncidentQueuePage />} />
          <Route path="/agent/scheduled" element={<ScheduledTasksPage />} />
          <Route path="/agent/scheduled/new" element={<ScheduledTaskFormPage />} />
          <Route path="/agent/scheduled/:id" element={<ScheduledTaskDetailPage />} />
          <Route path="/agent/scheduled/:id/edit" element={<ScheduledTaskFormPage />} />
          <Route path="/agent/admin" element={<WorkspaceAdminPage />} />
          <Route path="/platform-admin" element={<PlatformAdminPage />} />
          <Route path="/admin/import" element={<DataImportPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/help" element={<HelpCentrePage />} />
          <Route path="/help/manuals/:slug" element={<HelpManualPage />} />
          <Route path="/help/:sectionSlug" element={<HelpSectionPage />} />
          <Route path="/help/:sectionSlug/:articleSlug" element={<HelpArticlePage />} />
          <Route path="/admin/help" element={<HelpAdminPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AppLayout>
    </WorkspaceProvider>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/*" element={<ProtectedRoutes />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
