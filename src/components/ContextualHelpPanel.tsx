import { useState, useEffect } from "react";
import { X, BookOpen, Search, ExternalLink } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const PAGE_KEY_MAP: Record<string, string> = {
  "/agent/dashboard": "dashboard",
  "/agent/requests": "request_queue",
  "/portal": "portal_home",
  "/my-requests": "my_requests",
  "/agent/assets": "asset_list",
  "/agent/changes": "change_list",
  "/agent/problems": "problem_list",
  "/knowledge": "kb_browse",
  "/agent/reports": "reports_overview",
  "/director-reports": "director_reports",
  "/help": "help_home",
};

function getPageKey(pathname: string): string | null {
  // Exact match first
  if (PAGE_KEY_MAP[pathname]) return PAGE_KEY_MAP[pathname];

  // Pattern matches
  if (/^\/agent\/requests\/[^/]+$/.test(pathname)) return "request_detail";
  if (/^\/portal\/approvals\/[^/]+$/.test(pathname)) return "approval_decision";
  if (/^\/agent\/assets\/[^/]+$/.test(pathname)) return "asset_detail";
  if (/^\/agent\/changes\/[^/]+$/.test(pathname)) return "change_detail";
  if (/^\/it\/troubleshooters/.test(pathname)) return "diagnostic_trees";
  if (/^\/platform-admin/.test(pathname)) {
    return "user_management";
  }
  if (/\/admin\/catalogue/.test(pathname)) return "catalogue_admin";
  if (/\/admin\/workflows/.test(pathname)) return "workflow_admin";
  if (/\/admin\/forms/.test(pathname)) return "form_builder";
  if (/\/admin\/sla/.test(pathname)) return "sla_admin";
  if (/\/admin\/automation/.test(pathname) || /\/agent\/automation/.test(pathname)) return "automation_admin";
  if (/\/admin\/agents/.test(pathname)) return "agents_teams_admin";

  return null;
}

interface ContextualHelpPanelProps {
  open: boolean;
  onClose: () => void;
}

export function ContextualHelpPanel({ open, onClose }: ContextualHelpPanelProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [tooltip, setTooltip] = useState<any>(null);
  const [featuredArticles, setFeaturedArticles] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const pageKey = getPageKey(location.pathname);

  useEffect(() => {
    if (!open) return;
    setSearchQuery("");
    setSearchResults([]);

    const fetchTooltip = async () => {
      setLoading(true);
      if (pageKey) {
        const { data } = await supabase
          .from("help_tooltips")
          .select("*, help_articles(slug, title, help_sections(slug))")
          .eq("page_key", pageKey)
          .eq("is_active", true)
          .maybeSingle();
        setTooltip(data);
      } else {
        setTooltip(null);
      }

      const { data: featured } = await supabase
        .from("help_articles")
        .select("id, slug, title, summary, help_sections(slug)")
        .eq("is_published", true)
        .eq("is_featured", true)
        .limit(3);
      setFeaturedArticles(featured || []);
      setLoading(false);
    };
    fetchTooltip();
  }, [open, pageKey]);

  useEffect(() => {
    if (searchQuery.length < 2) { setSearchResults([]); return; }
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("help_articles")
        .select("id, slug, title, summary, help_sections(slug)")
        .eq("is_published", true)
        .or(`title.ilike.%${searchQuery}%,content.ilike.%${searchQuery}%`)
        .limit(5);
      setSearchResults(data || []);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const goToArticle = (article: any) => {
    const sectionSlug = article.help_sections?.slug || "general";
    navigate(`/help/${sectionSlug}/${article.slug}`);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed right-0 top-12 bottom-0 w-[280px] bg-card border-l shadow-lg z-40 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <h3 className="text-sm font-semibold text-foreground">Help for this page</h3>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-4">
        {loading ? (
          <p className="text-xs text-muted-foreground">Loading...</p>
        ) : tooltip ? (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground">{tooltip.title}</h4>
            <div className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {tooltip.body?.split("**").map((part: string, i: number) =>
                i % 2 === 1 ? <strong key={i} className="text-foreground">{part}</strong> : part
              )}
            </div>
            {tooltip.help_articles && (
              <button
                onClick={() => goToArticle(tooltip.help_articles)}
                className="flex items-center gap-1.5 text-xs text-primary hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                Read full article
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search help..."
                className="pl-7 h-8 text-xs"
              />
            </div>

            {searchResults.length > 0 ? (
              <div className="space-y-1">
                {searchResults.map((a) => (
                  <button key={a.id} onClick={() => goToArticle(a)} className="w-full text-left p-2 rounded hover:bg-muted">
                    <p className="text-xs font-medium">{a.title}</p>
                    {a.summary && <p className="text-2xs text-muted-foreground line-clamp-1">{a.summary}</p>}
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">No specific help for this page. Try these:</p>
                {featuredArticles.map((a) => (
                  <button key={a.id} onClick={() => goToArticle(a)} className="w-full text-left p-2 rounded hover:bg-muted flex items-start gap-2">
                    <BookOpen className="h-3 w-3 mt-0.5 text-muted-foreground flex-shrink-0" />
                    <div>
                      <p className="text-xs font-medium">{a.title}</p>
                      {a.summary && <p className="text-2xs text-muted-foreground line-clamp-1">{a.summary}</p>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <div className="px-4 py-3 border-t">
        <button onClick={() => { navigate("/help"); onClose(); }} className="text-xs text-primary hover:underline">
          Browse all help →
        </button>
      </div>
    </div>
  );
}
