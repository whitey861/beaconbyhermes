import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ChevronRight, ThumbsUp, ThumbsDown, Printer } from "lucide-react";
import { toast } from "sonner";

function readingTime(html: string) {
  const txt = (html || "").replace(/<[^>]+>/g, " ");
  const words = txt.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

function decorateBlockquotes(html: string) {
  if (!html) return html;
  return html
    .replace(/<blockquote>\s*<p>\s*<strong>Warning:<\/strong>/gi, '<blockquote class="kb-warn"><p><strong>Warning:</strong>')
    .replace(/<blockquote>\s*<p>\s*<strong>Caution:<\/strong>/gi, '<blockquote class="kb-caution"><p><strong>Caution:</strong>');
}

function initials(name?: string) {
  if (!name) return "??";
  return name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase();
}

export default function KBArticlePage() {
  const { articleId } = useParams<{ articleId: string }>();
  const navigate = useNavigate();
  const [article, setArticle] = useState<any>(null);
  const [related, setRelated] = useState<any[]>([]);
  const [voted, setVoted] = useState(false);
  const [toc, setToc] = useState<{ id: string; text: string; level: number }[]>([]);
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    if (!articleId) return;
    supabase.from("kb_articles")
      .select("*, author:author_id(full_name), category:category_id(id, name), workspaces:workspace_id(short_name, colour, slug)")
      .eq("id", articleId).single()
      .then(({ data }) => {
        if (!data) return;
        setArticle(data);
        supabase.from("kb_articles").update({ views: (data.views ?? 0) + 1 } as any).eq("id", data.id).then();
        if (data.tags && data.tags.length > 0) {
          supabase.from("kb_articles")
            .select("id, title, workspace_id, workspaces:workspace_id(short_name, colour)")
            .eq("status", "published").in("visibility", ["all_staff", "public"])
            .neq("id", data.id).overlaps("tags", data.tags).limit(5)
            .then(({ data: rel }) => { if (rel) setRelated(rel); });
        }
      });
  }, [articleId]);

  // Build TOC after render
  useEffect(() => {
    if (!article) return;
    const t = setTimeout(() => {
      const root = document.getElementById("kb-article-body");
      if (!root) return;
      const items: { id: string; text: string; level: number }[] = [];
      root.querySelectorAll("h2, h3").forEach((el, i) => {
        const text = el.textContent || "";
        const id = `kb-h-${i}`;
        el.id = id;
        items.push({ id, text, level: el.tagName === "H2" ? 2 : 3 });
      });
      setToc(items);
    }, 30);
    return () => clearTimeout(t);
  }, [article]);

  useEffect(() => {
    if (toc.length === 0) return;
    const obs = new IntersectionObserver(
      entries => {
        const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.target.getBoundingClientRect().top - b.target.getBoundingClientRect().top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px" }
    );
    toc.forEach(t => { const el = document.getElementById(t.id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, [toc]);

  const decoratedContent = useMemo(() => decorateBlockquotes(article?.content || ""), [article?.content]);
  const minutes = useMemo(() => readingTime(article?.content || ""), [article?.content]);

  const handleVote = async (helpful: boolean) => {
    if (!article || voted) return;
    const field = helpful ? "helpful_count" : "not_helpful_count";
    await supabase.from("kb_articles").update({ [field]: (article[field] ?? 0) + 1 } as any).eq("id", article.id);
    setVoted(true);
    toast.success("Thanks for your feedback!");
  };

  if (!article) return <p className="text-sm text-center py-12" style={{ color: "var(--text-3)" }}>Loading…</p>;

  const ws = article.workspaces;

  return (
    <div className="max-w-6xl mx-auto px-6 py-6">
      <div className="flex items-center gap-2 mb-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
        <Button variant="outline" size="sm" className="ml-auto text-xs" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5 mr-1" /> Print
        </Button>
      </div>

      <div className="grid gap-8" style={{ gridTemplateColumns: "minmax(0, 68%) minmax(0, 32%)" }}>
        {/* Left main */}
        <div>
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 mb-3" style={{ fontSize: 12, color: "var(--text-3)" }}>
            {ws && <span>{ws.short_name}</span>}
            {article.category && <><ChevronRight size={12} /><span>{article.category.name}</span></>}
            <ChevronRight size={12} />
            <span className="truncate">{article.title}</span>
          </div>

          {/* Title */}
          <h1 className="font-display" style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)", marginBottom: 8 }}>
            {article.title}
          </h1>

          {/* Meta */}
          <div className="flex items-center gap-2 flex-wrap" style={{ fontSize: 12, color: "var(--text-3)" }}>
            <div className="flex items-center justify-center" style={{
              width: 24, height: 24, borderRadius: 999,
              background: "var(--ws-50)", color: "var(--ws)",
              fontSize: 10, fontWeight: 600,
            }}>
              {initials(article.author?.full_name)}
            </div>
            <span style={{ fontSize: 12, fontWeight: 500, color: "var(--text-2)" }}>{article.author?.full_name || "Unknown"}</span>
            <span>·</span>
            <span>Updated {new Date(article.updated_at).toLocaleDateString("en-AU")}</span>
            <span>·</span>
            <span>{minutes} min read</span>
            {ws && (
              <span style={{
                marginLeft: 8,
                fontSize: 11, fontWeight: 600,
                padding: "2px 10px", borderRadius: 999,
                background: `${ws.colour}1A`, color: ws.colour,
              }}>
                {ws.short_name}
              </span>
            )}
          </div>

          <div style={{ height: 1, background: "hsl(var(--border))", margin: "20px 0" }} />

          {/* Body */}
          <article id="kb-article-body" className="kb-article-body" dangerouslySetInnerHTML={{ __html: decoratedContent }} />

          {/* Was this helpful */}
          <div className="flex items-center gap-3 mt-8 pt-6" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: "var(--text-2)" }}>Was this helpful?</span>
            {voted ? (
              <span style={{ fontSize: 12, color: "var(--text-3)" }}>Thanks for your feedback!</span>
            ) : (
              <>
                <button
                  onClick={() => handleVote(true)}
                  className="flex items-center gap-1.5 hover:bg-[var(--ws-tint)] transition-colors"
                  style={{
                    border: "1px solid var(--ok)", color: "var(--ok)",
                    borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600,
                    background: "transparent",
                  }}
                >
                  <ThumbsUp size={14} /> Yes
                </button>
                <button
                  onClick={() => handleVote(false)}
                  className="flex items-center gap-1.5 transition-colors"
                  style={{
                    border: "1px solid hsl(var(--border))", color: "var(--text-3)",
                    borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600,
                    background: "transparent",
                  }}
                >
                  <ThumbsDown size={14} /> No
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right sidebar */}
        <aside className="hidden lg:block">
          <div style={{ position: "sticky", top: 80 }}>
            {toc.length > 0 && (
              <div className="mb-6">
                <h3 className="ws-section-heading" style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
                  In this article
                </h3>
                <div className="flex flex-col gap-1">
                  {toc.map(t => {
                    const active = activeId === t.id;
                    return (
                      <a
                        key={t.id}
                        href={`#${t.id}`}
                        onClick={e => { e.preventDefault(); document.getElementById(t.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                        style={{
                          fontSize: 12,
                          padding: "6px 10px",
                          borderRadius: 999,
                          paddingLeft: t.level === 3 ? 22 : 10,
                          color: active ? "var(--ws)" : "var(--text-3)",
                          background: active ? "var(--ws-tint)" : "transparent",
                          borderLeft: active ? "2px solid var(--ws)" : "2px solid transparent",
                          fontWeight: active ? 600 : 400,
                          textDecoration: "none",
                        }}
                      >
                        {t.text}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {related.length > 0 && (
              <div>
                <h3 className="ws-section-heading" style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
                  Related articles
                </h3>
                <div className="flex flex-col gap-1">
                  {related.map(r => (
                    <button
                      key={r.id}
                      onClick={() => navigate(`/knowledge/article/${r.id}`)}
                      className="text-left flex items-center gap-1.5 hover:bg-[var(--ws-tint)] transition-colors"
                      style={{ fontSize: 13, color: "var(--ws)", padding: "6px 8px", borderRadius: 8, background: "transparent" }}
                    >
                      <span className="flex-1 truncate">{r.title}</span>
                      <ChevronRight size={14} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
