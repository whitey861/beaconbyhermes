import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, AlertTriangle, ArrowLeft, RotateCcw, ChevronRight, X } from "lucide-react";
import { useDeflection } from "@/hooks/useDeflection";

interface DiagnosticNode {
  id: string;
  node_key: string;
  node_type: string;
  title: string;
  body: string | null;
  options: any[];
  kb_article_id: string | null;
  prefill_title: string | null;
  prefill_description: string | null;
  sort_order: number;
}

interface DiagnosticTreeEngineProps {
  treeId: string;
  treeName: string;
  workspaceId: string;
  workspaceSlug?: string;
  onClose?: () => void;
  onEscalate?: (title: string, description: string) => void;
  inline?: boolean;
}

export default function DiagnosticTreeEngine({
  treeId, treeName, workspaceId, workspaceSlug, onClose, onEscalate, inline
}: DiagnosticTreeEngineProps) {
  const navigate = useNavigate();
  const [nodes, setNodes] = useState<DiagnosticNode[]>([]);
  const [currentKey, setCurrentKey] = useState("root");
  const [history, setHistory] = useState<string[]>([]);
  const { logEvent } = useDeflection(workspaceId);

  useEffect(() => {
    supabase.from("diagnostic_nodes")
      .select("*")
      .eq("tree_id", treeId)
      .order("sort_order")
      .then(({ data }) => { if (data) setNodes(data as any); });

    // Log start
    logEvent({ entry_point: "diagnostic_tree", diagnostic_tree_id: treeId });
    // Increment starts
    supabase.from("diagnostic_trees").update({ total_starts: 1 } as any).eq("id", treeId).then(() => {});
  }, [treeId]);

  const currentNode = nodes.find(n => n.node_key === currentKey);
  const options = (currentNode?.options as any[]) ?? [];

  const goTo = useCallback((key: string) => {
    setHistory(prev => [...prev, currentKey]);
    setCurrentKey(key);
  }, [currentKey]);

  const goBack = useCallback(() => {
    const prev = [...history];
    const last = prev.pop();
    if (last) {
      setHistory(prev);
      setCurrentKey(last);
    }
  }, [history]);

  const startOver = useCallback(() => {
    setHistory([]);
    setCurrentKey("root");
  }, []);

  const handleDeflection = useCallback(async () => {
    await logEvent({ entry_point: "diagnostic_tree", outcome: "deflected_diagnostic", diagnostic_tree_id: treeId });
  }, [logEvent, treeId]);

  const handleEscalation = useCallback(async () => {
    if (currentNode?.prefill_title && onEscalate) {
      onEscalate(currentNode.prefill_title, currentNode.prefill_description ?? "");
    } else if (currentNode?.prefill_title && workspaceSlug) {
      navigate(`/portal/${workspaceSlug}?prefill_title=${encodeURIComponent(currentNode.prefill_title)}&prefill_description=${encodeURIComponent(currentNode.prefill_description ?? "")}`);
    }
    await logEvent({ entry_point: "diagnostic_tree", outcome: "submitted_anyway", diagnostic_tree_id: treeId });
  }, [currentNode, navigate, workspaceSlug, onEscalate, logEvent, treeId]);

  if (!currentNode) {
    return <div className="p-4 text-sm text-muted-foreground">Loading troubleshooter...</div>;
  }

  const breadcrumbs = ["Start", ...history.map(key => {
    const node = nodes.find(n => n.node_key === key);
    return node?.title?.slice(0, 30) ?? key;
  })];

  return (
    <div className={inline ? "space-y-3" : "space-y-4"}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          {history.length > 0 && (
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={goBack}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <h3 className="text-sm font-semibold truncate">{treeName}</h3>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={startOver}>
            <RotateCcw className="h-3 w-3 mr-1" /> Start over
          </Button>
          {onClose && (
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Breadcrumbs */}
      {breadcrumbs.length > 1 && (
        <div className="flex items-center gap-1 text-2xs text-muted-foreground overflow-x-auto">
          {breadcrumbs.map((crumb, i) => (
            <span key={i} className="flex items-center gap-1 whitespace-nowrap">
              {i > 0 && <ChevronRight className="h-3 w-3" />}
              <span className={i === breadcrumbs.length - 1 ? "font-medium text-foreground" : ""}>{crumb}</span>
            </span>
          ))}
        </div>
      )}

      {/* Resolution node */}
      {currentNode.node_type === "resolution" && (
        <Card className="border-green-200 bg-green-50/50">
          <CardContent className="p-6 text-center space-y-3">
            <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto" />
            <h3 className="text-base font-semibold text-green-900">{currentNode.title}</h3>
            {currentNode.body && <p className="text-sm text-green-800">{currentNode.body}</p>}
            <div className="flex gap-2 justify-center pt-2">
              <Button variant="outline" size="sm" onClick={startOver}>Start a new troubleshoot</Button>
              {onClose && <Button size="sm" onClick={() => { handleDeflection(); onClose(); }}>Close</Button>}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Escalate node */}
      {currentNode.node_type === "escalate" && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="p-6 text-center space-y-3">
            <AlertTriangle className="h-12 w-12 text-amber-600 mx-auto" />
            <h3 className="text-base font-semibold">{currentNode.title}</h3>
            {currentNode.body && <p className="text-sm text-muted-foreground">{currentNode.body}</p>}
            <Button onClick={handleEscalation} className="mt-2">
              Submit ticket
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Question node */}
      {currentNode.node_type === "question" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{currentNode.title}</CardTitle>
            {currentNode.body && <p className="text-sm text-muted-foreground mt-1">{currentNode.body}</p>}
          </CardHeader>
          <CardContent className="space-y-2">
            {options.map((opt: any, i: number) => (
              <button
                key={i}
                onClick={() => goTo(opt.next_node_key)}
                className="w-full text-left px-4 py-3 rounded-lg border hover:bg-muted/50 hover:border-primary/30 transition-all flex items-center justify-between group"
              >
                <span className="text-sm">{opt.label}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Instruction node */}
      {currentNode.node_type === "instruction" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{currentNode.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {currentNode.body && (
              <div className="text-sm text-muted-foreground prose prose-sm max-w-none" 
                dangerouslySetInnerHTML={{ __html: currentNode.body.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>') }} />
            )}
            <div className="flex flex-col gap-2 pt-2">
              {options.map((opt: any, i: number) => {
                const isPositive = opt.label.toLowerCase().includes("yes") || opt.label.toLowerCase().includes("fixed") || opt.label.toLowerCase().includes("worked");
                return (
                  <Button
                    key={i}
                    variant={isPositive ? "default" : "outline"}
                    className={isPositive ? "bg-green-600 hover:bg-green-700" : "border-red-200 text-red-700 hover:bg-red-50"}
                    onClick={() => goTo(opt.next_node_key)}
                  >
                    {opt.label}
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
