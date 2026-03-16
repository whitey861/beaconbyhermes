import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  CommandDialog, CommandInput, CommandList, CommandEmpty,
  CommandGroup, CommandItem, CommandSeparator,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { FileText, User, HardDrive, BookOpen } from "lucide-react";

interface SearchResult {
  id: string;
  type: "request" | "user" | "asset" | "article";
  title: string;
  subtitle?: string;
  url: string;
  workspace?: { name: string; colour: string };
}

export function GlobalSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();
  const { isAgent } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) { setQuery(""); setResults([]); }
  }, [open]);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    setLoading(true);
    const timer = setTimeout(async () => {
      const q = `%${query}%`;
      const fetchResults: (() => Promise<SearchResult[]>)[] = [];
      const q = `%${query}%`;

      // Requests
      fetchResults.push(async () => {
        const { data } = await supabase.from("requests")
          .select("id, request_number, title, workspace_id, workspaces:workspace_id(short_name, colour)")
          .or(`request_number.ilike.${q},title.ilike.${q}`)
          .limit(8);
        return (data ?? []).map((r: any) => ({
          id: r.id, type: "request" as const,
          title: `${r.request_number} — ${r.title}`,
          url: isAgent ? `/agent/requests/${r.id}` : `/portal/requests/${r.id}`,
          workspace: r.workspaces ? { name: r.workspaces.short_name, colour: r.workspaces.colour } : undefined,
        }));
      });

      // Users
      fetchResults.push(async () => {
        const { data } = await supabase.from("profiles")
          .select("id, full_name, email")
          .or(`full_name.ilike.${q},email.ilike.${q}`)
          .limit(5);
        return (data ?? []).map(u => ({
          id: u.id, type: "user" as const,
          title: u.full_name, subtitle: u.email, url: "#",
        }));
      });

      // Assets (agents only)
      if (isAgent) {
        fetchResults.push(async () => {
          const { data } = await supabase.from("assets")
            .select("id, name, asset_tag, serial_number")
            .or(`name.ilike.${q},asset_tag.ilike.${q},serial_number.ilike.${q}`)
            .limit(5);
          return (data ?? []).map(a => ({
            id: a.id, type: "asset" as const,
            title: a.name, subtitle: a.asset_tag ?? a.serial_number ?? undefined,
            url: `/agent/assets/${a.id}`,
          }));
        });
      }

      // KB articles
      fetchResults.push(async () => {
        const { data } = await supabase.from("kb_articles")
          .select("id, title, workspace_id, workspaces:workspace_id(short_name, colour)")
          .eq("status", "published")
          .ilike("title", q)
          .limit(5);
        return (data ?? []).map((a: any) => ({
          id: a.id, type: "article" as const,
          title: a.title,
          url: `/knowledge/article/${a.id}`,
          workspace: a.workspaces ? { name: a.workspaces.short_name, colour: a.workspaces.colour } : undefined,
        }));
      });

      const all = (await Promise.all(fetchResults.map(fn => fn()))).flat();
      setResults(all);
      setLoading(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, isAgent]);

  const select = useCallback((url: string) => {
    onOpenChange(false);
    if (url !== "#") navigate(url);
  }, [navigate, onOpenChange]);

  const icons = { request: FileText, user: User, asset: HardDrive, article: BookOpen };
  const groupLabels = { request: "Requests", user: "Users", asset: "Assets", article: "Knowledge Base" };
  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    (acc[r.type] ??= []).push(r); return acc;
  }, {});

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search requests, users, assets, articles…" value={query} onValueChange={setQuery} />
      <CommandList>
        <CommandEmpty>{loading ? "Searching…" : "No results found."}</CommandEmpty>
        {Object.entries(grouped).map(([type, items], gi) => {
          const Icon = icons[type as keyof typeof icons];
          return (
            <div key={type}>
              {gi > 0 && <CommandSeparator />}
              <CommandGroup heading={groupLabels[type as keyof typeof groupLabels]}>
                {items.map(item => (
                  <CommandItem key={`${item.type}-${item.id}`} onSelect={() => select(item.url)} className="gap-2">
                    <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="truncate flex-1">{item.title}</span>
                    {item.subtitle && <span className="text-xs text-muted-foreground truncate">{item.subtitle}</span>}
                    {item.workspace && (
                      <Badge variant="secondary" className="text-[10px] shrink-0" style={{ color: item.workspace.colour, backgroundColor: `${item.workspace.colour}15` }}>
                        {item.workspace.name}
                      </Badge>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </div>
          );
        })}
      </CommandList>
    </CommandDialog>
  );
}
