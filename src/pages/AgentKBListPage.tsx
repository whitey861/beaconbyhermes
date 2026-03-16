import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Eye, ThumbsDown, BookOpen } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { PaginationControls, paginate } from "@/components/PaginationControls";

export default function AgentKBListPage() {
  const { currentWorkspaceId, currentWorkspaceShortName } = useWorkspace();
  const navigate = useNavigate();
  const [articles, setArticles] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterVisibility, setFilterVisibility] = useState("all");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!currentWorkspaceId) return;
    Promise.all([
      supabase.from("kb_articles").select("id, title, status, visibility, views, helpful_count, not_helpful_count, updated_at, category:category_id(name), author:author_id(full_name)")
        .eq("workspace_id", currentWorkspaceId).order("updated_at", { ascending: false }),
      supabase.from("kb_categories").select("id, name").eq("workspace_id", currentWorkspaceId).eq("is_active", true),
    ]).then(([artRes, catRes]) => {
      if (artRes.data) setArticles(artRes.data);
      if (catRes.data) setCategories(catRes.data);
      setLoading(false);
    });
  }, [currentWorkspaceId]);

  const filtered = useMemo(() => {
    let result = articles;
    if (filterStatus !== "all") result = result.filter(a => a.status === filterStatus);
    if (filterVisibility !== "all") result = result.filter(a => a.visibility === filterVisibility);
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(a => a.title.toLowerCase().includes(s));
    }
    return result;
  }, [articles, filterStatus, filterVisibility, search]);

  const statusCounts = useMemo(() => {
    const counts = { draft: 0, published: 0, archived: 0 };
    articles.forEach(a => { if (counts[a.status as keyof typeof counts] !== undefined) counts[a.status as keyof typeof counts]++; });
    return counts;
  }, [articles]);

  const topViewed = [...articles].sort((a, b) => (b.views ?? 0) - (a.views ?? 0)).slice(0, 5);
  const needsImprovement = [...articles].filter(a => (a.not_helpful_count ?? 0) > 0).sort((a, b) => (b.not_helpful_count ?? 0) - (a.not_helpful_count ?? 0)).slice(0, 5);

  const STATUS_COLORS: Record<string, string> = {
    draft: "bg-muted text-muted-foreground",
    published: "bg-accent/10 text-accent",
    archived: "bg-warning/10 text-warning",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{currentWorkspaceShortName} Knowledge Base</h1>
        <Button size="sm" onClick={() => navigate("/agent/kb/new")}><Plus className="h-4 w-4 mr-1" /> New Article</Button>
      </div>

      {/* Dashboard Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-3 text-center"><p className="text-2xs text-muted-foreground">Draft</p><p className="text-lg font-bold">{statusCounts.draft}</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-2xs text-muted-foreground">Published</p><p className="text-lg font-bold">{statusCounts.published}</p></CardContent></Card>
        <Card><CardContent className="p-3 text-center"><p className="text-2xs text-muted-foreground">Archived</p><p className="text-lg font-bold">{statusCounts.archived}</p></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-medium flex items-center gap-2 mb-2"><Eye className="h-4 w-4 text-primary" /> Most Viewed</h3>
            {topViewed.map(a => (
              <div key={a.id} className="flex justify-between py-1.5 text-xs cursor-pointer hover:bg-muted/30 px-1 rounded" onClick={() => navigate(`/agent/kb/${a.id}`)}>
                <span className="truncate flex-1">{a.title}</span>
                <span className="text-muted-foreground ml-2">{a.views ?? 0} views</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-medium flex items-center gap-2 mb-2"><ThumbsDown className="h-4 w-4 text-destructive" /> Needs Improvement</h3>
            {needsImprovement.length === 0 ? <p className="text-xs text-muted-foreground py-2">No articles flagged</p> : needsImprovement.map(a => (
              <div key={a.id} className="flex justify-between py-1.5 text-xs cursor-pointer hover:bg-muted/30 px-1 rounded" onClick={() => navigate(`/agent/kb/${a.id}`)}>
                <span className="truncate flex-1">{a.title}</span>
                <span className="text-destructive ml-2">{a.not_helpful_count} unhelpful</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Search articles..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterVisibility} onValueChange={setFilterVisibility}>
          <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Visibility</SelectItem>
            <SelectItem value="agents">Agents Only</SelectItem>
            <SelectItem value="all_staff">All Staff</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-2xs">Title</TableHead>
                <TableHead className="text-2xs w-[100px]">Category</TableHead>
                <TableHead className="text-2xs w-[80px]">Status</TableHead>
                <TableHead className="text-2xs w-[80px]">Visibility</TableHead>
                <TableHead className="text-2xs w-[60px]">Views</TableHead>
                <TableHead className="text-2xs w-[100px]">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>{Array.from({ length: 6 }).map((_, j) => <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>)}</TableRow>
              )) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8"><BookOpen className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" /><p className="text-sm text-muted-foreground">No articles yet</p><p className="text-xs text-muted-foreground mt-1">Create your first article to build your knowledge base.</p></TableCell></TableRow>
              ) : paginate(filtered, page).map(a => (
                <TableRow key={a.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/agent/kb/${a.id}`)}>
                  <TableCell className="text-sm font-medium truncate max-w-[250px]">{a.title}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.category?.name ?? "—"}</TableCell>
                  <TableCell><Badge variant="secondary" className={`text-[10px] ${STATUS_COLORS[a.status]}`}>{a.status}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground capitalize">{a.visibility === "all_staff" ? "All Staff" : "Agents"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.views ?? 0}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(a.updated_at), { addSuffix: true })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <PaginationControls page={page} totalItems={filtered.length} onPageChange={setPage} />
    </div>
  );
}
