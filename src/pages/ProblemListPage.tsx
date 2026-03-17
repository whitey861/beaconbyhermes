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
import { Plus, Search, Inbox, AlertTriangle, Bug } from "lucide-react";
import { PaginationControls, paginate } from "@/components/PaginationControls";

const STATUS_COLORS: Record<string, string> = {
  open: "bg-warning/10 text-warning",
  investigating: "bg-primary/10 text-primary",
  root_cause_identified: "bg-accent/10 text-accent",
  resolved: "bg-muted text-muted-foreground",
  closed: "bg-muted text-muted-foreground",
};

export default function ProblemListPage() {
  const { currentWorkspaceId } = useWorkspace();
  const navigate = useNavigate();
  const [problems, setProblems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!currentWorkspaceId) return;
    setLoading(true);
    supabase
      .from("itil_problems")
      .select("*, assigned_to:assigned_to_id(full_name)")
      .eq("workspace_id", currentWorkspaceId)
      .order("created_at", { ascending: false })
      .then(({ data }) => { if (data) setProblems(data); setLoading(false); });
  }, [currentWorkspaceId]);

  // Count linked incidents per problem
  const [incidentCounts, setIncidentCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (problems.length === 0) return;
    supabase.from("itil_problem_requests").select("problem_id").in("problem_id", problems.map(p => p.id))
      .then(({ data }) => {
        const counts: Record<string, number> = {};
        data?.forEach(r => { counts[r.problem_id] = (counts[r.problem_id] || 0) + 1; });
        setIncidentCounts(counts);
      });
  }, [problems]);

  const filtered = useMemo(() => {
    let result = problems;
    if (filterStatus !== "all") result = result.filter(p => p.status === filterStatus);
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(p => p.title?.toLowerCase().includes(s) || p.problem_number?.toLowerCase().includes(s));
    }
    return result;
  }, [problems, filterStatus, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Problems</h1>
        <Button size="sm" onClick={() => navigate("/agent/problems/new")}>
          <Plus className="h-4 w-4 mr-1" /> <span className="hidden sm:inline">New Problem</span><span className="sm:hidden">New</span>
        </Button>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Search problems..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.keys(STATUS_COLORS).map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Mobile card list */}
      <div className="md:hidden space-y-2">
        {loading ? Array.from({ length: 5 }).map((_, i) => (
          <Card key={i}><CardContent className="p-3"><div className="h-16 animate-pulse bg-muted rounded" /></CardContent></Card>
        )) : filtered.length === 0 ? (
          <Card><CardContent className="py-8 text-center">
            <Bug className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No problems found</p>
          </CardContent></Card>
        ) : paginate(filtered, page).map(p => (
          <Card key={p.id} className="active:bg-muted/50 transition-colors" onClick={() => navigate(`/agent/problems/${p.id}`)}>
            <CardContent className="p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-muted-foreground">{p.problem_number}</span>
                <div className="flex gap-1 items-center">
                  <Badge variant="secondary" className={`text-[10px] px-1.5 capitalize ${STATUS_COLORS[p.status] ?? ""}`}>{p.status?.replace(/_/g, " ")}</Badge>
                  {p.is_known_error && <AlertTriangle className="h-3.5 w-3.5 text-warning" />}
                </div>
              </div>
              <p className="text-sm font-medium line-clamp-1">{p.title}</p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="capitalize">{p.priority}</span>
                <span className="truncate">{p.assigned_to?.full_name ?? "Unassigned"}</span>
                <span className="ml-auto">{incidentCounts[p.id] ?? 0} incidents</span>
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
                <TableHead className="text-2xs w-[100px]">Status</TableHead>
                <TableHead className="text-2xs w-[80px]">Priority</TableHead>
                <TableHead className="text-2xs w-[120px]">Assigned To</TableHead>
                <TableHead className="text-2xs w-[80px]">Incidents</TableHead>
                <TableHead className="text-2xs w-[70px]">Known</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>)}</TableRow>)
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8"><Bug className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" /><p className="text-sm text-muted-foreground">No problems found</p><p className="text-xs text-muted-foreground mt-1">That's a good thing!</p></TableCell></TableRow>
              ) : paginate(filtered, page).map(p => (
                <TableRow key={p.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/agent/problems/${p.id}`)}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{p.problem_number}</TableCell>
                  <TableCell className="text-sm font-medium truncate max-w-[250px]">{p.title}</TableCell>
                  <TableCell><Badge variant="secondary" className={`text-[10px] px-1.5 capitalize ${STATUS_COLORS[p.status] ?? ""}`}>{p.status?.replace(/_/g, " ")}</Badge></TableCell>
                  <TableCell className="text-xs capitalize">{p.priority}</TableCell>
                  <TableCell className="text-xs truncate">{p.assigned_to?.full_name ?? "—"}</TableCell>
                  <TableCell className="text-xs text-center">{incidentCounts[p.id] ?? 0}</TableCell>
                  <TableCell>{p.is_known_error && <AlertTriangle className="h-3.5 w-3.5 text-warning" />}</TableCell>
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
