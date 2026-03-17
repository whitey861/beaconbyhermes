import { Search, HelpCircle } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/NotificationBell";

export function AppHeader({ onSearchOpen }: { onSearchOpen?: () => void }) {
  const { currentWorkspaceShortName, currentWorkspaceColour } = useWorkspace();
  const navigate = useNavigate();

  return (
    <header className="h-12 flex items-center gap-3 border-b bg-card px-4 flex-shrink-0">
      <SidebarTrigger className="-ml-1" aria-label="Toggle sidebar" />

      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-foreground">ServiceHub</span>
        {currentWorkspaceShortName && (
          <Badge
            variant="secondary"
            className="text-2xs font-medium"
            style={{
              backgroundColor: `${currentWorkspaceColour}15`,
              color: currentWorkspaceColour ?? undefined,
              borderColor: `${currentWorkspaceColour}30`,
            }}
          >
            {currentWorkspaceShortName}
          </Badge>
        )}
      </div>

      <div className="flex-1 max-w-md mx-auto">
        <button
          type="button"
          onClick={onSearchOpen}
          className="w-full relative flex items-center h-8 rounded-md bg-muted/50 px-3 text-sm text-muted-foreground hover:bg-muted transition-colors"
          aria-label="Open global search"
        >
          <Search className="h-3.5 w-3.5 mr-2" />
          <span>Search…</span>
          <kbd className="ml-auto text-[10px] border rounded px-1 py-0.5 bg-background font-mono">⌘K</kbd>
        </button>
      </div>

      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate("/help")} aria-label="Help">
        <HelpCircle className="h-4 w-4" />
      </Button>
      <NotificationBell />
    </header>
  );
}
