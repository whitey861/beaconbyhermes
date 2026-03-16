import { Bell, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Badge } from "@/components/ui/badge";

export function AppHeader() {
  const { currentWorkspaceShortName, currentWorkspaceColour } = useWorkspace();

  return (
    <header className="h-12 flex items-center gap-3 border-b bg-card px-4 flex-shrink-0">
      <SidebarTrigger className="-ml-1" />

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
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search... ⌘K"
            className="h-8 pl-8 text-sm bg-muted/50 border-0 focus-visible:ring-1"
          />
        </div>
      </div>

      <Button variant="ghost" size="icon" className="h-8 w-8 relative">
        <Bell className="h-4 w-4" />
      </Button>
    </header>
  );
}
