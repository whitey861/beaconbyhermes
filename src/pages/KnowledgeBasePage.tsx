import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, BookOpen, Plus, FileText } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow } from "date-fns";

export default function KnowledgeBasePage() {
  const navigate = useNavigate();
  const { isAgent } = useAuth() as any;
  const [articles, setArticles] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [wsFilter, setWsFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from("kb_articles")
        .select("id, title, summary, views, slug, updated_at, tags, workspace_id, helpful_count, not_helpful_count, category:category_id(id, name), workspaces:workspace_id(short_name, colour, slug)")
        .eq("status", "published").in("visibility", ["all_staff", "public"]).order("views", { ascending: false }),
      supabase.from("kb_categories").select("id, name, workspace_id, workspaces:workspace_id(short_name, colour, slug)").eq("is_active", true),
      supabase.from("workspaces").select("id, slug, short_name, colour").eq("is_active", true).order("sort_order"),
    ]).then(([artRes, catRes, wsRes]) => {
      if (artRes.data) setArticles(artRes.data);
      if (catRes.data) setCategories(catRes.data);
      if (wsRes.data) setWorkspaces(wsRes.data);
      setLoading(false);
    });
  }, []);

  const filteredArticles = useMemo(() => {
    let r = articles;
    if (wsFilter !== "all") r = r.filter(a => a.workspaces?.slug === wsFilter);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(a => a.title.toLowerCase().includes(s) || a.summary?.toLowerCase().includes(s) || a.tags?.some((t: string) => t.toLowerCase().includes(s)));
    }
    return r;
  }, [articles, wsFilter, search]);

  const filteredCategories = useMemo(() => {
    if (wsFilter === "all") return categories;
    const ws = workspaces.find(w => w.slug === wsFilter);
    return categories.filter(c => c.workspace_id === ws?.id);
  }, [categories, wsFilter, workspaces]);

  const popular = filteredArticles.slice(0, 8);

  const helpfulPct = (a: any) => {
    const up = a.helpful_count ?? 0; const dn = a.not_helpful_count ?? 0;
    if (up + dn === 0) return null;
    return Math.round((up / (up + dn)) * 100);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display" style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)" }}>Knowledge Base</h1>
          <p style={{ fontSize: 13, color: "var(--text-3)", marginTop: 4 }}>Guides, how-tos and answers</p>
        </div>
        {isAgent && (
          <Button
            onClick={() => navigate("/agent/knowledge/new")}
            style={{ backgroundColor: "var(--ws)", color: "var(--ws-text)", height: 36, borderRadius: 8 }}
            className="hover:opacity-90"
          >
            <Plus className="h-4 w-4 mr-1.5" /> New Article
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5" style={{ color: "var(--ws)" }} />
        <Input
          placeholder="Search articles and guides…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            height: 48,
            paddingLeft: 44,
            background: "var(--surface)",
            border: "1px solid hsl(var(--border))",
            borderRadius: 12,
            fontSize: 15,
          }}
          onFocus={e => {
            e.currentTarget.style.borderColor = "var(--ws)";
            e.currentTarget.style.boxShadow = "0 0 0 3px var(--ws-tint)";
          }}
          onBlur={e => {
            e.currentTarget.style.borderColor = "hsl(var(--border))";
            e.currentTarget.style.boxShadow = "none";
          }}
        />
      </div>

      {/* Workspace tabs */}
      <div style={{ borderBottom: "1px solid hsl(var(--border))" }} className="flex gap-1 overflow-x-auto">
        {[{ slug: "all", short_name: "All" }, ...workspaces].map(w => {
          const active = wsFilter === w.slug;
          return (
            <button
              key={w.slug}
              onClick={() => setWsFilter(w.slug)}
              style={{
                padding: "10px 14px",
                fontSize: 13,
                fontWeight: active ? 600 : 500,
                color: active ? "var(--ws)" : "var(--text-3)",
                borderBottom: active ? "2px solid var(--ws)" : "2px solid transparent",
                marginBottom: -1,
                whiteSpace: "nowrap",
                background: "transparent",
              }}
            >
              {w.short_name}
            </button>
          );
        })}
      </div>

      {/* Categories grid */}
      {filteredCategories.length > 0 && (
        <div>
          <div className="grid gap-3.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
            {filteredCategories.map(cat => {
              const catArticles = articles.filter(a => a.category?.id === cat.id);
              const recent = [...catArticles].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())[0];
              return (
                <button
                  key={cat.id}
                  onClick={() => navigate(`/knowledge/${cat.id}`)}
                  className="text-left transition-all"
                  style={{
                    background: "var(--surface)",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 12,
                    padding: 16,
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow = "var(--shadow-2)";
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.transform = "none";
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <div style={{
                      width: 40, height: 40, borderRadius: 10,
                      background: "var(--ws-50)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      color: "var(--ws)",
                    }}>
                      <BookOpen size={20} />
                    </div>
                  </div>
                  <p style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>{cat.name}</p>
                  <p style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>
                    {catArticles.length} article{catArticles.length !== 1 ? "s" : ""}
                  </p>
                  {recent && (
                    <p className="truncate" style={{ fontSize: 12, color: "var(--text-2)", marginTop: 8 }}>
                      {recent.title}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Popular articles */}
      {popular.length > 0 && (
        <div>
          <h2 className="ws-section-heading" style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
            Popular articles
          </h2>
          <div style={{ background: "var(--surface)", border: "1px solid hsl(var(--border))", borderRadius: 12, overflow: "hidden" }}>
            {popular.map((a, i) => {
              const pct = helpfulPct(a);
              const pctColor = pct === null ? "var(--text-3)" : pct > 70 ? "var(--ok)" : pct >= 40 ? "var(--warn)" : "var(--danger)";
              return (
                <button
                  key={a.id}
                  onClick={() => navigate(`/knowledge/article/${a.id}`)}
                  className="w-full text-left flex items-center gap-3 hover:bg-[var(--ws-tint)] transition-colors"
                  style={{
                    padding: "12px 16px",
                    borderTop: i === 0 ? "none" : "1px solid hsl(var(--border))",
                  }}
                >
                  <FileText size={14} style={{ color: "var(--text-4)", flexShrink: 0 }} />
                  <span className="flex-1 truncate" style={{ fontSize: 13, fontWeight: 500, color: "var(--text)" }}>{a.title}</span>
                  {a.workspaces && (
                    <span style={{
                      fontSize: 11, fontWeight: 600,
                      padding: "2px 8px", borderRadius: 999,
                      background: `${a.workspaces.colour}1A`, color: a.workspaces.colour,
                    }}>
                      {a.workspaces.short_name}
                    </span>
                  )}
                  <span style={{ fontSize: 11, color: "var(--text-3)", minWidth: 60, textAlign: "right" }}>
                    {a.views ?? 0} views
                  </span>
                  {pct !== null && (
                    <span style={{ fontSize: 11, color: pctColor, fontWeight: 600, minWidth: 56, textAlign: "right" }}>
                      {pct}% helpful
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {loading && <p className="text-sm text-center py-8" style={{ color: "var(--text-3)" }}>Loading…</p>}
      {!loading && filteredArticles.length === 0 && filteredCategories.length === 0 && (
        <p className="text-sm text-center py-8" style={{ color: "var(--text-3)" }}>No articles found</p>
      )}
    </div>
  );
}
