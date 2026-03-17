import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Wrench, CheckCircle2, ChevronDown, ChevronUp, Lightbulb } from "lucide-react";
import { useDeflection } from "@/hooks/useDeflection";
import DiagnosticTreeEngine from "./DiagnosticTreeEngine";
import SelfServiceFlow from "./SelfServiceFlow";

interface KBMatch { id: string; title: string; summary: string | null; content: string; }
interface TreeMatch { id: string; name: string; description: string | null; icon: string | null; }
interface ActionMatch { id: string; name: string; slug: string; description: string | null; icon: string | null; verification_required: string; integration_type: string; workspace_id: string; total_uses: number; }

interface DeflectionWidgetProps {
  workspaceId: string;
  workspaceSlug: string;
  title: string;
  description: string;
  onDeflected?: () => void;
  onEscalate?: (title: string, description: string) => void;
}

export default function DeflectionWidget({ workspaceId, workspaceSlug, title, description, onDeflected, onEscalate }: DeflectionWidgetProps) {
  const [kbMatches, setKbMatches] = useState<KBMatch[]>([]);
  const [treeMatches, setTreeMatches] = useState<TreeMatch[]>([]);
  const [actionMatches, setActionMatches] = useState<ActionMatch[]>([]);
  const [expandedArticle, setExpandedArticle] = useState<string | null>(null);
  const [activeTree, setActiveTree] = useState<TreeMatch | null>(null);
  const [activeAction, setActiveAction] = useState<ActionMatch | null>(null);
  const [solved, setSolved] = useState(false);
  const { logEvent } = useDeflection(workspaceId);

  const searchText = `${title} ${description}`.trim();

  useEffect(() => {
    if (searchText.length < 20) {
      setKbMatches([]);
      setTreeMatches([]);
      setActionMatches([]);
      return;
    }

    const timer = setTimeout(async () => {
      const q = `%${searchText.split(" ").slice(0, 5).join("%")}%`;

      const [kbRes, treesRes, actionsRes] = await Promise.all([
        supabase.from("kb_articles")
          .select("id, title, summary, content")
          .eq("status", "published")
          .eq("workspace_id", workspaceId)
          .or(`title.ilike.${q},content.ilike.${q}`)
          .limit(3),
        supabase.from("diagnostic_trees")
          .select("id, name, description, icon, trigger_keywords")
          .eq("workspace_id", workspaceId)
          .eq("is_active", true),
        supabase.from("self_service_actions")
          .select("id, name, slug, description, icon, verification_required, integration_type, workspace_id, total_uses")
          .eq("workspace_id", workspaceId)
          .eq("is_active", true),
      ]);

      setKbMatches((kbRes.data ?? []) as KBMatch[]);

      // Match trees by keywords
      const words = searchText.toLowerCase().split(/\s+/);
      const matchedTrees = (treesRes.data ?? []).filter((t: any) =>
        (t.trigger_keywords ?? []).some((kw: string) => words.some(w => kw.toLowerCase().includes(w) || w.includes(kw.toLowerCase())))
      );
      setTreeMatches(matchedTrees.slice(0, 2) as TreeMatch[]);

      // Match actions by keywords
      const keywordMap: Record<string, string[]> = {
        password_reset: ["password", "forgot", "reset"],
        account_unlock: ["locked", "unlock", "locked out"],
        clear_cache: ["cache", "browser", "loading"],
        printer_driver: ["printer", "print", "driver"],
        vpn_check: ["vpn", "connection", "remote"],
      };
      const matchedActions = (actionsRes.data ?? []).filter((a: any) => {
        const kws = keywordMap[a.slug] ?? [];
        return kws.some(kw => words.some(w => w.includes(kw)));
      });
      setActionMatches(matchedActions as ActionMatch[]);

      // Log event
      if ((kbRes.data?.length ?? 0) > 0 || matchedTrees.length > 0 || matchedActions.length > 0) {
        logEvent({
          entry_point: "submit_form_title",
          articles_shown: (kbRes.data ?? []).map((a: any) => a.id),
          self_service_shown: matchedActions.length > 0,
        });
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [searchText, workspaceId]);

  const handleArticleSolved = useCallback(async (articleId: string) => {
    setSolved(true);
    await logEvent({ entry_point: "submit_form_title", outcome: "deflected_article", article_id_clicked: articleId });
    // Increment deflection count
    const article = kbMatches.find(a => a.id === articleId);
    if (article) {
      supabase.from("kb_articles").update({ deflection_count: ((article as any).deflection_count ?? 0) + 1 } as any).eq("id", articleId).then(() => {});
    }
    onDeflected?.();
  }, [logEvent, kbMatches, onDeflected]);

  const hasContent = kbMatches.length > 0 || treeMatches.length > 0 || actionMatches.length > 0;
  if (!hasContent) return null;

  if (solved) {
    return (
      <Card className="border-l-4 border-l-green-500 bg-green-50/50">
        <CardContent className="p-4 flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <div>
            <p className="text-sm font-medium text-green-900">Glad that helped! No ticket needed.</p>
            <p className="text-xs text-green-700">You can close this page or submit a different request.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (activeTree) {
    return (
      <DiagnosticTreeEngine
        treeId={activeTree.id}
        treeName={activeTree.name}
        workspaceId={workspaceId}
        workspaceSlug={workspaceSlug}
        onClose={() => setActiveTree(null)}
        onEscalate={onEscalate}
        inline
      />
    );
  }

  if (activeAction) {
    return (
      <SelfServiceFlow action={activeAction} onClose={() => setActiveAction(null)} />
    );
  }

  return (
    <Card className="border-l-4 border-l-[#1B4F8A]">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-[#1B4F8A]" />
          <p className="text-sm font-medium">Before you submit — we found some things that might help:</p>
        </div>

        {/* Self-service actions */}
        {actionMatches.map(action => (
          <button
            key={action.id}
            onClick={() => setActiveAction(action)}
            className="w-full flex items-center gap-3 p-3 rounded-lg border border-[#1B4F8A]/20 bg-[#1B4F8A]/5 hover:bg-[#1B4F8A]/10 transition-colors text-left"
          >
            <Wrench className="h-5 w-5 text-[#1B4F8A] shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">{action.name}</p>
              <p className="text-xs text-muted-foreground">{action.description}</p>
            </div>
            <Badge variant="secondary" className="text-2xs">Self-service</Badge>
          </button>
        ))}

        {/* Diagnostic trees */}
        {treeMatches.map(tree => (
          <button
            key={tree.id}
            onClick={() => setActiveTree(tree)}
            className="w-full flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors text-left"
          >
            <Wrench className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">Try the {tree.name} troubleshooter</p>
              <p className="text-xs text-muted-foreground">{tree.description}</p>
            </div>
          </button>
        ))}

        {/* KB articles */}
        {kbMatches.map(article => (
          <div key={article.id} className="border rounded-lg overflow-hidden">
            <button
              onClick={() => setExpandedArticle(expandedArticle === article.id ? null : article.id)}
              className="w-full flex items-center gap-3 p-3 hover:bg-muted/30 transition-colors text-left"
            >
              <BookOpen className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{article.title}</p>
                {article.summary && <p className="text-xs text-muted-foreground truncate">{article.summary}</p>}
              </div>
              {expandedArticle === article.id ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
            </button>
            {expandedArticle === article.id && (
              <div className="px-3 pb-3 border-t">
                <div className="text-sm text-muted-foreground prose prose-sm max-w-none mt-2 max-h-60 overflow-y-auto"
                  dangerouslySetInnerHTML={{ __html: article.content.replace(/\n/g, "<br/>") }} />
                <Button size="sm" className="mt-3 bg-green-600 hover:bg-green-700" onClick={() => handleArticleSolved(article.id)}>
                  <CheckCircle2 className="h-3 w-3 mr-1" /> This solved my problem
                </Button>
              </div>
            )}
          </div>
        ))}

        <p className="text-2xs text-muted-foreground">If none of these help, submit your request below and we'll get back to you.</p>
      </CardContent>
    </Card>
  );
}
