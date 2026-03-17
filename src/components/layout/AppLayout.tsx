import { ReactNode, useState } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { GlobalSearch } from "@/components/GlobalSearch";
import { KeyboardShortcuts } from "@/components/KeyboardShortcuts";
import { ContextualHelpPanel } from "@/components/ContextualHelpPanel";
import { useDarkMode } from "@/hooks/useDarkMode";

export function AppLayout({ children }: { children: ReactNode }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  useDarkMode();

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <AppHeader onSearchOpen={() => setSearchOpen(true)} onHelpToggle={() => setHelpOpen((v) => !v)} />
          <main className="flex-1 overflow-auto p-6 animate-fade-in">
            {children}
          </main>
        </div>
      </div>
      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
      <KeyboardShortcuts onSearchOpen={() => setSearchOpen(true)} />
      <ContextualHelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />
    </SidebarProvider>
  );
}
