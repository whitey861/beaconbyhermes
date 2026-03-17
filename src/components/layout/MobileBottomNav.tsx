import { Home, Inbox, Search, LifeBuoy, Menu, BarChart3, Bell, Settings } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";

interface TabItem {
  label: string;
  icon: typeof Home;
  path?: string;
  action?: "search" | "more";
}

function getStaffTabs(): TabItem[] {
  return [
    { label: "Home", icon: Home, path: "/portal" },
    { label: "Requests", icon: Inbox, path: "/my-requests" },
    { label: "Search", icon: Search, action: "search" },
    { label: "Help", icon: LifeBuoy, path: "/help" },
    { label: "More", icon: Menu, action: "more" },
  ];
}

function getAgentTabs(): TabItem[] {
  return [
    { label: "Queue", icon: Inbox, path: "/agent/requests" },
    { label: "Dashboard", icon: BarChart3, path: "/agent/dashboard" },
    { label: "Search", icon: Search, action: "search" },
    { label: "Alerts", icon: Bell, path: "/notifications" },
    { label: "More", icon: Menu, action: "more" },
  ];
}

function getAdminTabs(): TabItem[] {
  return [
    { label: "Queue", icon: Inbox, path: "/agent/requests" },
    { label: "Dashboard", icon: BarChart3, path: "/agent/dashboard" },
    { label: "Search", icon: Search, action: "search" },
    { label: "Admin", icon: Settings, path: "/agent/admin" },
    { label: "More", icon: Menu, action: "more" },
  ];
}

export function MobileBottomNav({ onSearchOpen }: { onSearchOpen: () => void }) {
  const { isAgent, isSuperAdmin, profile, agentWorkspaces, signOut } = useAuth();
  const { currentWorkspaceSlug, setCurrentWorkspace } = useWorkspace();
  const location = useLocation();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);

  const currentWs = agentWorkspaces.find(w => w.workspace_slug === currentWorkspaceSlug);
  const isWsAdmin = currentWs?.workspace_role === "workspace_admin" || isSuperAdmin;

  const tabs = isWsAdmin ? getAdminTabs() : isAgent ? getAgentTabs() : getStaffTabs();

  const isActive = (path?: string) => {
    if (!path) return false;
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  const handleTab = (tab: TabItem) => {
    if (tab.action === "search") {
      onSearchOpen();
    } else if (tab.action === "more") {
      setMoreOpen(true);
    } else if (tab.path) {
      navigate(tab.path);
    }
  };

  // Items for the "More" sheet — everything not in the bottom tabs
  const moreNavItems = [
    { label: "Portal", icon: Home, path: "/portal" },
    { label: "My Requests", icon: Inbox, path: "/my-requests" },
    { label: "Knowledge Base", icon: LifeBuoy, path: "/knowledge" },
    { label: "Help", icon: LifeBuoy, path: "/help" },
    ...(isAgent ? [
      { label: "Announcements", icon: Bell, path: "/agent/announcements" },
      { label: "KB Editor", icon: LifeBuoy, path: "/agent/kb" },
      { label: "Reports", icon: BarChart3, path: "/agent/reports" },
      { label: "Canned Responses", icon: Menu, path: "/agent/canned-responses" },
    ] : []),
    ...(isSuperAdmin ? [
      { label: "Platform Admin", icon: Settings, path: "/platform-admin" },
    ] : []),
    ...(profile?.reporting_access || isSuperAdmin ? [
      { label: "Director Reports", icon: BarChart3, path: "/director-reports" },
    ] : []),
  ];

  const initials = profile?.full_name
    ?.split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) ?? "?";

  return (
    <>
      {/* Bottom Tab Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-[hsl(214,70%,19%)] border-t border-[hsl(214,50%,28%)]"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="flex items-center justify-around h-[60px]">
          {tabs.map((tab) => {
            const active = isActive(tab.path);
            return (
              <button
                key={tab.label}
                onClick={() => handleTab(tab)}
                className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full relative"
                aria-label={tab.label}
              >
                {active && (
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[hsl(var(--accent))]" />
                )}
                <tab.icon className={`h-[22px] w-[22px] ${active ? "text-white" : "text-white/50"}`} />
                <span className={`text-[10px] font-medium ${active ? "text-white" : "text-white/50"}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* More Bottom Sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="max-h-[90vh] rounded-t-2xl pb-safe">
          <SheetHeader className="pb-2">
            <SheetTitle className="text-left">Menu</SheetTitle>
          </SheetHeader>

          {/* Workspace switcher */}
          {isAgent && agentWorkspaces.length > 1 && (
            <>
              <div className="flex gap-2 overflow-x-auto py-2 px-1">
                {agentWorkspaces.map(ws => (
                  <button
                    key={ws.workspace_slug}
                    onClick={() => {
                      setCurrentWorkspace(ws.workspace_slug);
                      setMoreOpen(false);
                    }}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm whitespace-nowrap ${
                      ws.workspace_slug === currentWorkspaceSlug
                        ? "border-primary bg-primary/10 font-medium"
                        : "border-border"
                    }`}
                  >
                    <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: ws.workspace_colour }} />
                    {ws.workspace_short_name}
                  </button>
                ))}
              </div>
              <Separator className="my-2" />
            </>
          )}

          {/* Nav items */}
          <div className="overflow-y-auto max-h-[60vh]">
            {moreNavItems.map(item => (
              <button
                key={item.path}
                onClick={() => {
                  navigate(item.path);
                  setMoreOpen(false);
                }}
                className={`flex items-center gap-3 w-full px-3 h-12 rounded-lg text-sm transition-colors ${
                  isActive(item.path) ? "bg-accent/10 text-accent-foreground font-medium" : "text-foreground hover:bg-muted"
                }`}
              >
                <item.icon className="h-5 w-5 text-muted-foreground" />
                {item.label}
              </button>
            ))}
          </div>

          <Separator className="my-2" />

          {/* Profile + Sign out */}
          <div className="flex items-center gap-3 px-3 py-2">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{profile?.full_name}</p>
              <p className="text-xs text-muted-foreground truncate">{profile?.email}</p>
            </div>
            <button onClick={signOut} className="text-xs text-destructive font-medium px-3 py-1.5 rounded-md hover:bg-destructive/10">
              Sign out
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
