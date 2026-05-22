import { ReactNode, useState } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { MobileBottomNav } from "./MobileBottomNav";
import { MobileHeader } from "./MobileHeader";
import { GlobalSearch } from "@/components/GlobalSearch";
import { KeyboardShortcuts } from "@/components/KeyboardShortcuts";
import { ContextualHelpPanel } from "@/components/ContextualHelpPanel";
import { useDarkMode } from "@/hooks/useDarkMode";
import { useIsMobile } from "@/hooks/use-mobile";
import { useScheduleEngine } from "@/hooks/useScheduleEngine";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export function AppLayout({ children }: { children: ReactNode }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const isMobile = useIsMobile();
  useDarkMode();
  useScheduleEngine();

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        {/* Desktop/Tablet sidebar — hidden on mobile */}
        <div className="hidden md:block">
          <AppSidebar />
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile header */}
          {isMobile && <MobileHeader />}
          {/* Desktop/Tablet header */}
          {!isMobile && (
            <AppHeader onSearchOpen={() => setSearchOpen(true)} onHelpToggle={() => setHelpOpen((v) => !v)} />
          )}

          <main className="flex-1 overflow-auto p-4 md:p-6 animate-fade-in pb-20 lg:pb-6">
            <ErrorBoundary>{children}</ErrorBoundary>
          </main>
        </div>
      </div>

      {/* Mobile bottom navigation */}
      <MobileBottomNav onSearchOpen={() => setSearchOpen(true)} />

      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
      <KeyboardShortcuts onSearchOpen={() => setSearchOpen(true)} />
      <ContextualHelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />
    </SidebarProvider>
  );
}
