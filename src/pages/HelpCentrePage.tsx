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

  const manuals: { label: string; href: string; show: boolean }[] = [
    { label: "Staff Guide", href: "/help/manuals/staff", show: true },
    { label: "Agent Guide", href: "/help/manuals/agent", show: profile?.platform_role === "super_admin" || agentWorkspaces.length > 0 },
    { label: "Admin Guide", href: "/help/manuals/workspace-admin", show: profile?.platform_role === "super_admin" || agentWorkspaces.some((w: any) => w.workspace_role === "workspace_admin") },
    { label: "Platform Admin Guide", href: "/help/manuals/platform-admin", show: profile?.platform_role === "super_admin" },
  ];

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pb-12 space-y-10">
      {/* Hero */}
      <section className="pt-12 text-center">
        <h1
          className="text-[30px] font-semibold leading-tight"
          style={{ fontFamily: "var(--font-display, Sora, Inter, sans-serif)", color: "var(--text)" }}
        >
          How can we help you?
        </h1>
        <div className="relative mx-auto mt-6" style={{ maxWidth: 540 }}>
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5" style={{ color: "var(--bcn-primary)" }} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search help articles…"
            className="w-full bg-white outline-none"
            style={{
              height: 52,
              paddingLeft: 48,
              paddingRight: 60,
              borderRadius: 12,
              border: "1px solid var(--border)",
              boxShadow: "var(--shadow-2)",
              fontSize: 15,
              fontFamily: "var(--font-display, Inter, sans-serif)",
              color: "var(--text)",
            }}
          />
          <span
            className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center px-2 h-[22px] rounded text-[11px] font-mono"
            style={{ background: "var(--surface-3)", color: "var(--text-3)" }}
          >⌘K</span>

          {searchQuery.length >= 2 && (
            <div
              className="absolute top-full left-0 right-0 mt-2 z-50 max-h-80 overflow-auto bg-white text-left"
              style={{ borderRadius: 12, border: "1px solid var(--border)", boxShadow: "var(--shadow-2)" }}
            >
              <div className="p-2">
                {searching && <p className="text-sm p-2" style={{ color: "var(--text-3)" }}>Searching...</p>}
                {!searching && searchResults.length === 0 && (
                  <p className="text-sm p-2" style={{ color: "var(--text-3)" }}>No results found</p>
                )}
                {searchResults.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => { navigateToArticle(a); setSearchQuery(""); }}
                    className="w-full text-left p-3 rounded hover:bg-[var(--surface-2)] flex items-start gap-2 min-h-[44px]"
                  >
                    <BookOpen className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: "var(--text-3)" }} />
                    <div>
                      <p className="text-sm font-medium">{a.title}</p>
                      {a.summary && <p className="text-xs line-clamp-1" style={{ color: "var(--text-3)" }}>{a.summary}</p>}
                      {a.help_sections && (
                        <span className="inline-block mt-1 text-[10px] font-medium uppercase tracking-wide" style={{ color: a.help_sections.colour ?? "var(--text-3)" }}>
                          {a.help_sections.title}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Sections grid */}
      {sections.length > 0 && (
        <section>
          <h2 className="text-[12px] font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--text-3)" }}>Browse by topic</h2>
          <div className="grid gap-3.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => navigate(`/help/${s.slug}`)}
                className="group bg-white text-left p-4 transition-all duration-200 hover:-translate-y-0.5"
                style={{ borderRadius: 12, border: "1px solid var(--border)" }}
                onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "var(--shadow-2)")}
                onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "")}
              >
                <div
                  className="flex items-center justify-center mb-3"
                  style={{ width: 44, height: 44, borderRadius: 10, background: s.colour ?? "var(--bcn-primary)", color: "white" }}
                >
                  {renderIcon(s.icon, "h-5 w-5")}
                </div>
                <h3 className="text-[14px] font-semibold" style={{ color: "var(--text)" }}>{s.title}</h3>
                {s.description && <p className="text-[12px] mt-1 line-clamp-2" style={{ color: "var(--text-3)" }}>{s.description}</p>}
                <p className="text-[11px] mt-2" style={{ color: "var(--text-4)" }}>{sectionArticleCount(s.id)} articles</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Manual Download Banner */}
      <section
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        style={{ background: "var(--bcn-primary)", color: "white", padding: 24, borderRadius: 14 }}
      >
        <div>
          <h2 className="text-[18px] font-semibold" style={{ fontFamily: "var(--font-display, Sora, Inter, sans-serif)" }}>
            Download your Beacon guide
          </h2>
          <p className="text-[13px] opacity-80 mt-0.5">Comprehensive PDFs to get started quickly.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {manuals.filter((m) => m.show).map((m) => (
            <button
              key={m.label}
              onClick={() => window.open(m.href, "_blank")}
              className="text-[13px] font-medium transition-colors hover:bg-white/15"
              style={{ height: 36, padding: "0 14px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.6)", color: "white" }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </section>

      {/* Featured Articles */}
      {featuredArticles.length > 0 && (
        <section>
          <h2 className="text-[12px] font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--text-3)" }}>Featured articles</h2>
          <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
            {featuredArticles.map((a) => {
              const colour = a.help_sections?.colour ?? "var(--bcn-primary)";
              return (
                <button
                  key={a.id}
                  onClick={() => navigateToArticle(a)}
                  className="text-left bg-white shrink-0 transition-shadow"
                  style={{ minWidth: 200, maxWidth: 240, padding: 14, borderRadius: 12, border: "1px solid var(--border)" }}
                >
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: colour }} />
                    <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-3)" }}>
                      {a.help_sections?.title ?? "General"}
                    </span>
                  </div>
                  <h3 className="text-[13px] font-semibold line-clamp-2" style={{ color: "var(--text)" }}>{a.title}</h3>
                  {a.summary && <p className="text-[11px] mt-1 line-clamp-2" style={{ color: "var(--text-3)" }}>{a.summary}</p>}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {recentArticles.length > 0 && (
        <section>
          <h2 className="text-[12px] font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--text-3)" }}>Recently updated</h2>
          <div className="space-y-2">
            {recentArticles.map((a) => (
              <button
                key={a.id}
                onClick={() => navigateToArticle(a)}
                className="w-full text-left flex items-center gap-3 px-4 py-3 bg-white transition-colors hover:bg-[var(--surface-2)]"
                style={{ borderRadius: 10, border: "1px solid var(--border)" }}
              >
                <ExternalLink className="h-4 w-4 flex-shrink-0" style={{ color: "var(--text-3)" }} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium" style={{ color: "var(--text)" }}>{a.title}</p>
                  {a.summary && <p className="text-[11px] line-clamp-1" style={{ color: "var(--text-3)" }}>{a.summary}</p>}
                </div>
                <span className="text-[11px] flex-shrink-0" style={{ color: "var(--text-4)" }}>
                  {new Date(a.updated_at).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
