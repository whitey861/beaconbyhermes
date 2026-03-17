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
import { Plus, Search, Inbox, Calendar, GitBranch } from "lucide-react";
import { PaginationControls, paginate } from "@/components/PaginationControls";

const TYPE_COLORS: Record<string, string> = {
  standard: "bg-accent/10 text-accent",
  normal: "bg-primary/10 text-primary",
  emergency: "bg-destructive/10 text-destructive",
};

const RISK_COLORS: Record<string, string> = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-warning/10 text-warning",
  high: "bg-destructive/10 text-destructive",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  submitted: "bg-primary/10 text-primary",
  under_review: "bg-warning/10 text-warning",
  approved: "bg-accent/10 text-accent",
  rejected: "bg-destructive/10 text-destructive",
  scheduled: "bg-primary/10 text-primary",
  in_progress: "bg-warning/10 text-warning",
  completed: "bg-accent/10 text-accent",
  failed: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
};

export default function ChangeListPage() {
  const { currentWorkspaceId } = useWorkspace();
  const navigate = useNavigate();
  const [changes, setChanges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!currentWorkspaceId) return;
    loadChanges();
  }, [currentWorkspaceId]);

  const loadChanges = async () => {
    if (!currentWorkspaceId) return;
    setLoading(true);
    const { data } = await supabase
      .from("itil_changes")
      .select("*, assigned_to:assigned_to_id(full_name), requester:requester_id(full_name)")
      .eq("workspace_id", currentWorkspaceId)
      .order("created_at", { ascending: false });
    if (data) setChanges(data);
    setLoading(false);
  };

  const filtered = useMemo(() => {
    let result = changes;
    if (filterStatus !== "all") result = result.filter(c => c.status === filterStatus);
    if (filterType !== "all") result = result.filter(c => c.type === filterType);
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(c =>
        c.title?.toLowerCase().includes(s) || c.change_number?.toLowerCase().includes(s)
      );
    }
    return result;
  }, [changes, filterStatus, filterType, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">Changes</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate("/agent/changes/calendar")}>
            <Calendar className="h-4 w-4 mr-1" /> <span className="hidden sm:inline">Calendar</span>
          </Button>
          <Button size="sm" onClick={() => navigate("/agent/changes/new")}>
            <Plus className="h-4 w-4 mr-1" /> <span className="hidden sm:inline">New Change</span><span className="sm:hidden">New</span>
          </Button>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Search changes..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.keys(STATUS_COLORS).map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="standard">Standard</SelectItem>
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="emergency">Emergency</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Mobile card list */}
      <div className="md:hidden space-y-2">
        {loading ? Array.from({ length: 5 }).map((_, i) => (
          <Card key={i}><CardContent className="p-3"><div className="h-16 animate-pulse bg-muted rounded" /></CardContent></Card>
        )) : filtered.length === 0 ? (
          <Card><CardContent className="py-8 text-center">
            <GitBranch className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No changes found</p>
          </CardContent></Card>
        ) : paginate(filtered, page).map(c => (
          <Card key={c.id} className="active:bg-muted/50 transition-colors" onClick={() => navigate(`/agent/changes/${c.id}`)}>
            <CardContent className="p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-muted-foreground">{c.change_number}</span>
                <div className="flex gap-1">
                  <Badge variant="secondary" className={`text-[10px] px-1.5 capitalize ${TYPE_COLORS[c.type] ?? ""}`}>{c.type}</Badge>
                  <Badge variant="secondary" className={`text-[10px] px-1.5 capitalize ${STATUS_COLORS[c.status] ?? ""}`}>{c.status?.replace(/_/g, " ")}</Badge>
                </div>
              </div>
              <p className="text-sm font-medium line-clamp-1">{c.title}</p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="truncate">{c.assigned_to?.full_name ?? "Unassigned"}</span>
                {c.planned_start && <span className="ml-auto shrink-0">{new Date(c.planned_start).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}</span>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Desktop table */}
      <Card className="hidden md:block">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-2xs w-[110px]">Number</TableHead>
                <TableHead className="text-2xs">Title</TableHead>
                <TableHead className="text-2xs w-[90px]">Type</TableHead>
                <TableHead className="text-2xs w-[100px]">Status</TableHead>
                <TableHead className="text-2xs w-[80px]">Risk</TableHead>
                <TableHead className="text-2xs w-[120px]">Assigned To</TableHead>
                <TableHead className="text-2xs w-[100px]">Planned Start</TableHead>
                <TableHead className="text-2xs w-[100px]">Planned End</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>{Array.from({ length: 8 }).map((_, j) => <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>)}</TableRow>
                ))
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8">
                    <GitBranch className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No changes found</p>
                    <p className="text-xs text-muted-foreground mt-1">Create a change request to get started.</p>
                  </TableCell>
                </TableRow>
              ) : paginate(filtered, page).map(c => (
                <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/agent/changes/${c.id}`)}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{c.change_number}</TableCell>
                  <TableCell className="text-sm font-medium truncate max-w-[250px]">{c.title}</TableCell>
                  <TableCell><Badge variant="secondary" className={`text-[10px] px-1.5 capitalize ${TYPE_COLORS[c.type] ?? ""}`}>{c.type}</Badge></TableCell>
                  <TableCell><Badge variant="secondary" className={`text-[10px] px-1.5 capitalize ${STATUS_COLORS[c.status] ?? ""}`}>{c.status?.replace(/_/g, " ")}</Badge></TableCell>
                  <TableCell><Badge variant="secondary" className={`text-[10px] px-1.5 capitalize ${RISK_COLORS[c.risk_level] ?? ""}`}>{c.risk_level}</Badge></TableCell>
                  <TableCell className="text-xs truncate">{c.assigned_to?.full_name ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{c.planned_start ? new Date(c.planned_start).toLocaleDateString("en-AU", { day: "numeric", month: "short" }) : "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{c.planned_end ? new Date(c.planned_end).toLocaleDateString("en-AU", { day: "numeric", month: "short" }) : "—"}</TableCell>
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
