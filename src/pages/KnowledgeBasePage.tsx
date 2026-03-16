import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, BookOpen, Eye, Clock, FolderOpen } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function KnowledgeBasePage() {
  const navigate = useNavigate();
  const [articles, setArticles] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [wsFilter, setWsFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from("kb_articles")
        .select("id, title, summary, views, slug, updated_at, tags, workspace_id, category:category_id(id, name), workspaces:workspace_id(short_name, colour, slug)")
        .eq("status", "published").eq("visibility", "all_staff").order("views", { ascending: false }),
      supabase.from("kb_categories").select("id, name, workspace_id, workspaces:workspace_id(short_name, colour)").eq("is_active", true),
      supabase.from("workspaces").select("id, slug, short_name, colour").eq("is_active", true).order("sort_order"),
    ]).then(([artRes, catRes, wsRes]) => {
      if (artRes.data) setArticles(artRes.data);
      if (catRes.data) setCategories(catRes.data);
      if (wsRes.data) setWorkspaces(wsRes.data);
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => {
    let result = articles;
    if (wsFilter !== "all") result = result.filter(a => a.workspaces?.slug === wsFilter);
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(a => a.title.toLowerCase().includes(s) || a.summary?.toLowerCase().includes(s) || a.tags?.some((t: string) => t.toLowerCase().includes(s)));
    }
    return result;
  }, [articles, wsFilter, search]);

  const popular = filtered.slice(0, 6);
  const recent = [...filtered].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 6);

  const filteredCategories = useMemo(() => {
    if (wsFilter === "all") return categories;
    const ws = workspaces.find(w => w.slug === wsFilter);
    return categories.filter(c => c.workspace_id === ws?.id);
  }, [categories, wsFilter, workspaces]);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-lg font-semibold">Knowledge Base</h1>
        <p className="text-sm text-muted-foreground">Find answers, guides, and helpful resources</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search articles..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-10" />
      </div>

      <Tabs value={wsFilter} onValueChange={setWsFilter}>
        <TabsList className="h-8">
          <TabsTrigger value="all" className="text-xs h-7">All</TabsTrigger>
          {workspaces.map(ws => (
            <TabsTrigger key={ws.slug} value={ws.slug} className="text-xs h-7">{ws.short_name}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Categories */}
      {filteredCategories.length > 0 && !search && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Categories</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredCategories.map(cat => {
              const count = articles.filter(a => a.category?.id === cat.id).length;
              return (
                <Card key={cat.id} className="cursor-pointer hover:shadow-sm transition-shadow" onClick={() => navigate(`/knowledge/${cat.id}`)}>
                  <CardContent className="p-4 flex items-center gap-3">
                    <FolderOpen className="h-5 w-5 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{cat.name}</p>
                      <p className="text-2xs text-muted-foreground">{count} article{count !== 1 ? "s" : ""}</p>
                    </div>
                    {cat.workspaces && (
                      <Badge variant="secondary" className="text-2xs ml-auto shrink-0" style={{ color: cat.workspaces.colour, backgroundColor: `${cat.workspaces.colour}12` }}>
                        {cat.workspaces.short_name}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Popular Articles */}
      {popular.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            {search ? "Search Results" : "Popular Articles"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {popular.map(article => (
              <Card key={article.id} className="cursor-pointer hover:shadow-sm transition-shadow" onClick={() => navigate(`/knowledge/article/${article.id}`)}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm font-medium line-clamp-2">{article.title}</p>
                    {article.workspaces && (
                      <Badge variant="secondary" className="text-2xs shrink-0" style={{ color: article.workspaces.colour, backgroundColor: `${article.workspaces.colour}12` }}>
                        {article.workspaces.short_name}
                      </Badge>
                    )}
                  </div>
                  {article.summary && <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{article.summary}</p>}
                  <div className="flex items-center gap-3 text-2xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Eye className="h-3 w-3" />{article.views ?? 0}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatDistanceToNow(new Date(article.updated_at), { addSuffix: true })}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Recently Updated */}
      {!search && recent.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Recently Updated</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recent.map(article => (
              <Card key={article.id} className="cursor-pointer hover:shadow-sm transition-shadow" onClick={() => navigate(`/knowledge/article/${article.id}`)}>
                <CardContent className="p-4">
                  <p className="text-sm font-medium line-clamp-2 mb-1">{article.title}</p>
                  {article.category && <p className="text-2xs text-muted-foreground">{article.category.name}</p>}
                  <p className="text-2xs text-muted-foreground mt-1">{formatDistanceToNow(new Date(article.updated_at), { addSuffix: true })}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {loading && <p className="text-sm text-muted-foreground text-center py-8">Loading...</p>}
      {!loading && filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No articles found</p>}
    </div>
  );
}
