import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Search, BookOpen, ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { icons } from "lucide-react";

function getAudienceForProfile(profile: any): string[] {
  const audiences = ["staff"];
  if (profile?.platform_role === "super_admin") {
    audiences.push("agent", "workspace_admin", "super_admin");
  }
  return audiences;
}

export default function HelpCentrePage() {
  const { profile, agentWorkspaces } = useAuth();
import { Search, BookOpen, ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { icons } from "lucide-react";

function getAudienceForProfile(profile: any): string[] {
  const audiences = ["staff"];
  if (profile?.platform_role === "super_admin") {
    audiences.push("agent", "workspace_admin", "super_admin");
  }
  return audiences;
}

export default function HelpCentrePage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [sections, setSections] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [featuredArticles, setFeaturedArticles] = useState<any[]>([]);
  const [recentArticles, setRecentArticles] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  const userAudiences = getAudienceForProfile(profile);

  useEffect(() => {
    const fetchData = async () => {
      const [secRes, artRes] = await Promise.all([
        supabase.from("help_sections").select("*").eq("is_published", true).order("sort_order"),
        supabase.from("help_articles").select("*, help_sections(slug, title, colour)").eq("is_published", true).order("sort_order"),
      ]);
      
      const allSections = (secRes.data || []).filter((s: any) =>
        s.audience?.some((a: string) => userAudiences.includes(a))
      );
      const allArticles = (artRes.data || []).filter((a: any) =>
        a.audience?.some((aud: string) => userAudiences.includes(aud))
      );

      setSections(allSections);
      setArticles(allArticles);
      setFeaturedArticles(allArticles.filter((a: any) => a.is_featured));
      setRecentArticles(
        [...allArticles].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 5)
      );
    };
    fetchData();
  }, [profile]);

  const doSearch = useCallback(
    async (q: string) => {
      if (q.length < 2) { setSearchResults([]); return; }
      setSearching(true);
      const { data } = await supabase
        .from("help_articles")
        .select("id, slug, title, summary, audience, help_sections(slug, title, colour)")
        .eq("is_published", true)
        .or(`title.ilike.%${q}%,summary.ilike.%${q}%,content.ilike.%${q}%`)
        .limit(10);

      const filtered = (data || []).filter((a: any) =>
        a.audience?.some((aud: string) => userAudiences.includes(aud))
      );
      setSearchResults(filtered);
      setSearching(false);

      // Log search
      if (profile?.id) {
        supabase.from("help_search_log").insert({
          profile_id: profile.id,
          query: q,
          results_count: filtered.length,
        }).then(() => {});
      }
    },
    [profile, userAudiences]
  );

  useEffect(() => {
    const timer = setTimeout(() => doSearch(searchQuery), 400);
    return () => clearTimeout(timer);
  }, [searchQuery, doSearch]);

  const sectionArticleCount = (sectionId: string) =>
    articles.filter((a) => a.section_id === sectionId).length;

  const renderIcon = (iconName: string | null, className?: string) => {
    if (!iconName) return <BookOpen className={className} />;
    const IconComp = (icons as any)[iconName.split("-").map((s: string, i: number) => i === 0 ? s : s[0].toUpperCase() + s.slice(1)).join("")] || (icons as any)[iconName.charAt(0).toUpperCase() + iconName.slice(1)] || BookOpen;
    return <IconComp className={className} />;
  };

  const navigateToArticle = (article: any) => {
    const sectionSlug = article.help_sections?.slug || "general";
    navigate(`/help/${sectionSlug}/${article.slug}`);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Hero Search */}
      <div className="text-center space-y-4 pt-4">
        <h1 className="text-3xl font-bold text-foreground">How can we help you?</h1>
        <p className="text-muted-foreground">Search the ServiceHub help centre or browse by topic below</p>
        <div className="relative max-w-xl mx-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search help articles..."
            className="pl-10 h-11"
          />
          {searchQuery.length >= 2 && (
            <Card className="absolute top-full left-0 right-0 mt-1 z-50 max-h-80 overflow-auto">
              <CardContent className="p-2">
                {searching && <p className="text-sm text-muted-foreground p-2">Searching...</p>}
                {!searching && searchResults.length === 0 && (
                  <p className="text-sm text-muted-foreground p-2">No results found</p>
                )}
                {searchResults.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => { navigateToArticle(a); setSearchQuery(""); }}
                    className="w-full text-left p-2 rounded hover:bg-muted flex items-start gap-2"
                  >
                    <BookOpen className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium">{a.title}</p>
                      {a.summary && <p className="text-xs text-muted-foreground line-clamp-1">{a.summary}</p>}
                      {a.help_sections && (
                        <Badge variant="secondary" className="text-2xs mt-1" style={{ color: a.help_sections.colour ?? undefined }}>
                          {a.help_sections.title}
                        </Badge>
                      )}
                    </div>
                  </button>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Featured Articles */}
      {featuredArticles.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-3">Featured Articles</h2>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {featuredArticles.map((a) => (
              <Card
                key={a.id}
                className="min-w-[260px] max-w-[300px] cursor-pointer hover:shadow-md transition-shadow flex-shrink-0"
                onClick={() => navigateToArticle(a)}
              >
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-medium line-clamp-1">{a.title}</h3>
                  </div>
                  {a.summary && <p className="text-xs text-muted-foreground line-clamp-2">{a.summary}</p>}
                  {a.help_sections && (
                    <Badge variant="secondary" className="text-2xs" style={{ color: a.help_sections.colour ?? undefined }}>
                      {a.help_sections.title}
                    </Badge>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Sections Grid */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Browse by Topic</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sections.map((s) => (
            <Card
              key={s.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate(`/help/${s.slug}`)}
            >
              <CardContent className="p-4 flex items-start gap-3">
                <div
                  className="h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${s.colour}15`, color: s.colour }}
                >
                  {renderIcon(s.icon, "h-5 w-5")}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">{s.title}</h3>
                  {s.description && <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{s.description}</p>}
                  <p className="text-xs text-muted-foreground mt-1">{sectionArticleCount(s.id)} articles</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Manual Download Banner */}
      <div className="rounded-lg p-6 text-center" style={{ backgroundColor: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}>
        <h2 className="text-lg font-semibold mb-1">New to ServiceHub?</h2>
        <p className="text-sm opacity-90 mb-4">Download your comprehensive guide to get started quickly.</p>
        <div className="flex flex-wrap gap-2 justify-center">
          <button onClick={() => window.open("/help/manuals/staff", "_blank")} className="px-4 py-2 rounded-md text-sm font-medium bg-white/20 hover:bg-white/30 transition-colors">📘 Staff Guide</button>
          {(profile?.platform_role === "super_admin" || agentWorkspaces.length > 0) && (
            <button onClick={() => window.open("/help/manuals/agent", "_blank")} className="px-4 py-2 rounded-md text-sm font-medium bg-white/20 hover:bg-white/30 transition-colors">📗 Agent Guide</button>
          )}
          {(profile?.platform_role === "super_admin" || agentWorkspaces.some((w: any) => w.workspace_role === "workspace_admin")) && (
            <button onClick={() => window.open("/help/manuals/workspace-admin", "_blank")} className="px-4 py-2 rounded-md text-sm font-medium bg-white/20 hover:bg-white/30 transition-colors">📙 Admin Guide</button>
          )}
          {profile?.platform_role === "super_admin" && (
            <button onClick={() => window.open("/help/manuals/platform-admin", "_blank")} className="px-4 py-2 rounded-md text-sm font-medium bg-white/20 hover:bg-white/30 transition-colors">📕 Platform Admin Guide</button>
          )}
        </div>
      </div>
      {recentArticles.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-3">Recently Updated Articles</h2>
          <div className="space-y-2">
            {recentArticles.map((a) => (
              <button
                key={a.id}
                onClick={() => navigateToArticle(a)}
                className="w-full text-left flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors"
              >
                <ExternalLink className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{a.title}</p>
                  {a.summary && <p className="text-xs text-muted-foreground line-clamp-1">{a.summary}</p>}
                </div>
                <span className="text-xs text-muted-foreground flex-shrink-0">
                  {new Date(a.updated_at).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
