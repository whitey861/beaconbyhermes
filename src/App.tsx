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
import RequestTrackingPage from "@/pages/RequestTrackingPage";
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
import LegalMatterListPage from "@/pages/LegalMatterListPage";
import LegalMatterCreatePage from "@/pages/LegalMatterCreatePage";
import LegalMatterDetailPage from "@/pages/LegalMatterDetailPage";
import HelpCentrePage from "@/pages/HelpCentrePage";
import HelpSectionPage from "@/pages/HelpSectionPage";
import HelpArticlePage from "@/pages/HelpArticlePage";
import HelpManualPage from "@/pages/HelpManualPage";
import HelpAdminPage from "@/pages/HelpAdminPage";
import ExternalMatterViewPage from "@/pages/ExternalMatterViewPage";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoutes() {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: "#0F2D54" }}>
        <div className="flex flex-col items-center gap-4">
          <div className="animate-pulse">
            <svg width="48" height="48" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="8" cy="24" r="3" fill="#00A651"/>
              <path d="M12 20a8 8 0 0 0 0-11.31" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
              <path d="M16.5 24.5a16 16 0 0 0 0-22.63" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.7"/>
              <path d="M21.5 29a24 24 0 0 0 0-33.94" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.4"/>
            </svg>
          </div>
          <p className="text-sm font-bold tracking-[0.04em] text-white">Beacon</p>
          <div className="flex gap-2 text-xs text-white/60 tracking-[0.1em]">
            <span className="animate-fade-in" style={{ animationDelay: "0ms", animationFillMode: "both" }}>Find.</span>
            <span className="animate-fade-in" style={{ animationDelay: "400ms", animationFillMode: "both" }}>Guide.</span>
            <span className="animate-fade-in" style={{ animationDelay: "800ms", animationFillMode: "both" }}>Resolve.</span>
          </div>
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
          <Route path="/my-requests/tracking" element={<RequestTrackingPage />} />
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
          <Route path="/agent/incidents/:id" element={<AgentRequestDetailPage />} />
          <Route path="/agent/scheduled" element={<ScheduledTasksPage />} />
          <Route path="/agent/scheduled/new" element={<ScheduledTaskFormPage />} />
          <Route path="/agent/scheduled/:id" element={<ScheduledTaskDetailPage />} />
          <Route path="/agent/scheduled/:id/edit" element={<ScheduledTaskFormPage />} />
          <Route path="/agent/matters" element={<LegalMatterListPage />} />
          <Route path="/agent/matters/new" element={<LegalMatterCreatePage />} />
          <Route path="/agent/matters/:id" element={<LegalMatterDetailPage />} />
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
            <Route path="/external/matter/:token" element={<ExternalMatterViewPage />} />
            <Route path="/*" element={<ProtectedRoutes />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
