import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Monitor, Users, Scale, Landmark, Wallet, Search, Key, AlertTriangle,
  DollarSign, Calendar, FileText, HelpCircle, X, BookOpen, Eye, Clock,
  Info, AlertCircle, Wrench, Megaphone, Zap
} from "lucide-react";
import { ICON_MAP } from "@/lib/iconMap";
import { WORKSPACE_THEMES, PLATFORM_THEME } from "@/lib/workspaceThemes";
import { formatDistanceToNow } from "date-fns";
import { StatusPill, toneFromStatusName } from "@/components/atoms/StatusPill";

const WS_ICONS: Record<string, typeof Monitor> = {
  monitor: Monitor, users: Users, scale: Scale, landmark: Landmark, wallet: Wallet,
};

interface Workspace {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  colour: string;
  icon: string | null;
  description: string | null;
}

interface Announcement {
  id: string;
  title: string;
  body: string;
  type: string | null;
  workspace_id: string | null;
  show_from: string | null;
  show_until: string | null;
}

interface RecentRequest {
  id: string;
  request_number: string;
  title: string;
  workspace_id: string;
  updated_at: string | null;
  priority: string;
  workflow_statuses: { name: string; colour: string | null } | null;
}

interface KBArticle {
  id: string;
  title: string;
  summary: string | null;
  views: number | null;
  workspace_id: string | null;
  slug: string | null;
}

interface SearchResult {
  type: "service" | "article";
  id: string;
  title: string;
  description: string | null;
  workspace_short_name: string;
  workspace_colour: string;
  workspace_slug: string;
}

interface QuickAction {
  id: string;
  label: string;
  description: string | null;
  icon: string;
  action_type: string;
  target_service_id: string | null;
  target_workspace_slug: string | null;
  target_kb_article_id: string | null;
  target_url: string | null;
  open_in_new_tab: boolean;
  badge_text: string | null;
  badge_colour: string | null;
  restricted_to_department_ids: string[];
  workspace: { id: string; slug: string; short_name: string; colour: string; is_active: boolean } | null;
}

const ANNOUNCEMENT_STYLES: Record<string, { bg: string; border: string; icon: typeof Info }> = {
  info: { bg: "bg-blue-50", border: "border-blue-200", icon: Info },
  warning: { bg: "bg-amber-50", border: "border-amber-200", icon: AlertCircle },
  critical: { bg: "bg-red-50", border: "border-red-200", icon: AlertTriangle },
  maintenance: { bg: "bg-gray-50", border: "border-gray-200", icon: Wrench },
};

export default function PortalPage() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [allowedWsIds, setAllowedWsIds] = useState<string[] | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissedAnnouncements, setDismissedAnnouncements] = useState<Set<string>>(new Set());
  const [recentRequests, setRecentRequests] = useState<RecentRequest[]>([]);
  const [kbArticles, setKBArticles] = useState<KBArticle[]>([]);
  const [quickActions, setQuickActions] = useState<QuickAction[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const dismissed = sessionStorage.getItem("dismissed_announcements");
    if (dismissed) setDismissedAnnouncements(new Set(JSON.parse(dismissed)));

    supabase
      .from("workspaces")
      .select("id, slug, name, short_name, colour, icon, description")
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => { if (data) setWorkspaces(data); });

    // Fetch staff workspace access (skip for super admins / agents)
    if (user && profile?.platform_role !== "super_admin") {
      supabase
        .from("staff_workspace_access")
        .select("workspace_id")
        .eq("profile_id", user.id)
        .then(({ data }) => {
          if (data && data.length > 0) {
            setAllowedWsIds(data.map(r => r.workspace_id));
          }
          // If no rows, allowedWsIds stays null → show all
        });
    }

    supabase
      .from("announcements")
      .select("id, title, body, type, workspace_id, show_from, show_until")
      .eq("is_active", true)
      .lte("show_from", new Date().toISOString())
      .then(({ data }) => {
        if (data) {
          const now = new Date();
          setAnnouncements(
            data.filter(a => !a.show_until || new Date(a.show_until) > now)
          );
        }
      });

    supabase
      .from("requests")
      .select("id, request_number, title, workspace_id, updated_at, priority, workflow_statuses(name, colour)")
      .order("updated_at", { ascending: false })
      .limit(5)
      .then(({ data }) => { if (data) setRecentRequests(data as any); });

    supabase
      .from("kb_articles")
      .select("id, title, summary, views, workspace_id, slug")
      .eq("status", "published")
      .in("visibility", ["all_staff", "public"])
      .order("views", { ascending: false })
      .limit(6)
      .then(({ data }) => { if (data) setKBArticles(data); });

    supabase
      .from("portal_quick_actions")
      .select("id, label, description, icon, action_type, target_service_id, target_workspace_slug, target_kb_article_id, target_url, open_in_new_tab, badge_text, badge_colour, restricted_to_department_ids, workspace:workspace_id(id, slug, short_name, colour, is_active)")
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => { if (data) setQuickActions(data as any); });
  }, []);

  // Search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      const q = `%${searchQuery}%`;

      const [servicesRes, articlesRes] = await Promise.all([
        supabase
          .from("catalogue_services")
          .select("id, name, short_description, workspace_id, workspaces!inner(short_name, colour, slug)")
          .eq("is_active", true)
          .eq("is_visible_to_staff", true)
          .ilike("name", q)
          .limit(5),
        supabase
          .from("kb_articles")
          .select("id, title, summary, workspace_id, workspaces(short_name, colour, slug)")
          .eq("status", "published")
          .in("visibility", ["all_staff", "public"])
          .ilike("title", q)
          .limit(5),
      ]);

      const results: SearchResult[] = [];
      if (servicesRes.data) {
        servicesRes.data.forEach((s: any) => {
          results.push({
            type: "service",
            id: s.id,
            title: s.name,
            description: s.short_description,
            workspace_short_name: s.workspaces?.short_name ?? "",
            workspace_colour: s.workspaces?.colour ?? "#6B7280",
            workspace_slug: s.workspaces?.slug ?? "",
          });
        });
      }
      if (articlesRes.data) {
        articlesRes.data.forEach((a: any) => {
          results.push({
            type: "article",
            id: a.id,
            title: a.title,
            description: a.summary,
            workspace_short_name: a.workspaces?.short_name ?? "All",
            workspace_colour: a.workspaces?.colour ?? "#6B7280",
            workspace_slug: a.workspaces?.slug ?? "",
          });
        });
      }
      setSearchResults(results);
      setIsSearching(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const wsMap = useMemo(() => {
    const m: Record<string, Workspace> = {};
    workspaces.forEach(w => { m[w.id] = w; });
    return m;
  }, [workspaces]);

  const dismissAnnouncement = (id: string) => {
    const next = new Set(dismissedAnnouncements);
    next.add(id);
    setDismissedAnnouncements(next);
    sessionStorage.setItem("dismissed_announcements", JSON.stringify([...next]));
  };

  const visibleAnnouncements = announcements.filter(a => !dismissedAnnouncements.has(a.id));
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = profile?.full_name?.split(" ")[0] ?? "there";

  return (
    <div className="max-w-[1100px] mx-auto px-4 md:px-6 lg:px-10">
      {/* Greeting */}
      <div className="pt-6 md:pt-10 mb-5">
        <h1 className="font-display text-3xl md:text-[42px] font-semibold leading-[1.05] tracking-[-0.02em]">
          {greeting},{" "}
          <span
            className="bg-clip-text text-transparent"
            style={{
              backgroundImage: "linear-gradient(90deg, var(--ws) 0%, #2563EB 100%)",
              WebkitBackgroundClip: "text",
            }}
          >
            {firstName}
          </span>
        </h1>
        <p className="text-[13px] text-muted-foreground mt-2">
          {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          {" · What do you need help with today?"}
        </p>
      </div>

      {/* Announcements */}
      {visibleAnnouncements.length > 0 && (
        <div className="space-y-2">
          {visibleAnnouncements.map(a => {
            const style = ANNOUNCEMENT_STYLES[a.type ?? "info"] ?? ANNOUNCEMENT_STYLES.info;
            const AIcon = style.icon;
            return (
              <div key={a.id} className={`rounded-lg border p-3 flex items-start gap-3 ${style.bg} ${style.border}`}>
                <AIcon className="h-4 w-4 mt-0.5 flex-shrink-0 text-foreground/70" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{a.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{a.body}</p>
                </div>
                <button onClick={() => dismissAnnouncement(a.id)} className="text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Search */}
      <div className="relative mb-6 max-w-[720px]">
        <div
          className="relative rounded-[14px] bg-card border p-[6px] pl-1.5"
          style={{ boxShadow: "0 6px 24px rgba(15,30,55,.06), 0 1px 2px rgba(15,30,55,.04)" }}
        >
          <div className="relative flex items-center">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-[22px] w-[22px]" style={{ color: "var(--ws)" }} />
            <Input
              placeholder="Search services, articles and guides…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="h-[56px] pl-14 pr-20 text-[17px] font-display font-medium bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground/70"
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] border rounded px-1.5 py-0.5 bg-background font-mono">⌘K</kbd>
          </div>
        {searchQuery && searchResults.length > 0 && (
          <div className="absolute z-50 top-full mt-2 left-0 right-0 bg-card border rounded-lg shadow-lg max-h-80 overflow-auto">
            {searchResults.map(r => (
              <button
                key={`${r.type}-${r.id}`}
                className="w-full text-left px-4 py-2.5 hover:bg-muted/50 flex items-center gap-3 border-b last:border-0"
                onClick={() => {
                  setSearchQuery("");
                  if (r.type === "service") navigate(`/portal/${r.workspace_slug}`);
                }}
              >
                {r.type === "service" ? (
                  <Wrench className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                ) : (
                  <BookOpen className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{r.title}</p>
                  {r.description && <p className="text-xs text-muted-foreground truncate">{r.description}</p>}
                </div>
                <Badge
                  variant="secondary"
                  className="text-2xs flex-shrink-0"
                  style={{ color: r.workspace_colour, backgroundColor: `${r.workspace_colour}15` }}
                >
                  {r.workspace_short_name}
                </Badge>
              </button>
            ))}
          </div>
        )}
        {searchQuery && !isSearching && searchResults.length === 0 && (
          <div className="absolute z-50 top-full mt-2 left-0 right-0 bg-card border rounded-lg shadow-lg p-6 text-center">
            <p className="text-sm text-muted-foreground">No results found for "{searchQuery}"</p>
          </div>
        )}
      </div>
      </div>

      {/* Suggestion chips */}
      <div className="flex flex-wrap gap-2 mb-10">
        {["Reset my password", "New starter laptop", "Submit leave request", "Report an incident"].map((s) => (
          <button
            key={s}
            onClick={() => setSearchQuery(s)}
            className="text-[12.5px] font-medium px-2.5 py-[3px] rounded-full bg-card border hover:bg-muted/40 transition-colors"
            style={{ color: "var(--text-2)" }}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Service tiles — full workspace-color fills */}
      <div className="mb-10">
        <h2 className="font-sans text-[11px] font-bold tracking-[0.12em] uppercase text-muted-foreground mb-3">Services</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {workspaces.filter(ws => !allowedWsIds || allowedWsIds.includes(ws.id)).map(ws => {
            const Icon = WS_ICONS[ws.icon ?? ""] ?? Monitor;
            const wsTheme = WORKSPACE_THEMES[ws.slug] || PLATFORM_THEME;
            return (
              <button
                key={ws.id}
                onClick={() => navigate(`/portal/${ws.slug}`)}
                data-ws={ws.slug}
                className="relative overflow-hidden rounded-[14px] text-left text-white p-[18px] min-h-[130px] transition-all hover:-translate-y-[2px] hover:shadow-[0_10px_24px_rgba(0,0,0,0.12)] active:translate-y-0"
                style={{ background: `linear-gradient(135deg, ${wsTheme.primary} 0%, ${wsTheme.dark} 100%)` }}
              >
                {/* decorative circle */}
                <span
                  className="absolute -top-12 -right-12 h-[140px] w-[140px] rounded-full"
                  style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                  aria-hidden
                />
                <div className="relative flex flex-col h-full">
                  <div
                    className="h-9 w-9 rounded-[10px] flex items-center justify-center mb-3"
                    style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
                  >
                    <Icon className="h-[18px] w-[18px] text-white" />
                  </div>
                  <p className="font-display text-[18px] font-semibold leading-tight">{ws.short_name}</p>
                  <p className="text-[12px] mt-0.5 text-white/80 line-clamp-2">{ws.name}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Actions */}
      {(() => {
        const userDeptId = profile?.department_id;
        const filtered = quickActions
          .filter(a => !a.workspace || a.workspace.is_active)
          .filter(a => {
            if (!allowedWsIds || !a.workspace) return true;
            return allowedWsIds.includes(a.workspace.id);
          })
          .filter(a => {
            if (!a.restricted_to_department_ids?.length) return true;
            return userDeptId && a.restricted_to_department_ids.includes(userDeptId);
          });

        if (filtered.length === 0) return null;

        const handleClick = (action: QuickAction) => {
          switch (action.action_type) {
            case "catalogue_service":
              if (action.target_workspace_slug) navigate(`/portal/${action.target_workspace_slug}`);
              break;
            case "workspace_portal":
              if (action.target_workspace_slug) navigate(`/portal/${action.target_workspace_slug}`);
              break;
            case "kb_article":
              if (action.target_kb_article_id) navigate(`/knowledge/article/${action.target_kb_article_id}`);
              break;
            case "external_url":
              if (action.target_url) {
                if (action.open_in_new_tab) window.open(action.target_url, "_blank");
                else window.location.href = action.target_url;
              }
              break;
          }
        };

        return (
          <div className="mb-10">
            <h2 className="font-sans text-[11px] font-bold tracking-[0.12em] uppercase text-muted-foreground mb-3">Quick Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {filtered.map(action => {
                const wsTheme = action.workspace?.slug ? (WORKSPACE_THEMES[action.workspace.slug] ?? PLATFORM_THEME) : PLATFORM_THEME;
                const ActionIcon = ICON_MAP[action.icon] ?? Zap;
                return (
                  <button
                    key={action.id}
                    className="group relative flex items-center gap-3 rounded-[12px] border bg-card hover:shadow-sm transition-all text-left px-4 py-3.5"
                    onClick={() => handleClick(action)}
                  >
                    <div
                      className="h-[38px] w-[38px] rounded-[10px] flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${wsTheme.primary}14` }}
                    >
                      <ActionIcon className="h-[18px] w-[18px]" style={{ color: wsTheme.primary }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-semibold leading-tight truncate">{action.label}</p>
                      {action.description && (
                        <p className="text-[12px] leading-tight mt-0.5 truncate" style={{ color: "var(--text-3)" }}>{action.description}</p>
                      )}
                    </div>
                    <span className="text-muted-foreground/60 group-hover:translate-x-0.5 transition-transform">→</span>
                    {action.badge_text && (
                      <span className="absolute -top-1.5 -right-1.5 text-2xs px-1.5 py-0.5 rounded-full text-white font-medium" style={{ backgroundColor: action.badge_colour ?? "#6B7280" }}>
                        {action.badge_text}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Recent Requests */}
      {recentRequests.length > 0 && (
        <div className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-sans text-[11px] font-bold tracking-[0.12em] uppercase text-muted-foreground">My Recent Requests</h2>
            <button
              onClick={() => navigate("/my-requests")}
              className="text-xs hover:underline font-semibold"
              style={{ color: "var(--ws)" }}
            >
              View all →
            </button>
          </div>
          <Card className="rounded-[12px]">
            <CardContent className="p-0">
              <div className="divide-y">
                {recentRequests.map(req => {
                  const ws = wsMap[req.workspace_id];
                  const status = req.workflow_statuses as any;
                  const wsTheme = ws ? (WORKSPACE_THEMES[ws.slug] ?? PLATFORM_THEME) : PLATFORM_THEME;
                  return (
                    <button
                      key={req.id}
                      className="w-full flex flex-col md:flex-row md:items-center gap-1 md:gap-3 px-4 py-3 hover:bg-muted/30 transition-colors text-left"
                      onClick={() => navigate(`/portal/requests/${req.id}`)}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold w-[78px] tnum" style={{ color: "var(--text-3)" }}>
                          {req.request_number}
                        </span>
                        {status && (
                          <span className="md:hidden">
                            <StatusPill label={status.name} tone={toneFromStatusName(status.name)} />
                          </span>
                        )}
                      </div>
                      <span className="text-[13.5px] font-medium flex-1 truncate line-clamp-2 md:line-clamp-1">{req.title}</span>
                      <div className="flex items-center gap-2">
                        {ws && (
                          <span
                            className="text-[10.5px] font-semibold rounded-full px-2 py-0.5"
                            style={{ color: wsTheme.primary, backgroundColor: wsTheme.light }}
                          >
                            {ws.short_name}
                          </span>
                        )}
                        <span className="text-[12px] tnum w-[110px] text-right" style={{ color: "var(--text-3)" }}>
                          {req.updated_at && formatDistanceToNow(new Date(req.updated_at), { addSuffix: true })}
                        </span>
                        {status && (
                          <span className="hidden md:inline-flex">
                            <StatusPill label={status.name} tone={toneFromStatusName(status.name)} />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Helpful Articles */}
      {kbArticles.length > 0 && (
        <div className="mb-10">
          <h2 className="text-[13px] font-semibold tracking-[0.06em] uppercase text-muted-foreground mb-4">Helpful Articles</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {kbArticles.map(article => {
              const ws = article.workspace_id ? wsMap[article.workspace_id] : null;
              return (
                <Card key={article.id} className="hover:shadow-sm transition-shadow cursor-pointer">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <p className="text-sm font-medium line-clamp-2">{article.title}</p>
                      {ws && (
                        <Badge
                          variant="secondary"
                          className="text-2xs flex-shrink-0"
                          style={{ color: ws.colour, backgroundColor: `${ws.colour}12` }}
                        >
                          {ws.short_name}
                        </Badge>
                      )}
                    </div>
                    {article.summary && (
                      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{article.summary}</p>
                    )}
                    <div className="flex items-center gap-1 text-2xs text-muted-foreground">
                      <Eye className="h-3 w-3" />
                      <span>{article.views ?? 0} views</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
