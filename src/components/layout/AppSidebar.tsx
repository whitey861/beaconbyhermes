import {
  Monitor, Users, Scale, Landmark, Wallet,
  Home, Inbox, BookOpen, BarChart3, Settings,
  AlertTriangle, GitBranch, Bug, HardDrive,
  ChevronDown, LogOut, Megaphone, Zap, MessageSquare, Bell, TrendingUp, LifeBuoy, Upload, CalendarClock, Briefcase
  , Activity
} from "lucide-react";
import { BeaconIcon } from "@/components/BeaconIcon";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { WORKSPACE_THEMES } from "@/lib/workspaceThemes";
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
  const { currentWorkspaceSlug, currentWorkspaceName, currentWorkspaceColour, setCurrentWorkspace, theme } = useWorkspace();

  const currentWs = agentWorkspaces.find(w => w.workspace_slug === currentWorkspaceSlug);
  const isIT = currentWorkspaceSlug === "it";
  const isLegal = currentWorkspaceSlug === "legal";

  const staffNav = [
    { title: "Portal", url: "/portal", icon: Home },
    { title: "My Requests", url: "/my-requests", icon: Inbox },
    { title: "Request Tracking", url: "/my-requests/tracking", icon: Activity },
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

  const navItemClass = "text-sidebar-foreground/80 hover:text-sidebar-foreground";
  const navActiveClass = "text-sidebar-foreground font-medium";

  return (
    <Sidebar collapsible="icon" className="border-r-0" data-ws-sidebar>
      <SidebarHeader className="p-3" style={{ backgroundColor: theme.primary }}>
        {!collapsed && (
          <div className="flex items-center gap-2 px-1 mb-3">
            <BeaconIcon size={28} arcColor="white" dotColor={theme.accent} />
            <span className="font-display text-[17px] font-semibold tracking-[-0.01em] text-white">Beacon</span>
          </div>
        )}

        {isAgent && agentWorkspaces.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="w-full rounded-[10px] px-2.5 text-left text-sm text-white hover:bg-white/15 transition-colors flex items-center gap-2.5"
              style={{
                minHeight: collapsed ? 40 : 56,
                backgroundColor: "rgba(255,255,255,0.10)",
                border: "1px solid rgba(255,255,255,0.18)",
              }}
            >
              {currentWs && (
                <>
                  <div
                    className="h-7 w-7 rounded-md flex items-center justify-center flex-shrink-0 text-[10.5px] font-bold tracking-wider text-white"
                    style={{ backgroundColor: theme.dark }}
                  >
                    {(currentWs.workspace_short_name ?? "•").slice(0, 2).toUpperCase()}
                  </div>
                  {!collapsed && (
                    <>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-semibold leading-tight truncate text-white">
                          {currentWs.workspace_short_name}
                        </p>
                        <p className="text-[10.5px] leading-tight text-white/65 truncate">
                          {currentWs.workspace_name}
                        </p>
                      </div>
                      <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                    </>
                  )}
                </>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {agentWorkspaces.map(ws => {
                const Icon = WORKSPACE_ICONS[ws.workspace_icon ?? ""] ?? Monitor;
                const wsTheme = WORKSPACE_THEMES[ws.workspace_slug];
                const isActive = currentWorkspaceSlug === ws.workspace_slug;
                return (
                  <DropdownMenuItem
                    key={ws.workspace_slug}
                    onClick={() => setCurrentWorkspace(ws.workspace_slug)}
                    className="gap-2"
                    style={isActive ? {
                      backgroundColor: `${wsTheme?.light || ws.workspace_colour + '15'}`,
                      borderLeft: `3px solid ${wsTheme?.primary || ws.workspace_colour}`,
                      color: wsTheme?.primary || ws.workspace_colour,
                      fontWeight: 600,
                    } : undefined}
                  >
                    <div
                      className="h-3 w-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: wsTheme?.primary || ws.workspace_colour }}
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

      <SidebarContent style={{ backgroundColor: theme.primary }}>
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
                      className={`${navItemClass} hover:bg-white/10`}
                      activeClassName={navActiveClass}
                      activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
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
            <Separator className="mx-3" style={{ backgroundColor: `rgba(255,255,255,0.12)` }} />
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
                          className={`${navItemClass} hover:bg-white/10`}
                          activeClassName={navActiveClass}
                          activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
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
                          className={`${navItemClass} hover:bg-white/10`}
                          activeClassName={navActiveClass}
                          activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
                        >
                          <item.icon className="h-4 w-4" />
                          {!collapsed && <span>{item.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                  {isLegal && (
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild>
                        <NavLink
                          to="/agent/matters"
                          className={`${navItemClass} hover:bg-white/10`}
                          activeClassName={navActiveClass}
                          activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
                        >
                          <Briefcase className="h-4 w-4" />
                          {!collapsed && <span>Matters</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )}
                  {kbNav.map(item => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild>
                        <NavLink
                          to={item.url}
                          className={`${navItemClass} hover:bg-white/10`}
                          activeClassName={navActiveClass}
                          activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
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
                          className={`${navItemClass} hover:bg-white/10`}
                          activeClassName={navActiveClass}
                          activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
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
            <Separator className="mx-3" style={{ backgroundColor: `rgba(255,255,255,0.12)` }} />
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
                        className={`${navItemClass} hover:bg-white/10`}
                        activeClassName={navActiveClass}
                        activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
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
            <Separator className="mx-3" style={{ backgroundColor: `rgba(255,255,255,0.12)` }} />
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
                        className={`${navItemClass} hover:bg-white/10`}
                        activeClassName={navActiveClass}
                        activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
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
                        className={`${navItemClass} hover:bg-white/10`}
                        activeClassName={navActiveClass}
                        activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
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
        <Separator className="mx-3" style={{ backgroundColor: `rgba(255,255,255,0.12)` }} />
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <NavLink
                    to="/help"
                    className={`${navItemClass} hover:bg-white/10`}
                    activeClassName={navActiveClass}
                    activeStyle={{ backgroundColor: 'rgba(255,255,255,0.15)', borderLeft: '3px solid #ffffff', fontWeight: 600 }}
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

      <SidebarFooter className="p-3 border-t border-white/12" style={{ backgroundColor: theme.primary }}>
        <DropdownMenu>
          <DropdownMenuTrigger className="w-full flex items-center gap-2 rounded-md p-1.5 text-sidebar-foreground hover:bg-white/10 transition-colors">
            <Avatar className="h-7 w-7">
              <AvatarFallback className="text-xs" style={{ backgroundColor: `rgba(var(--ws-accent-rgb), 0.3)`, color: theme.text }}>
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
