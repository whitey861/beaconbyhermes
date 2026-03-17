import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ArrowLeft, ThumbsUp, ThumbsDown, Copy, Check, Clock, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

function renderMarkdown(md: string) {
  // Simple markdown rendering: headers, bold, tables, lists, code, blockquotes
  let html = md
    // Code blocks
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="bg-muted rounded-md p-3 text-sm overflow-x-auto my-3"><code>$2</code></pre>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code class="bg-muted px-1 py-0.5 rounded text-sm">$1</code>')
    // H3
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-6 mb-2" id="$1">$1</h3>')
    // H2
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold mt-8 mb-3 pb-1 border-b" id="$1">$1</h2>')
    // H1
    .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mb-4">$1</h1>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    // Blockquotes - note/warning/caution
    .replace(/^> \*\*Note:\*\*(.+)$/gm, '<div class="border-l-4 border-blue-400 bg-blue-50 dark:bg-blue-950/30 rounded-r p-3 my-3 text-sm"><strong>Note:</strong>$1</div>')
    .replace(/^> \*\*Warning:\*\*(.+)$/gm, '<div class="border-l-4 border-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded-r p-3 my-3 text-sm"><strong>Warning:</strong>$1</div>')
    .replace(/^> \*\*Caution:\*\*(.+)$/gm, '<div class="border-l-4 border-red-400 bg-red-50 dark:bg-red-950/30 rounded-r p-3 my-3 text-sm"><strong>Caution:</strong>$1</div>')
    .replace(/^> (.+)$/gm, '<blockquote class="border-l-4 border-muted-foreground/30 pl-3 my-3 text-sm text-muted-foreground italic">$1</blockquote>')
    // Unordered lists
    .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc text-sm leading-relaxed">$1</li>')
    // Ordered lists
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 list-decimal text-sm leading-relaxed">$1</li>')
    // Paragraphs
    .replace(/\n\n/g, '</p><p class="text-sm leading-relaxed my-2">')

  // Simple table rendering
  const tableRegex = /\|(.+)\|\n\|[-| ]+\|\n((?:\|.+\|\n?)+)/g;
  html = html.replace(tableRegex, (_, headerRow, bodyRows) => {
    const headers = headerRow.split("|").map((h: string) => h.trim()).filter(Boolean);
    const rows = bodyRows.trim().split("\n").map((r: string) =>
      r.split("|").map((c: string) => c.trim()).filter(Boolean)
    );
    return `<div class="overflow-x-auto my-4"><table class="w-full text-sm border-collapse">
      <thead><tr>${headers.map((h: string) => `<th class="border px-3 py-2 bg-muted text-left font-medium">${h}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((row: string[], i: number) => `<tr class="${i % 2 ? "bg-muted/30" : ""}">${row.map((c: string) => `<td class="border px-3 py-2">${c}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
  });

  return html;
}

export default function HelpArticlePage() {
  const { sectionSlug, articleSlug } = useParams<{ sectionSlug: string; articleSlug: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [article, setArticle] = useState<any>(null);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("help_articles")
        .select("*, help_sections(slug, title, colour)")
        .eq("slug", articleSlug)
        .eq("is_published", true)
        .single();
      setArticle(data);

      // Increment views
      if (data) {
        supabase.from("help_articles").update({ views: (data.views || 0) + 1 }).eq("id", data.id).then(() => {});
      }
    };
    fetch();
  }, [articleSlug]);

  const readingTime = useMemo(() => {
    if (!article?.content) return 0;
    return Math.max(1, Math.ceil(article.content.split(/\s+/).length / 200));
  }, [article]);

  const headings = useMemo(() => {
    if (!article?.content) return [];
    const matches = [...article.content.matchAll(/^##\s+(.+)$/gm)];
    return matches.map((m) => m[1]);
  }, [article]);

  const handleFeedback = async (type: "up" | "down") => {
    if (!article || feedback) return;
    setFeedback(type);
    const field = type === "up" ? "helpful_count" : "not_helpful_count";
    await supabase
      .from("help_articles")
      .update({ [field]: (article[field] || 0) + 1 })
      .eq("id", article.id);
    toast.success("Thanks for your feedback!");
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Link copied to clipboard");
  };

  if (!article) return <div className="p-6 text-muted-foreground">Loading...</div>;

  const renderedContent = renderMarkdown(article.content);

  return (
    <div className="max-w-5xl mx-auto">
      <Button variant="ghost" size="sm" onClick={() => navigate(`/help/${sectionSlug}`)} className="gap-1 mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to {article.help_sections?.title || "Section"}
      </Button>

      {/* Mobile TOC disclosure */}
      {headings.length > 0 && (
        <details className="md:hidden mb-4 border rounded-lg">
          <summary className="px-3 py-2.5 text-sm font-medium cursor-pointer min-h-[44px] flex items-center">
            Jump to section
          </summary>
          <nav className="px-3 pb-3 space-y-1 border-t pt-2">
            {headings.map((h, i) => (
              <a
                key={i}
                href={`#${h}`}
                className="block text-sm text-muted-foreground hover:text-foreground transition-colors py-1.5 min-h-[44px] flex items-center"
              >
                {h}
              </a>
            ))}
          </nav>
        </details>
      )}

      <div className="flex gap-8">
        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4 flex-wrap">
            <Clock className="h-3.5 w-3.5" />
            <span>{readingTime} min read</span>
            <span>·</span>
            <Eye className="h-3.5 w-3.5" />
            <span>{article.views || 0} views</span>
            {article.last_reviewed_at && (
              <>
                <span className="hidden md:inline">·</span>
                <span className="hidden md:inline">Reviewed {new Date(article.last_reviewed_at).toLocaleDateString()}</span>
              </>
            )}
          </div>

          {article.video_url && (
            <div className="aspect-video rounded-lg overflow-hidden mb-6 bg-muted">
              <iframe src={article.video_url} className="w-full h-full" allowFullScreen />
            </div>
          )}

          <div
            className="prose prose-sm max-w-none [&_table]:block [&_table]:overflow-x-auto [&_img]:w-full [&_img]:rounded-lg [&_img]:border"
            dangerouslySetInnerHTML={{ __html: renderedContent }}
          />

          {/* Feedback */}
          <Card className="mt-8">
            <CardContent className="p-4">
              <p className="text-sm font-medium mb-3">Was this article helpful?</p>
              <div className="flex gap-2">
                <Button
                  variant={feedback === "up" ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleFeedback("up")}
                  disabled={!!feedback}
                  className="gap-1 min-h-[44px] min-w-[80px] md:min-h-0 md:min-w-0"
                >
                  <ThumbsUp className="h-4 w-4" /> Yes
                </Button>
                <Button
                  variant={feedback === "down" ? "destructive" : "outline"}
                  size="sm"
                  onClick={() => handleFeedback("down")}
                  disabled={!!feedback}
                  className="gap-1 min-h-[44px] min-w-[80px] md:min-h-0 md:min-w-0"
                >
                  <ThumbsDown className="h-4 w-4" /> No
                </Button>
              </div>
              {feedback === "down" && (
                <div className="mt-3 space-y-2">
                  <Textarea
                    placeholder="What could we improve?"
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    rows={2}
                  />
                  <Button size="sm" variant="secondary" className="w-full md:w-auto" onClick={() => toast.success("Feedback submitted")}>
                    Submit feedback
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar - Desktop only */}
        <div className="hidden lg:block w-56 flex-shrink-0">
          <div className="sticky top-6 space-y-4">
            {headings.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">In this article</p>
                <nav className="space-y-1">
                  {headings.map((h, i) => (
                    <a
                      key={i}
                      href={`#${h}`}
                      className="block text-xs text-muted-foreground hover:text-foreground transition-colors py-0.5"
                    >
                      {h}
                    </a>
                  ))}
                </nav>
              </div>
            )}

            <Button variant="outline" size="sm" className="w-full gap-1" onClick={handleCopyLink}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Share link"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
