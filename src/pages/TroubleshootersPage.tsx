import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Wifi, Lock, Printer, Gauge, AppWindow } from "lucide-react";
import DiagnosticTreeEngine from "@/components/deflection/DiagnosticTreeEngine";

const ICON_MAP: Record<string, typeof Wifi> = {
  wifi: Wifi, lock: Lock, printer: Printer, gauge: Gauge, "app-window": AppWindow,
};

interface Tree {
  id: string; name: string; slug: string; description: string | null;
  icon: string | null; trigger_keywords: string[] | null; workspace_id: string;
}

export default function TroubleshootersPage() {
  const [trees, setTrees] = useState<Tree[]>([]);
  const [search, setSearch] = useState("");
  const [activeTree, setActiveTree] = useState<Tree | null>(null);
  const [wsId, setWsId] = useState<string>("");

  useEffect(() => {
    supabase.from("workspaces").select("id").eq("slug", "it").single().then(({ data }) => {
      if (!data) return;
      setWsId(data.id);
      supabase.from("diagnostic_trees")
        .select("id, name, slug, description, icon, trigger_keywords, workspace_id")
        .eq("workspace_id", data.id)
        .eq("is_active", true)
        .order("created_at")
        .then(({ data: treeData }) => { if (treeData) setTrees(treeData as Tree[]); });
    });
  }, []);

  const filtered = search
    ? trees.filter(t =>
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        (t.trigger_keywords ?? []).some(kw => kw.toLowerCase().includes(search.toLowerCase()))
      )
    : trees;

  if (activeTree) {
    return (
      <div className="max-w-2xl mx-auto">
        <DiagnosticTreeEngine
          treeId={activeTree.id}
          treeName={activeTree.name}
          workspaceId={activeTree.workspace_id}
          workspaceSlug="it"
          onClose={() => setActiveTree(null)}
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-lg font-semibold">IT Troubleshooters — fix it yourself in minutes</h1>
        <p className="text-sm text-muted-foreground">Step-by-step guides for the most common IT issues</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search troubleshooters..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-10 bg-card" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(tree => {
          const Icon = ICON_MAP[tree.icon ?? ""] ?? Wifi;
          return (
            <Card key={tree.id} className="cursor-pointer hover:shadow-md transition-all group" onClick={() => setActiveTree(tree)}>
              <CardContent className="p-5 space-y-3">
                <div className="h-10 w-10 rounded-lg bg-[#1B4F8A]/10 flex items-center justify-center">
                  <Icon className="h-5 w-5 text-[#1B4F8A]" />
                </div>
                <h3 className="text-sm font-semibold group-hover:text-[#1B4F8A] transition-colors">{tree.name}</h3>
                {tree.description && <p className="text-xs text-muted-foreground line-clamp-2">{tree.description}</p>}
                <Badge variant="outline" className="text-2xs">Start troubleshooter →</Badge>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground">No troubleshooters found{search ? ` for "${search}"` : ""}.</p>
        </div>
      )}
    </div>
  );
}
