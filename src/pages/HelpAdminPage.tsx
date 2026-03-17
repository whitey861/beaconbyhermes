import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookOpen, FileText, MessageSquare, BarChart3, Download, Plus, Pencil, Trash2, Eye, CheckCircle } from "lucide-react";
import { toast } from "sonner";

export default function HelpAdminPage() {
  const { profile } = useAuth();
  const isSuperAdmin = profile?.platform_role === "super_admin";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Help Centre Administration</h1>
        <p className="text-sm text-muted-foreground">Manage help content, tooltips, and documentation</p>
      </div>

      <Tabs defaultValue="sections">
        <TabsList>
          <TabsTrigger value="sections"><BookOpen className="h-3.5 w-3.5 mr-1.5" />Sections</TabsTrigger>
          <TabsTrigger value="articles"><FileText className="h-3.5 w-3.5 mr-1.5" />Articles</TabsTrigger>
          <TabsTrigger value="tooltips"><MessageSquare className="h-3.5 w-3.5 mr-1.5" />Tooltips</TabsTrigger>
          <TabsTrigger value="search"><BarChart3 className="h-3.5 w-3.5 mr-1.5" />Search Analytics</TabsTrigger>
          <TabsTrigger value="manuals"><Download className="h-3.5 w-3.5 mr-1.5" />Manuals</TabsTrigger>
        </TabsList>

        <TabsContent value="sections"><SectionsTab isSuperAdmin={isSuperAdmin} /></TabsContent>
        <TabsContent value="articles"><ArticlesTab isSuperAdmin={isSuperAdmin} profileId={profile?.id} /></TabsContent>
        <TabsContent value="tooltips"><TooltipsTab isSuperAdmin={isSuperAdmin} /></TabsContent>
        <TabsContent value="search"><SearchAnalyticsTab /></TabsContent>
        <TabsContent value="manuals"><ManualsTab /></TabsContent>
      </Tabs>
    </div>
  );
}

function SectionsTab({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [sections, setSections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSections = async () => {
    setLoading(true);
    const { data } = await supabase.from("help_sections").select("*").order("sort_order");
    setSections(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchSections(); }, []);

  const togglePublished = async (id: string, current: boolean) => {
    if (!isSuperAdmin) return;
    await supabase.from("help_sections").update({ is_published: !current }).eq("id", id);
    fetchSections();
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Help Sections</CardTitle></CardHeader>
      <CardContent>
        {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Audience</TableHead>
                <TableHead>Published</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sections.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="text-sm">{s.sort_order}</TableCell>
                  <TableCell className="text-sm font-medium">{s.title}</TableCell>
                  <TableCell className="text-xs text-muted-foreground font-mono">{s.slug}</TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap">
                      {(s.audience || []).map((a: string) => <Badge key={a} variant="secondary" className="text-2xs">{a}</Badge>)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Switch checked={s.is_published} onCheckedChange={() => togglePublished(s.id, s.is_published)} disabled={!isSuperAdmin} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function ArticlesTab({ isSuperAdmin, profileId }: { isSuperAdmin: boolean; profileId?: string }) {
  const [articles, setArticles] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [filter, setFilter] = useState({ section: "all", published: "all", search: "" });
  const [loading, setLoading] = useState(true);
  const [editArticle, setEditArticle] = useState<any>(null);
  const [showEditor, setShowEditor] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    const [artRes, secRes] = await Promise.all([
      supabase.from("help_articles").select("*, help_sections(title, slug)").order("sort_order"),
      supabase.from("help_sections").select("id, title").order("sort_order"),
    ]);
    setArticles(artRes.data || []);
    setSections(secRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  const filtered = articles.filter((a) => {
    if (filter.section !== "all" && a.section_id !== filter.section) return false;
    if (filter.published === "published" && !a.is_published) return false;
    if (filter.published === "draft" && a.is_published) return false;
    if (filter.search && !a.title.toLowerCase().includes(filter.search.toLowerCase())) return false;
    return true;
  });

  const markReviewed = async (id: string) => {
    if (!isSuperAdmin || !profileId) return;
    await supabase.from("help_articles").update({ last_reviewed_at: new Date().toISOString(), reviewed_by: profileId }).eq("id", id);
    toast.success("Marked as reviewed");
    fetchData();
  };

  const toggleFeatured = async (id: string, current: boolean) => {
    if (!isSuperAdmin) return;
    await supabase.from("help_articles").update({ is_featured: !current }).eq("id", id);
    fetchData();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Help Articles</CardTitle>
        </div>
        <div className="flex gap-2 mt-2">
          <Input placeholder="Search title..." value={filter.search} onChange={(e) => setFilter({ ...filter, search: e.target.value })} className="max-w-[200px] h-8 text-xs" />
          <Select value={filter.section} onValueChange={(v) => setFilter({ ...filter, section: v })}>
            <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sections</SelectItem>
              {sections.map((s) => <SelectItem key={s.id} value={s.id}>{s.title}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filter.published} onValueChange={(v) => setFilter({ ...filter, published: v })}>
            <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Views</TableHead>
                <TableHead>Featured</TableHead>
                <TableHead>Review</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((a) => {
                const needsReview = !a.last_reviewed_at || new Date(a.last_reviewed_at) < sixMonthsAgo;
                return (
                  <TableRow key={a.id}>
                    <TableCell>
                      <p className="text-sm font-medium">{a.title}</p>
                      <p className="text-2xs text-muted-foreground font-mono">{a.slug}</p>
                    </TableCell>
                    <TableCell className="text-xs">{a.help_sections?.title || "—"}</TableCell>
                    <TableCell className="text-xs">{a.views ?? 0}</TableCell>
                    <TableCell>
                      <Switch checked={a.is_featured} onCheckedChange={() => toggleFeatured(a.id, a.is_featured)} disabled={!isSuperAdmin} />
                    </TableCell>
                    <TableCell>
                      {needsReview ? (
                        <Badge variant="outline" className="text-2xs border-amber-400 text-amber-600">Review needed</Badge>
                      ) : (
                        <span className="text-2xs text-muted-foreground">Reviewed {new Date(a.last_reviewed_at).toLocaleDateString()}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {needsReview && isSuperAdmin && (
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => markReviewed(a.id)} title="Mark as reviewed">
                            <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function TooltipsTab({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [tooltips, setTooltips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);

  const fetchTooltips = async () => {
    setLoading(true);
    const { data } = await supabase.from("help_tooltips").select("*").order("page_key");
    setTooltips(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchTooltips(); }, []);

  const toggleActive = async (id: string, current: boolean) => {
    if (!isSuperAdmin) return;
    await supabase.from("help_tooltips").update({ is_active: !current }).eq("id", id);
    fetchTooltips();
  };

  const saveTooltip = async () => {
    if (!editing || !isSuperAdmin) return;
    await supabase.from("help_tooltips").update({ title: editing.title, body: editing.body }).eq("id", editing.id);
    toast.success("Tooltip saved");
    setEditing(null);
    fetchTooltips();
  };

  return (
    <>
      <Card>
        <CardHeader><CardTitle className="text-base">Contextual Help Tooltips</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Page Key</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tooltips.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="text-xs font-mono">{t.page_key}</TableCell>
                    <TableCell className="text-sm">{t.title}</TableCell>
                    <TableCell><Switch checked={t.is_active} onCheckedChange={() => toggleActive(t.id, t.is_active)} disabled={!isSuperAdmin} /></TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditing({ ...t })} disabled={!isSuperAdmin}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {editing && (
        <Dialog open onOpenChange={() => setEditing(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Edit Tooltip: {editing.page_key}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Title" />
              <Textarea value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} placeholder="Body (markdown)" rows={6} />
              <div className="p-3 bg-muted rounded-lg max-w-[280px]">
                <p className="text-xs font-semibold mb-1">Preview (280px):</p>
                <h4 className="text-xs font-semibold">{editing.title}</h4>
                <p className="text-2xs text-muted-foreground mt-1 whitespace-pre-wrap">{editing.body}</p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button onClick={saveTooltip}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function SearchAnalyticsTab() {
  const [logs, setLogs] = useState<any[]>([]);
  const [period, setPeriod] = useState("30");
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    const since = new Date();
    since.setDate(since.getDate() - parseInt(period));
    const { data } = await supabase
      .from("help_search_log")
      .select("*")
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: false })
      .limit(200);
    setLogs(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchLogs(); }, [period]);

  // Aggregate by query
  const queryStats = logs.reduce((acc: Record<string, { count: number; clicks: number; zeroResults: number }>, l) => {
    const q = l.query.toLowerCase().trim();
    if (!acc[q]) acc[q] = { count: 0, clicks: 0, zeroResults: 0 };
    acc[q].count++;
    if (l.clicked_article_id) acc[q].clicks++;
    if (l.results_count === 0) acc[q].zeroResults++;
    return acc;
  }, {} as Record<string, { count: number; clicks: number; zeroResults: number }>);

  const sorted = Object.entries(queryStats)
    .map(([query, stats]: [string, { count: number; clicks: number; zeroResults: number }]) => ({ query, ...stats }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 30);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Search Analytics</CardTitle>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground">No search data for this period.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Query</TableHead>
                <TableHead>Searches</TableHead>
                <TableHead>Clicks</TableHead>
                <TableHead>CTR</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((s) => (
                <TableRow key={s.query} className={s.zeroResults === s.count ? "bg-red-50 dark:bg-red-950/20" : ""}>
                  <TableCell className="text-sm font-medium">{s.query}</TableCell>
                  <TableCell className="text-sm">{s.count}</TableCell>
                  <TableCell className="text-sm">{s.clicks}</TableCell>
                  <TableCell className="text-sm">{s.count > 0 ? `${Math.round((s.clicks / s.count) * 100)}%` : "—"}</TableCell>
                  <TableCell>
                    {s.zeroResults === s.count ? (
                      <Badge variant="destructive" className="text-2xs">Zero results</Badge>
                    ) : s.clicks === 0 ? (
                      <Badge variant="outline" className="text-2xs border-amber-400 text-amber-600">No clicks</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-2xs">OK</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function ManualsTab() {
  const [downloads, setDownloads] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const manuals = [
    { slug: "staff", title: "Staff User Guide", route: "/help/manuals/staff", accent: "#00A651" },
    { slug: "agent", title: "Agent Guide", route: "/help/manuals/agent", accent: "#1B4F8A" },
    { slug: "workspace-admin", title: "Workspace Admin Guide", route: "/help/manuals/workspace-admin", accent: "#B45309" },
    { slug: "platform-admin", title: "Platform Admin Guide", route: "/help/manuals/platform-admin", accent: "#DC2626" },
  ];

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const counts: Record<string, number> = {};
      for (const m of manuals) {
        const { count } = await supabase.from("manual_downloads").select("*", { count: "exact", head: true }).eq("manual_slug", m.slug);
        counts[m.slug] = count || 0;
      }
      setDownloads(counts);
      setLoading(false);
    };
    fetch();
  }, []);

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Downloadable Manuals</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Manual</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Downloads</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {manuals.map((m) => (
              <TableRow key={m.slug}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: m.accent }} />
                    <span className="text-sm font-medium">{m.title}</span>
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">v1.0 — March 2026</TableCell>
                <TableCell className="text-sm">{loading ? "..." : downloads[m.slug] || 0}</TableCell>
                <TableCell>
                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => window.open(m.route, "_blank")}>
                    <Eye className="h-3 w-3 mr-1" /> Preview
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
