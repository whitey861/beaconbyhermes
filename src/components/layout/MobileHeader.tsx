import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { NotificationBell } from "@/components/NotificationBell";

export function MobileHeader() {
  const { currentWorkspaceShortName, currentWorkspaceColour } = useWorkspace();
  const { profile, isAgent } = useAuth();

  const initials = profile?.full_name
    ?.split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) ?? "?";

  return (
    <header className="h-12 flex items-center gap-3 border-b bg-card px-3 flex-shrink-0 lg:hidden">

      <div className="flex-1 flex items-center justify-center gap-2">
        <span className="text-sm font-semibold text-foreground">
          {isAgent && currentWorkspaceShortName ? currentWorkspaceShortName : "ServiceHub"}
        </span>
        {isAgent && currentWorkspaceShortName && currentWorkspaceColour && (
          <div className="h-2 w-2 rounded-full" style={{ backgroundColor: currentWorkspaceColour }} />
        )}
      </div>

      <NotificationBell />
      <button onClick={() => window.location.href = "/profile"} className="p-0.5" aria-label="Profile">
        <Avatar className="h-7 w-7">
          <AvatarFallback className="text-xs bg-muted">{initials}</AvatarFallback>
        </Avatar>
      </button>
    </header>
  );
}
