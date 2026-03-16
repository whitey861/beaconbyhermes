import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ThumbsUp, ThumbsDown, Printer, Eye, Calendar, User } from "lucide-react";
import { toast } from "sonner";

export default function KBArticlePage() {
  const { articleId } = useParams<{ articleId: string }>();
  const navigate = useNavigate();
  const [article, setArticle] = useState<any>(null);
  const [related, setRelated] = useState<any[]>([]);
  const [voted, setVoted] = useState(false);

  useEffect(() => {
    if (!articleId) return;
    supabase.from("kb_articles")
      .select("*, author:author_id(full_name), category:category_id(id, name), workspaces:workspace_id(short_name, colour, slug)")
      .eq("id", articleId).single()
      .then(({ data }) => {
        if (data) {
          setArticle(data);
          // Increment views
          supabase.from("kb_articles").update({ views: (data.views ?? 0) + 1 } as any).eq("id", data.id).then();
          // Load related
          if (data.tags && data.tags.length > 0) {
            supabase.from("kb_articles")
              .select("id, title, workspace_id, workspaces:workspace_id(short_name, colour)")
              .eq("status", "published").eq("visibility", "all_staff")
              .neq("id", data.id).overlaps("tags", data.tags).limit(4)
              .then(({ data: rel }) => { if (rel) setRelated(rel); });
          }
        }
      });
  }, [articleId]);

  const handleVote = async (helpful: boolean) => {
    if (!article || voted) return;
    const field = helpful ? "helpful_count" : "not_helpful_count";
    await supabase.from("kb_articles").update({ [field]: (article[field] ?? 0) + 1 } as any).eq("id", article.id);
    setVoted(true);
    toast.success("Thank you for your feedback!");
  };

  if (!article) return <p className="text-sm text-muted-foreground text-center py-8">Loading...</p>;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
        <div className="flex items-center gap-2 flex-wrap">
          {article.workspaces && (
            <Badge variant="secondary" className="text-2xs" style={{ color: article.workspaces.colour, backgroundColor: `${article.workspaces.colour}12` }}>
              {article.workspaces.short_name}
            </Badge>
          )}
          {article.category && (
            <button onClick={() => navigate(`/knowledge/${article.category.id}`)} className="text-xs text-primary hover:underline">
              {article.category.name}
            </button>
          )}
        </div>
        <Button variant="outline" size="sm" className="ml-auto text-xs" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5 mr-1" /> Print
        </Button>
      </div>

      <div>
        <h1 className="text-xl font-semibold mb-2">{article.title}</h1>
        {article.summary && <p className="text-sm text-muted-foreground">{article.summary}</p>}
        <div className="flex items-center gap-4 mt-3 text-2xs text-muted-foreground">
          {article.author && <span className="flex items-center gap-1"><User className="h-3 w-3" />{article.author.full_name}</span>}
          <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(article.updated_at).toLocaleDateString("en-AU")}</span>
          <span className="flex items-center gap-1"><Eye className="h-3 w-3" />{article.views ?? 0} views</span>
        </div>
        {article.tags && article.tags.length > 0 && (
          <div className="flex gap-1 mt-2">
            {article.tags.map((t: string) => <Badge key={t} variant="outline" className="text-2xs">{t}</Badge>)}
          </div>
        )}
      </div>

      <Card>
        <CardContent className="p-6 prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: article.content }} />
      </Card>

      {/* Helpful */}
      <Card>
        <CardContent className="p-4 flex items-center justify-between">
          <span className="text-sm font-medium">Was this article helpful?</span>
          {voted ? (
            <span className="text-sm text-muted-foreground">Thanks for your feedback!</span>
          ) : (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="text-xs" onClick={() => handleVote(true)}>
                <ThumbsUp className="h-3.5 w-3.5 mr-1" /> Yes ({article.helpful_count ?? 0})
              </Button>
              <Button variant="outline" size="sm" className="text-xs" onClick={() => handleVote(false)}>
                <ThumbsDown className="h-3.5 w-3.5 mr-1" /> No ({article.not_helpful_count ?? 0})
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Related */}
      {related.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Related Articles</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {related.map(r => (
              <Card key={r.id} className="cursor-pointer hover:shadow-sm transition-shadow" onClick={() => navigate(`/knowledge/article/${r.id}`)}>
                <CardContent className="p-3 flex items-center gap-2">
                  <p className="text-sm font-medium truncate flex-1">{r.title}</p>
                  {r.workspaces && (
                    <Badge variant="secondary" className="text-2xs shrink-0" style={{ color: r.workspaces.colour, backgroundColor: `${r.workspaces.colour}12` }}>
                      {r.workspaces.short_name}
                    </Badge>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
