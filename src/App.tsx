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
import PlaceholderPage from "@/pages/PlaceholderPage";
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
          <Route path="/my-requests" element={<PlaceholderPage />} />
          <Route path="/knowledge" element={<PlaceholderPage />} />
          <Route path="/agent/dashboard" element={<PlaceholderPage />} />
          <Route path="/agent/requests" element={<PlaceholderPage />} />
          <Route path="/agent/incidents" element={<PlaceholderPage />} />
          <Route path="/agent/changes" element={<PlaceholderPage />} />
          <Route path="/agent/problems" element={<PlaceholderPage />} />
          <Route path="/agent/assets" element={<PlaceholderPage />} />
          <Route path="/agent/reports" element={<PlaceholderPage />} />
          <Route path="/admin" element={<PlaceholderPage />} />
          <Route path="/platform-admin" element={<PlaceholderPage />} />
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
