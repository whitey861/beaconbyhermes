import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Eye, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function KBCategoryPage() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const navigate = useNavigate();
  const [category, setCategory] = useState<any>(null);
  const [articles, setArticles] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);

  useEffect(() => {
    if (!categoryId) return;
    supabase.from("kb_categories").select("id, name, workspace_id, workspaces:workspace_id(short_name, colour)").eq("id", categoryId).single()
      .then(({ data }) => { if (data) setCategory(data); });
    supabase.from("kb_categories").select("id, name").eq("parent_id", categoryId).eq("is_active", true)
      .then(({ data }) => { if (data) setSubcategories(data); });
    supabase.from("kb_articles")
      .select("id, title, summary, views, updated_at, workspace_id, workspaces:workspace_id(short_name, colour)")
      .eq("category_id", categoryId).eq("status", "published").in("visibility", ["all_staff", "public"]).order("views", { ascending: false })
      .then(({ data }) => { if (data) setArticles(data); });
  }, [categoryId]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/knowledge")}><ArrowLeft className="h-4 w-4" /></Button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold">{category?.name ?? "Category"}</h1>
            {category?.workspaces && (
              <Badge variant="secondary" className="text-2xs" style={{ color: category.workspaces.colour, backgroundColor: `${category.workspaces.colour}12` }}>
                {category.workspaces.short_name}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{articles.length} article{articles.length !== 1 ? "s" : ""}</p>
        </div>
      </div>

      {subcategories.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {subcategories.map(sub => (
            <Button key={sub.id} variant="outline" size="sm" className="text-xs" onClick={() => navigate(`/knowledge/${sub.id}`)}>{sub.name}</Button>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {articles.map(article => (
          <Card key={article.id} className="cursor-pointer hover:shadow-sm transition-shadow" onClick={() => navigate(`/knowledge/article/${article.id}`)}>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{article.title}</p>
                {article.summary && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{article.summary}</p>}
              </div>
              <div className="flex items-center gap-3 text-2xs text-muted-foreground shrink-0">
                <span className="flex items-center gap-1"><Eye className="h-3 w-3" />{article.views ?? 0}</span>
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatDistanceToNow(new Date(article.updated_at), { addSuffix: true })}</span>
              </div>
            </CardContent>
          </Card>
        ))}
        {articles.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No articles in this category</p>}
      </div>
    </div>
  );
}
