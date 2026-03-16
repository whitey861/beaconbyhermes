import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Inbox, CheckCircle2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { PaginationControls, paginate, PAGE_SIZE } from "@/components/PaginationControls";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";

interface RequestRow {
  id: string;
  request_number: string;
  title: string;
  workspace_id: string;
  priority: string;
  updated_at: string | null;
  created_at: string | null;
  workflow_statuses: { name: string; colour: string | null } | null;
}

interface Workspace {
  id: string; slug: string; short_name: string; colour: string;
}

const PRIORITY_COLOURS: Record<string, string> = {
  critical: "#EF4444", high: "#F59E0B", medium: "#3B82F6", low: "#6B7280",
};

export default function MyRequestsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [filterWs, setFilterWs] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("workspaces")
      .select("id, slug, short_name, colour")
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => { if (data) setWorkspaces(data); });
  }, []);

  useEffect(() => {
    if (!user) return;
    setIsLoading(true);

    supabase
      .from("requests")
      .select("id, request_number, title, workspace_id, priority, updated_at, created_at, workflow_statuses(name, colour)")
      .eq("requester_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => {
        if (data) setRequests(data as any);
        setIsLoading(false);
      });
  }, [user]);

  const wsMap = useMemo(() => {
    const m: Record<string, Workspace> = {};
    workspaces.forEach(w => { m[w.id] = w; });
    return m;
  }, [workspaces]);

  const filtered = useMemo(() => {
    return requests.filter(r => {
      if (filterWs !== "all" && wsMap[r.workspace_id]?.slug !== filterWs) return false;
      const status = (r.workflow_statuses as any);
      if (filterStatus === "open" && status && (status.name === "Closed" || status.name === "Cancelled" || status.name === "Rejected" || status.name === "Withdrawn")) return false;
      if (filterStatus === "closed" && status && status.name !== "Closed") return false;
      if (searchQuery && !r.title.toLowerCase().includes(searchQuery.toLowerCase()) && !r.request_number.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [requests, filterWs, filterStatus, searchQuery, wsMap]);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-lg font-semibold">My Requests</h1>
        <p className="text-sm text-muted-foreground">Track all your service requests across departments</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search requests..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
        <Select value={filterWs} onValueChange={setFilterWs}>
          <SelectTrigger className="w-36 h-9 text-sm">
            <SelectValue placeholder="Workspace" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Departments</SelectItem>
            {workspaces.map(ws => (
              <SelectItem key={ws.slug} value={ws.slug}>{ws.short_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-28 h-9 text-sm">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Request List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 space-y-3">
          <CheckCircle2 className="h-10 w-10 mx-auto text-accent/50" />
          <p className="text-sm text-muted-foreground">
            {requests.length === 0 ? "You haven't submitted any requests yet." : "No requests match your filters."}
          </p>
          {requests.length === 0 && (
            <Button variant="outline" size="sm" onClick={() => navigate("/portal")}>
              Browse services
            </Button>
          )}
        </div>
      ) : (
        <>
          <Card>
            <CardContent className="p-0">
              {/* Header */}
              <div className="grid grid-cols-[120px_1fr_80px_100px_80px_100px] gap-2 px-4 py-2 border-b bg-muted/30 text-2xs font-medium text-muted-foreground uppercase tracking-wider">
                <span>Number</span>
                <span>Title</span>
                <span>Dept</span>
                <span>Status</span>
                <span>Priority</span>
                <span>Updated</span>
              </div>
              <div className="divide-y">
                {paginate(filtered, page).map(req => {
                  const ws = wsMap[req.workspace_id];
                  const status = req.workflow_statuses as any;
                  return (
                    <button
                      key={req.id}
                      className="w-full grid grid-cols-[120px_1fr_80px_100px_80px_100px] gap-2 px-4 py-2.5 hover:bg-muted/30 transition-colors text-left items-center"
                      onClick={() => navigate(`/portal/requests/${req.id}`)}
                    >
                      <Badge
                        variant="secondary"
                        className="text-2xs font-mono w-fit"
                        style={{ color: ws?.colour, backgroundColor: `${ws?.colour}12` }}
                      >
                        {req.request_number}
                      </Badge>
                      <span className="text-sm truncate">{req.title}</span>
                      <span className="text-xs text-muted-foreground">{ws?.short_name}</span>
                      {status && (
                        <Badge
                          variant="outline"
                          className="text-2xs w-fit"
                          style={{ color: status.colour, borderColor: `${status.colour}40` }}
                        >
                          {status.name}
                        </Badge>
                      )}
                      <Badge
                        variant="secondary"
                        className="text-2xs capitalize w-fit"
                        style={{ color: PRIORITY_COLOURS[req.priority] }}
                      >
                        {req.priority}
                      </Badge>
                      <span className="text-2xs text-muted-foreground">
                        {req.updated_at && formatDistanceToNow(new Date(req.updated_at), { addSuffix: true })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
          <PaginationControls page={page} totalItems={filtered.length} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
