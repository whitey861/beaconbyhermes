import {
  Monitor, Users, Scale, Landmark, Wallet,
  Home, Inbox, BookOpen, BarChart3, Settings,
  AlertTriangle, GitBranch, Bug, HardDrive,
  ChevronDown, LogOut, Megaphone, Zap, MessageSquare, Bell, TrendingUp, LifeBuoy, Upload, CalendarClock
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel,
  SidebarGroupContent, SidebarMenu, SidebarMenuButton,
  SidebarMenuItem, SidebarFooter, SidebarHeader, useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";

const WORKSPACE_ICONS: Record<string, typeof Monitor> = {
  monitor: Monitor, users: Users, scale: Scale, landmark: Landmark, wallet: Wallet,
};

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { profile, agentWorkspaces, isAgent, isSuperAdmin, signOut } = useAuth();
  const hasReportingAccess = isSuperAdmin || profile?.reporting_access;
  const { currentWorkspaceSlug, currentWorkspaceName, currentWorkspaceColour, setCurrentWorkspace } = useWorkspace();

  const currentWs = agentWorkspaces.find(w => w.workspace_slug === currentWorkspaceSlug);
  const isIT = currentWorkspaceSlug === "it";

  const staffNav = [
    { title: "Portal", url: "/portal", icon: Home },
    { title: "My Requests", url: "/my-requests", icon: Inbox },
    { title: "Knowledge Base", url: "/knowledge", icon: BookOpen },
  ];

  const agentNav = [
    { title: "Dashboard", url: "/agent/dashboard", icon: BarChart3 },
    { title: "Requests", url: "/agent/requests", icon: Inbox },
  ];

  const itilNav = [
    { title: "Incidents", url: "/agent/incidents", icon: AlertTriangle },
    { title: "Changes", url: "/agent/changes", icon: GitBranch },
    { title: "Problems", url: "/agent/problems", icon: Bug },
    { title: "Assets", url: "/agent/assets", icon: HardDrive },
    { title: "Scheduled", url: "/agent/scheduled", icon: CalendarClock },
  ];

  const kbNav = [
    { title: "Knowledge Base", url: "/agent/kb", icon: BookOpen },
    { title: "Announcements", url: "/agent/announcements", icon: Megaphone },
  ];

  const adminNav = [
    { title: "Automation", url: "/agent/automation", icon: Zap },
    { title: "Canned Responses", url: "/agent/canned-responses", icon: MessageSquare },
    { title: "Reports", url: "/agent/reports", icon: BarChart3 },
    { title: "Workspace Admin", url: "/agent/admin", icon: Settings },
  ];

  const initials = profile?.full_name
    ?.split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) ?? "?";

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="bg-sidebar p-3">
        {!collapsed && (
          <div className="flex items-center gap-2 px-1 mb-2">
            <div className="h-7 w-7 rounded bg-accent flex items-center justify-center">
              <span className="text-accent-foreground text-xs font-bold">SH</span>
            </div>
            <span className="text-sm font-semibold text-sidebar-foreground">PMHC ServiceHub</span>
          </div>
        )}

        {isAgent && agentWorkspaces.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger className="w-full rounded-md px-2 py-1.5 text-left text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent transition-colors flex items-center gap-2">
              {currentWs && (
                <>
                  <div
                    className="h-2 w-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: currentWs.workspace_colour }}
                  />
                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate">{currentWs.workspace_short_name}</span>
                      <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                    </>
                  )}
                </>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {agentWorkspaces.map(ws => {
                const Icon = WORKSPACE_ICONS[ws.workspace_icon ?? ""] ?? Monitor;
                return (
                  <DropdownMenuItem
                    key={ws.workspace_slug}
                    onClick={() => setCurrentWorkspace(ws.workspace_slug)}
                    className="gap-2"
                  >
                    <div
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: ws.workspace_colour }}
                    />
                    <Icon className="h-4 w-4" />
                    <span>{ws.workspace_short_name}</span>
                    <span className="ml-auto text-2xs text-muted-foreground">{ws.workspace_role}</span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </SidebarHeader>

      <SidebarContent className="bg-sidebar">
        {/* Staff nav - always visible */}
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/50 text-2xs uppercase tracking-wider">
            Self Service
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {staffNav.map(item => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                      activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
                    >
                      <item.icon className="h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Agent nav */}
        {isAgent && currentWorkspaceSlug && (
          <>
            <Separator className="bg-sidebar-border mx-3" />
            <SidebarGroup>
              <SidebarGroupLabel className="text-sidebar-foreground/50 text-2xs uppercase tracking-wider">
                {currentWs?.workspace_short_name ?? "Workspace"}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {agentNav.map(item => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild>
                        <NavLink
                          to={item.url}
                          className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                          activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
                        >
                          <item.icon className="h-4 w-4" />
                          {!collapsed && <span>{item.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                  {isIT && itilNav.map(item => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild>
                        <NavLink
                          to={item.url}
                          className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                          activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
                        >
                          <item.icon className="h-4 w-4" />
                          {!collapsed && <span>{item.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                  {kbNav.map(item => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild>
                        <NavLink
                          to={item.url}
                          className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                          activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
                        >
                          <item.icon className="h-4 w-4" />
                          {!collapsed && <span>{item.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                  {adminNav.map(item => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild>
                        <NavLink
                          to={item.url}
                          className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                          activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
                        >
                          <item.icon className="h-4 w-4" />
                          {!collapsed && <span>{item.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}

        {hasReportingAccess && (
          <>
            <Separator className="bg-sidebar-border mx-3" />
            <SidebarGroup>
              <SidebarGroupLabel className="text-sidebar-foreground/50 text-2xs uppercase tracking-wider">
                Executive
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to="/director-reports"
                        className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
                      >
                        <TrendingUp className="h-4 w-4" style={{ color: "#D97706" }} />
                        {!collapsed && <span style={{ color: "#D97706" }}>Director Reports</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}

        {isSuperAdmin && (
          <>
            <Separator className="bg-sidebar-border mx-3" />
            <SidebarGroup>
              <SidebarGroupLabel className="text-sidebar-foreground/50 text-2xs uppercase tracking-wider">
                Platform
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to="/platform-admin"
                        className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
                      >
                        <Settings className="h-4 w-4" />
                        {!collapsed && <span>Platform Admin</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to="/admin/import"
                        className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
                      >
                        <Upload className="h-4 w-4" />
                        {!collapsed && <span>Import</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
        <Separator className="bg-sidebar-border mx-3" />
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <NavLink
                    to="/help"
                    className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                    activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
                  >
                    <LifeBuoy className="h-4 w-4" />
                    {!collapsed && <span>Help</span>}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="bg-sidebar p-3">
        <DropdownMenu>
          <DropdownMenuTrigger className="w-full flex items-center gap-2 rounded-md p-1.5 text-sidebar-foreground hover:bg-sidebar-accent transition-colors">
            <Avatar className="h-7 w-7">
              <AvatarFallback className="bg-sidebar-accent text-sidebar-foreground text-xs">
                {initials}
              </AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="flex-1 min-w-0 text-left">
                <p className="text-xs font-medium truncate">{profile?.full_name}</p>
                <p className="text-2xs text-sidebar-foreground/50 truncate">{profile?.email}</p>
              </div>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => window.location.href = "/profile"} className="gap-2">
              <Settings className="h-4 w-4" />
              Profile & Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={signOut} className="gap-2 text-destructive">
              <LogOut className="h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
