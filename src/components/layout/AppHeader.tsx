import { Search, HelpCircle } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/NotificationBell";

export function AppHeader({ onSearchOpen, onHelpToggle }: { onSearchOpen?: () => void; onHelpToggle?: () => void }) {
  const { currentWorkspaceShortName, theme } = useWorkspace();

  return (
    <header className="h-[52px] flex items-center gap-3 bg-card px-4 flex-shrink-0 ws-header-border">
      <SidebarTrigger className="-ml-1" aria-label="Toggle sidebar" />

      <div className="flex items-center gap-2">
        <span className="font-display text-[17px] font-semibold tracking-[-0.01em] text-foreground">Beacon</span>
        {currentWorkspaceShortName && (
          <Badge
            variant="secondary"
            className="text-[10.5px] font-bold tracking-wider uppercase ws-badge px-2 py-0.5"
            style={{
              backgroundColor: theme.primary,
              color: theme.text,
            }}
          >
            {currentWorkspaceShortName}
          </Badge>
        )}
      </div>

      <div className="flex-1 max-w-[420px] mx-auto">
        <button
          type="button"
          onClick={onSearchOpen}
          className="w-full relative flex items-center h-9 rounded-full px-4 text-[13px] text-muted-foreground hover:bg-muted transition-colors border"
          style={{ backgroundColor: "var(--surface-3)" }}
          aria-label="Open global search"
        >
          <Search className="h-3.5 w-3.5 mr-2" />
          <span>Search…</span>
          <kbd className="ml-auto text-[10px] border rounded px-1.5 py-0.5 bg-background font-mono">⌘K</kbd>
        </button>
      </div>

      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onHelpToggle} aria-label="Help">
        <HelpCircle className="h-4 w-4" />
      </Button>
      <NotificationBell />
    </header>
  );
}
