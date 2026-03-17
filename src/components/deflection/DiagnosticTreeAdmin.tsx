import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Edit, Eye, Trash2, TreePine } from "lucide-react";
import { toast } from "sonner";
import DiagnosticTreeEngine from "./DiagnosticTreeEngine";

interface Tree {
  id: string; name: string; slug: string; description: string | null;
  icon: string | null; trigger_keywords: string[] | null;
  is_active: boolean; total_starts: number; total_deflections: number;
  workspace_id: string;
}

interface DiagnosticTreeAdminProps {
  workspaceId: string;
}

export default function DiagnosticTreeAdmin({ workspaceId }: DiagnosticTreeAdminProps) {
  const [trees, setTrees] = useState<Tree[]>([]);
  const [editTree, setEditTree] = useState<Partial<Tree> | null>(null);
  const [previewTree, setPreviewTree] = useState<Tree | null>(null);

  const fetchTrees = () => {
    supabase.from("diagnostic_trees")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at")
      .then(({ data }) => { if (data) setTrees(data as Tree[]); });
  };

  useEffect(fetchTrees, [workspaceId]);

  const saveTree = async () => {
    if (!editTree?.name || !editTree?.slug) { toast.error("Name and slug are required"); return; }
    
    const payload = {
      workspace_id: workspaceId,
      name: editTree.name,
      slug: editTree.slug,
      description: editTree.description ?? null,
      icon: editTree.icon ?? null,
      trigger_keywords: editTree.trigger_keywords ?? [],
      is_active: editTree.is_active ?? true,
    };

    if (editTree.id) {
      await supabase.from("diagnostic_trees").update(payload as any).eq("id", editTree.id);
    } else {
      await supabase.from("diagnostic_trees").insert(payload as any);
    }
    toast.success("Tree saved");
    setEditTree(null);
    fetchTrees();
  };

  const toggleActive = async (tree: Tree) => {
    await supabase.from("diagnostic_trees").update({ is_active: !tree.is_active } as any).eq("id", tree.id);
    fetchTrees();
  };

  if (previewTree) {
    return (
      <div className="max-w-2xl mx-auto">
        <DiagnosticTreeEngine
          treeId={previewTree.id}
          treeName={previewTree.name}
          workspaceId={workspaceId}
          onClose={() => setPreviewTree(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Diagnostic Trees</h3>
        <Button size="sm" className="h-7 text-xs" onClick={() => setEditTree({ is_active: true })}>
          <Plus className="h-3 w-3 mr-1" /> New Tree
        </Button>
      </div>

      <div className="space-y-2">
        {trees.map(tree => (
          <Card key={tree.id}>
            <CardContent className="p-3 flex items-center gap-3">
              <TreePine className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">{tree.name}</p>
                  <Badge variant={tree.is_active ? "default" : "secondary"} className="text-2xs">
                    {tree.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <p className="text-2xs text-muted-foreground">
                  {tree.total_starts ?? 0} starts · {tree.total_deflections ?? 0} deflections
                  {tree.total_starts > 0 && ` · ${((tree.total_deflections ?? 0) / tree.total_starts * 100).toFixed(0)}%`}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPreviewTree(tree)}>
                  <Eye className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditTree(tree)}>
                  <Edit className="h-3 w-3" />
                </Button>
                <Switch checked={tree.is_active} onCheckedChange={() => toggleActive(tree)} className="scale-75" />
              </div>
            </CardContent>
          </Card>
        ))}
        {trees.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No diagnostic trees configured.</p>}
      </div>

      <Dialog open={!!editTree} onOpenChange={v => !v && setEditTree(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editTree?.id ? "Edit" : "New"} Diagnostic Tree</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Name</Label>
              <Input value={editTree?.name ?? ""} onChange={e => setEditTree(prev => prev ? { ...prev, name: e.target.value } : null)} className="h-9 text-sm" />
            </div>
            <div>
              <Label className="text-xs">Slug</Label>
              <Input value={editTree?.slug ?? ""} onChange={e => setEditTree(prev => prev ? { ...prev, slug: e.target.value } : null)} className="h-9 text-sm" />
            </div>
            <div>
              <Label className="text-xs">Description</Label>
              <Textarea value={editTree?.description ?? ""} onChange={e => setEditTree(prev => prev ? { ...prev, description: e.target.value } : null)} className="text-sm" />
            </div>
            <div>
              <Label className="text-xs">Icon (lucide name)</Label>
              <Input value={editTree?.icon ?? ""} onChange={e => setEditTree(prev => prev ? { ...prev, icon: e.target.value } : null)} className="h-9 text-sm" />
            </div>
            <div>
              <Label className="text-xs">Keywords (comma separated)</Label>
              <Input
                value={(editTree?.trigger_keywords ?? []).join(", ")}
                onChange={e => setEditTree(prev => prev ? { ...prev, trigger_keywords: e.target.value.split(",").map(s => s.trim()).filter(Boolean) } : null)}
                className="h-9 text-sm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTree(null)}>Cancel</Button>
            <Button onClick={saveTree}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
