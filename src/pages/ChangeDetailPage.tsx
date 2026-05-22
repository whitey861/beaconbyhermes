import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, XCircle, Calendar, ChevronDown, ChevronRight, Link2, Plus, Search, X } from "lucide-react";
import { StatusPill, toneFromStatusName } from "@/components/atoms/StatusPill";
import { AgentNotesSection } from "@/components/AgentNotesSection";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Calendar as CalendarWidget } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const STATUS_FLOW: Record<string, string[]> = {
  draft: ["submitted", "cancelled"],
  submitted: ["under_review", "cancelled"],
  under_review: ["approved", "rejected", "cancelled"],
  approved: ["scheduled", "cancelled"],
  rejected: ["draft", "cancelled"],
  scheduled: ["in_progress", "cancelled"],
  in_progress: ["completed", "failed", "cancelled"],
  completed: [],
  failed: ["draft"],
  cancelled: [],
};

const SECTIONS = [
  { key: "description", label: "Description" },
  { key: "business_justification", label: "Business Justification" },
  { key: "implementation_plan", label: "Implementation Plan" },
  { key: "rollback_plan", label: "Rollback Plan" },
  { key: "test_plan", label: "Test Plan" },
  { key: "risk_assessment", label: "Risk Assessment" },
  { key: "impact_assessment", label: "Impact Assessment" },
];

export default function ChangeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentWorkspaceId } = useWorkspace();

  const [change, setChange] = useState<any>(null);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [linkedRequests, setLinkedRequests] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [showApprovalDialog, setShowApprovalDialog] = useState<{ action: string; id: string } | null>(null);
  const [approvalComment, setApprovalComment] = useState("");
  const [changeNotes, setChangeNotes] = useState<any[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ description: true });

  // Link request picker
  const [linkPickerOpen, setLinkPickerOpen] = useState(false);
  const [linkSearch, setLinkSearch] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);

  useEffect(() => { if (id) loadData(); }, [id]);

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    const [chRes, apRes] = await Promise.all([
      supabase.from("itil_changes").select("*, assigned_to:assigned_to_id(id, full_name), requester:requester_id(full_name)").eq("id", id).single(),
      supabase.from("itil_change_approvals").select("*, approver:approver_id(id, full_name, avatar_url)").eq("change_id", id).order("created_at"),
    ]);
    if (chRes.data) setChange(chRes.data);
    if (apRes.data) setApprovals(apRes.data);

    // Load internal notes
    if (id) {
      const { data: notesData } = await supabase
        .from("itil_change_notes" as any)
        .select("id, body, created_at, author:author_id(full_name, avatar_url)")
        .eq("change_id", id)
        .order("created_at", { ascending: true });
      setChangeNotes((notesData as any[]) ?? []);
    }

    // Load linked requests — the originating request (itil_changes.request_id) plus
    // anything connected via the itil_change_requests junction table.
    if (chRes.data?.id) {
      const linked: any[] = [];
      const seen = new Set<string>();

      if (chRes.data.request_id) {
        const { data: srcReq } = await supabase
          .from("requests")
          .select("id, request_number, title")
          .eq("id", chRes.data.request_id)
          .maybeSingle();
        if (srcReq) { linked.push({ ...srcReq, _origin: true }); seen.add(srcReq.id); }
      }

      const { data: junctionRows } = await supabase
        .from("itil_change_requests" as any)
        .select("request_id, request:request_id(id, request_number, title)")
        .eq("change_id", chRes.data.id);
      for (const row of (junctionRows as any[]) ?? []) {
        const r = row.request;
        if (r && !seen.has(r.id)) { linked.push({ ...r, _origin: false }); seen.add(r.id); }
      }
      setLinkedRequests(linked);
    }

    if (currentWorkspaceId) {
      const { data: agentData } = await supabase
        .from("workspace_agents")
        .select("profiles:profile_id(id, full_name)")
        .eq("workspace_id", currentWorkspaceId)
        .eq("is_active", true);
      if (agentData) setAgents(agentData.map((a: any) => a.profiles));
    }
    setLoading(false);
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!change || !user) return;

    // Bug 2: block draft -> non-draft (other than cancelled) without valid scheduled dates.
    // The DB trigger is the source of truth; this gives a clearer message in the UI.
    if (change.status === "draft" && newStatus !== "draft" && newStatus !== "cancelled") {
      const start = change.planned_start ? new Date(change.planned_start) : null;
      const end = change.planned_end ? new Date(change.planned_end) : null;
      if (!start || !end) {
        toast.error("Set planned start and end dates in the Schedule panel before submitting");
        return;
      }
      if (end <= start) {
        toast.error("Planned end must be after planned start");
        return;
      }
      if (start <= new Date()) {
        toast.error("Planned start must be in the future");
        return;
      }
    }

    const updates: any = { status: newStatus };
    if (newStatus === "in_progress" && !change.actual_start) updates.actual_start = new Date().toISOString();
    if (newStatus === "completed" || newStatus === "failed") updates.actual_end = new Date().toISOString();
    const { error } = await supabase.from("itil_changes").update(updates).eq("id", change.id);
    if (error) { toast.error(error.message); return; }
    toast.success(`Status changed to ${newStatus.replace(/_/g, " ")}`);
    loadData();
  };

  // Search requests in the same workspace, excluding ones already linked.
  useEffect(() => {
    if (!linkPickerOpen || !change?.workspace_id) return;
    const excludeIds = linkedRequests.map(r => r.id);
    let query = supabase
      .from("requests")
      .select("id, request_number, title")
      .eq("workspace_id", change.workspace_id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (excludeIds.length > 0) query = query.not("id", "in", `(${excludeIds.join(",")})`);
    if (linkSearch.trim()) {
      const q = linkSearch.trim().replace(/[%_]/g, "\\$&");
      query = query.or(`title.ilike.%${q}%,request_number.ilike.%${q}%`);
    }
    query.then(({ data }) => setSearchResults(data ?? []));
  }, [linkPickerOpen, linkSearch, change?.workspace_id, linkedRequests.length]);

  const handleLinkRequest = async (requestId: string) => {
    if (!change || !user) return;
    const { error } = await supabase.from("itil_change_requests" as any).insert({
      change_id: change.id,
      request_id: requestId,
      linked_by: user.id,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Request linked");
    setLinkPickerOpen(false);
    setLinkSearch("");
    loadData();
  };

  const handleUnlinkRequest = async (requestId: string) => {
    if (!change) return;
    const { error } = await supabase
      .from("itil_change_requests" as any)
      .delete()
      .eq("change_id", change.id)
      .eq("request_id", requestId);
    if (error) { toast.error(error.message); return; }
    toast.success("Request unlinked");
    loadData();
  };

  const handleFieldSave = async (field: string) => {
    if (!change) return;
    const { error } = await supabase.from("itil_changes").update({ [field]: editValue }).eq("id", change.id);
    if (error) { toast.error(error.message); return; }
    setEditing(null);
    loadData();
  };

  const handleAssign = async (agentId: string) => {
    if (!change) return;
    await supabase.from("itil_changes").update({ assigned_to_id: agentId || null }).eq("id", change.id);
    loadData();
  };

  const handleApprovalAction = async () => {
    if (!showApprovalDialog || !user) return;
    const { error } = await supabase.from("itil_change_approvals").update({
      status: showApprovalDialog.action,
      comments: approvalComment,
      decided_at: new Date().toISOString(),
    }).eq("id", showApprovalDialog.id);
    if (error) { toast.error(error.message); return; }
    toast.success(showApprovalDialog.action === "approved" ? "Change approved" : "Change rejected");
    setShowApprovalDialog(null);
    setApprovalComment("");
    loadData();
  };

  const handleDateChange = async (field: string, date: Date | undefined) => {
    if (!change || !date) return;
    await supabase.from("itil_changes").update({ [field]: date.toISOString() }).eq("id", change.id);
    loadData();
  };

  const initials = (name?: string) => name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) ?? "?";

  if (loading || !change) return <div className="flex items-center justify-center py-20"><p className="text-sm text-muted-foreground">Loading...</p></div>;

  const nextStatuses = STATUS_FLOW[change.status] ?? [];

  return (
    <div className="max-w-6xl mx-auto px-6 py-6 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/changes")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <span style={{
          fontFamily: "ui-monospace, SFMono-Regular, monospace",
          fontSize: 14, fontWeight: 600,
          color: "var(--ws)", background: "var(--ws-50)",
          padding: "4px 12px", borderRadius: 8,
        }}>{change.change_number}</span>
        <h1 className="font-display flex-1 min-w-0 truncate" style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)" }}>
          {change.title}
        </h1>
        <StatusPill label={(change.status || "").replace(/_/g, " ")} tone={toneFromStatusName(change.status)} />
        <span style={{
          fontSize: 11, fontWeight: 600, color: "var(--text-2)",
          background: "var(--surface-3)", padding: "2px 8px", borderRadius: 5, textTransform: "capitalize",
        }}>{change.type}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
        {/* LEFT */}
        <div className="space-y-4">
          {SECTIONS.map(sec => {
            const isOpen = expanded[sec.key] ?? false;
            return (
              <section key={sec.key} style={{ background: "var(--surface)", border: "1px solid hsl(var(--border))", borderRadius: 12 }}>
                <header
                  className="flex items-center gap-2 cursor-pointer"
                  style={{ padding: "12px 16px", borderBottom: isOpen ? "1px solid hsl(var(--border))" : "none" }}
                  onClick={() => setExpanded(prev => ({ ...prev, [sec.key]: !isOpen }))}
                >
                  {isOpen ? <ChevronDown size={14} style={{ color: "var(--ws)" }} /> : <ChevronRight size={14} style={{ color: "var(--ws)" }} />}
                  <h2 style={{ flex: 1, fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text)" }}>{sec.label}</h2>
                  {isOpen && editing !== sec.key && (
                    <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={(e) => { e.stopPropagation(); setEditing(sec.key); setEditValue(change[sec.key] ?? ""); }}>Edit</Button>
                  )}
                </header>
                {isOpen && (
                  <div style={{ padding: 16 }}>
                    {editing === sec.key ? (
                      <div className="space-y-2">
                        <Textarea value={editValue} onChange={e => setEditValue(e.target.value)} className="text-sm min-h-[100px]" />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleFieldSave(sec.key)}>Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap" style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.6 }}>
                        {change[sec.key] || <span style={{ color: "var(--text-4)", fontStyle: "italic" }}>Not provided</span>}
                      </p>
                    )}
                  </div>
                )}
              </section>
            );
          })}

          {/* Internal Notes */}
          <AgentNotesSection
            notes={changeNotes}
            entityType="change"
            entityId={id!}
            onNoteAdded={loadData}
          />

          {/* Linked Requests */}
          <Card>
            <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm">Linked Requests</CardTitle>
              <Popover open={linkPickerOpen} onOpenChange={setLinkPickerOpen}>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
                    <Plus className="h-3 w-3" /> Link request
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-0" align="end">
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                      <Input
                        value={linkSearch}
                        onChange={e => setLinkSearch(e.target.value)}
                        placeholder="Search request number or title..."
                        className="h-7 pl-7 text-xs"
                        autoFocus
                      />
                    </div>
                  </div>
                  <ScrollArea className="max-h-[240px]">
                    {searchResults.length === 0 ? (
                      <p className="p-3 text-xs text-muted-foreground text-center">
                        {linkSearch ? "No matching requests" : "No requests to link"}
                      </p>
                    ) : (
                      searchResults.map(r => (
                        <button
                          key={r.id}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-muted/50 transition-colors border-b last:border-b-0 flex items-center gap-2"
                          onClick={() => handleLinkRequest(r.id)}
                        >
                          <span className="font-mono text-muted-foreground shrink-0">{r.request_number}</span>
                          <span className="truncate">{r.title}</span>
                        </button>
                      ))
                    )}
                  </ScrollArea>
                </PopoverContent>
              </Popover>
            </CardHeader>
            <CardContent>
              {linkedRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground">No linked requests</p>
              ) : (
                <div className="space-y-1">
                  {linkedRequests.map(r => (
                    <div key={r.id} className="flex items-center gap-2 p-2 rounded hover:bg-muted/50 group">
                      <button
                        className="flex items-center gap-2 flex-1 min-w-0 text-left"
                        onClick={() => navigate(`/agent/requests/${r.id}`)}
                      >
                        <span className="text-xs font-mono text-muted-foreground shrink-0">{r.request_number}</span>
                        <span className="text-sm truncate">{r.title}</span>
                        {r._origin && (
                          <Badge variant="outline" className="text-[9px] shrink-0">Origin</Badge>
                        )}
                      </button>
                      {!r._origin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                          onClick={(e) => { e.stopPropagation(); handleUnlinkRequest(r.id); }}
                          title="Unlink"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT */}
        <div className="space-y-4">
          {/* Status */}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Status</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Badge className="capitalize">{change.status?.replace(/_/g, " ")}</Badge>
              {nextStatuses.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {nextStatuses.map(s => (
                    <Button key={s} size="sm" variant="outline" className="text-xs h-7 capitalize" onClick={() => handleStatusChange(s)}>
                      {s.replace(/_/g, " ")}
                    </Button>
                  ))}
                </div>
              )}
              {change.status === "draft" && (!change.planned_start || !change.planned_end) && (
                <p className="text-xs text-muted-foreground border-l-2 border-warning/40 pl-2">
                  Set planned start and end dates in the Schedule panel before submitting.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Type & Risk */}
          <Card>
            <CardContent className="p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-2xs text-muted-foreground">Type</span>
                <Badge variant="secondary" className="text-[10px] capitalize">{change.type}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-2xs text-muted-foreground">Risk</span>
                <Badge variant="secondary" className="text-[10px] capitalize">{change.risk_level}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-2xs text-muted-foreground">Priority</span>
                <Badge variant="secondary" className="text-[10px] capitalize">{change.priority}</Badge>
              </div>
            </CardContent>
          </Card>

          {/* CAB Approvals */}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">CAB Approvals</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {approvals.length === 0 ? (
                <p className="text-sm text-muted-foreground">No approvers assigned</p>
              ) : approvals.map(a => (
                <div key={a.id} className="flex items-center gap-2 p-2 rounded bg-muted/30">
                  <Avatar className="h-6 w-6"><AvatarFallback className="text-[9px]">{initials(a.approver?.full_name)}</AvatarFallback></Avatar>
                  <span className="text-xs flex-1 truncate">{a.approver?.full_name}</span>
                  <Badge variant="secondary" className={`text-[10px] capitalize ${a.status === "approved" ? "bg-accent/10 text-accent" : a.status === "rejected" ? "bg-destructive/10 text-destructive" : ""}`}>{a.status}</Badge>
                  {a.status === "pending" && a.approver?.id === user?.id && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-accent" onClick={() => setShowApprovalDialog({ action: "approved", id: a.id })}><CheckCircle2 className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive" onClick={() => setShowApprovalDialog({ action: "rejected", id: a.id })}><XCircle className="h-3.5 w-3.5" /></Button>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Schedule */}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Schedule</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {(["planned_start", "planned_end", "actual_start", "actual_end"] as const).map(field => (
                <div key={field} className="flex justify-between items-center">
                  <span className="text-2xs text-muted-foreground capitalize">{field.replace(/_/g, " ")}</span>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="ghost" className="h-6 text-xs p-1">
                        {change[field] ? format(new Date(change[field]), "dd MMM yyyy HH:mm") : "Set"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                      <CalendarWidget mode="single" selected={change[field] ? new Date(change[field]) : undefined} onSelect={d => handleDateChange(field, d)} className={cn("p-3 pointer-events-auto")} />
                    </PopoverContent>
                  </Popover>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Assignment */}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Assigned To</CardTitle></CardHeader>
            <CardContent>
              <Select value={change.assigned_to_id ?? "__unassigned__"} onValueChange={v => handleAssign(v === "__unassigned__" ? "" : v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__unassigned__">Unassigned</SelectItem>
                  {agents.map(a => <SelectItem key={a.id} value={a.id}>{a.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Approval Dialog */}
      <Dialog open={!!showApprovalDialog} onOpenChange={() => setShowApprovalDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{showApprovalDialog?.action === "approved" ? "Approve Change" : "Reject Change"}</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs">Comments {showApprovalDialog?.action === "rejected" && <span className="text-destructive">*</span>}</Label>
            <Textarea value={approvalComment} onChange={e => setApprovalComment(e.target.value)} className="text-sm" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApprovalDialog(null)}>Cancel</Button>
            <Button onClick={handleApprovalAction} disabled={showApprovalDialog?.action === "rejected" && !approvalComment.trim()}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
