import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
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
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { SLAProgressBar } from "@/components/SLAProgressBar";
import { toast } from "sonner";
import {
  ArrowLeft, MessageSquare, Lock, Clock, User, Tag, Paperclip,
  Pause, Play, CheckCircle2, Plus, ShieldAlert, FileText, XCircle, CalendarClock, Briefcase,
  PauseCircle, ArrowRightLeft, AlertTriangle, Flame, UserCog, Search, X, GitBranch,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CannedResponsePicker } from "@/components/CannedResponsePicker";

const PRIORITY_COLORS: Record<string, string> = {
  critical: "bg-destructive text-destructive-foreground",
  high: "bg-warning text-warning-foreground",
  medium: "bg-primary/10 text-primary",
  low: "bg-muted text-muted-foreground",
};

export default function AgentRequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, agentWorkspaces } = useAuth();
  const { currentWorkspaceId, currentWorkspaceSlug } = useWorkspace();

  const isHR = currentWorkspaceSlug === "hr";
  const isLegal = currentWorkspaceSlug === "legal";
  const isFinance = currentWorkspaceSlug === "finance";
  const currentAgentWorkspace = agentWorkspaces.find(w => w.workspace_id === currentWorkspaceId);
  const isWorkspaceAdmin = currentAgentWorkspace?.workspace_role === "workspace_admin";

  const [request, setRequest] = useState<any>(null);
  const [transitions, setTransitions] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [timeEntries, setTimeEntries] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [linkedChanges, setLinkedChanges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Link change picker
  const [linkChangeOpen, setLinkChangeOpen] = useState(false);
  const [linkChangeSearch, setLinkChangeSearch] = useState("");
  const [changeSearchResults, setChangeSearchResults] = useState<any[]>([]);

  // Composer
  const [noteBody, setNoteBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [sendingNote, setSendingNote] = useState(false);

  // Modals
  const [showResolve, setShowResolve] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [closureCode, setClosureCode] = useState("resolved");

  const [showHold, setShowHold] = useState(false);
  const [holdReason, setHoldReason] = useState("");

  const [showTimeEntry, setShowTimeEntry] = useState(false);
  const [timeMinutes, setTimeMinutes] = useState("");
  const [timeDescription, setTimeDescription] = useState("");

  useEffect(() => {
    if (id) loadRequest();
  }, [id]);

  const loadRequest = async () => {
    if (!id) return;
    setLoading(true);

    const [reqRes, notesRes, histRes, timeRes, approvalsRes] = await Promise.all([
      supabase.from("requests").select(`
        *, requester:requester_id(id, full_name, email, job_title, avatar_url, department:department_id(name), location:location_id(name)),
        assigned_to:assigned_to_id(id, full_name, avatar_url),
        service:service_id(name, catalogue_groups:group_id(name)),
        workflow_statuses:status_id(id, name, slug, colour, is_closed, is_resolved, is_cancelled, workflow_id),
        sla_policy:sla_policy_id(name)
      `).eq("id", id).single(),
      supabase.from("request_notes").select("*, author:author_id(id, full_name, avatar_url)").eq("request_id", id).order("created_at"),
      supabase.from("request_history").select("*, changed_by_profile:changed_by(full_name)").eq("request_id", id).order("created_at"),
      supabase.from("time_entries").select("*, agent:agent_id(full_name)").eq("request_id", id).order("logged_at", { ascending: false }),
      supabase.from("approval_instances").select("*, approver:approver_id(full_name, email)").eq("request_id", id).order("step_number"),
    ]);

    if (reqRes.data) {
      setRequest(reqRes.data);
      if (reqRes.data.workflow_statuses?.workflow_id) {
        const { data: tr } = await supabase
          .from("workflow_transitions")
          .select("id, label, to_status:to_status_id(id, name, slug, colour)")
          .eq("workflow_id", reqRes.data.workflow_statuses.workflow_id)
          .eq("from_status_id", reqRes.data.status_id);
        if (tr) setTransitions(tr);
      }
    }
    if (notesRes.data) setNotes(notesRes.data);
    if (histRes.data) setHistory(histRes.data);
    if (timeRes.data) setTimeEntries(timeRes.data);
    if (approvalsRes.data) setApprovals(approvalsRes.data);

    // Linked changes: itil_changes.request_id (origin FK) + itil_change_requests junction
    const linked: any[] = [];
    const seen = new Set<string>();
    const { data: originChanges } = await supabase
      .from("itil_changes")
      .select("id, change_number, title, status")
      .eq("request_id", id);
    for (const c of originChanges ?? []) {
      if (!seen.has(c.id)) { linked.push({ ...c, _origin: true }); seen.add(c.id); }
    }
    const { data: junctionLinks } = await supabase
      .from("itil_change_requests" as any)
      .select("change_id, change:change_id(id, change_number, title, status)")
      .eq("request_id", id);
    for (const row of (junctionLinks as any[]) ?? []) {
      const c = row.change;
      if (c && !seen.has(c.id)) { linked.push({ ...c, _origin: false }); seen.add(c.id); }
    }
    setLinkedChanges(linked);

    if (currentWorkspaceId) {
      const { data: agentData } = await supabase
        .from("workspace_agents")
        .select("profile_id, profiles:profile_id(id, full_name)")
        .eq("workspace_id", currentWorkspaceId)
        .eq("is_active", true);
      if (agentData) setAgents(agentData.map((a: any) => a.profiles));
    }

    setLoading(false);
  };

  const handleStatusChange = async (toStatusId: string, toStatusName: string) => {
    if (!request || !user) return;
    const { error } = await supabase.from("requests").update({ status_id: toStatusId }).eq("id", request.id);
    if (error) { toast.error(error.message); return; }
    await supabase.from("request_history").insert({
      request_id: request.id, changed_by: user.id, change_type: "status_change",
      field_name: "status", old_value: request.workflow_statuses?.name, new_value: toStatusName,
    });
    toast.success(`Status changed to ${toStatusName}`);
    loadRequest();
  };

  const handleAddNote = async () => {
    if (!request || !user || !noteBody.trim()) return;
    setSendingNote(true);
    const { error } = await supabase.from("request_notes").insert({
      request_id: request.id, author_id: user.id, body: noteBody, is_internal: isInternal,
    });
    if (error) { toast.error(error.message); setSendingNote(false); return; }
    await supabase.from("request_history").insert({
      request_id: request.id, changed_by: user.id, change_type: "note_added",
      note: isInternal ? "Internal note added" : "Public reply added",
    });
    setNoteBody("");
    setSendingNote(false);
    loadRequest();
  };

  const handleAssign = async (agentId: string) => {
    if (!request || !user) return;
    const { error } = await supabase.from("requests").update({ assigned_to_id: agentId || null }).eq("id", request.id);
    if (error) { toast.error(error.message); return; }
    await supabase.from("request_history").insert({
      request_id: request.id, changed_by: user.id, change_type: "assignment",
      field_name: "assigned_to", new_value: agentId,
    });
    toast.success("Assignment updated");
    loadRequest();
  };

  const handlePriorityChange = async (newPriority: string) => {
    if (!request || !user) return;
    const { error } = await supabase.from("requests").update({ priority: newPriority }).eq("id", request.id);
    if (error) { toast.error(error.message); return; }
    await supabase.from("request_history").insert({
      request_id: request.id, changed_by: user.id, change_type: "field_change",
      field_name: "priority", old_value: request.priority, new_value: newPriority,
    });
    loadRequest();
  };

  const handleResolve = async () => {
    if (!request || !user) return;
    const { data: resolvedStatus } = await supabase
      .from("workflow_statuses").select("id, name")
      .eq("workflow_id", request.workflow_statuses?.workflow_id)
      .eq("is_resolved", true).single();
    if (!resolvedStatus) { toast.error("No resolved status found"); return; }
    const { error } = await supabase.from("requests").update({
      status_id: resolvedStatus.id, resolution_notes: resolutionNotes, closure_code: closureCode, resolved_at: new Date().toISOString(),
    }).eq("id", request.id);
    if (error) { toast.error(error.message); return; }
    await supabase.from("request_history").insert({
      request_id: request.id, changed_by: user.id, change_type: "status_change",
      field_name: "status", old_value: request.workflow_statuses?.name, new_value: resolvedStatus.name,
      note: resolutionNotes,
    });
    setShowResolve(false);
    toast.success("Request resolved");
    loadRequest();
  };

  const handleToggleHold = async () => {
    if (!request || !user) return;
    if (request.on_hold) {
      await supabase.from("requests").update({ on_hold: false, hold_reason: null, hold_started_at: null }).eq("id", request.id);
      await supabase.from("request_history").insert({ request_id: request.id, changed_by: user.id, change_type: "unhold" });
      toast.success("Hold removed");
    } else {
      await supabase.from("requests").update({ on_hold: true, hold_reason: holdReason, hold_started_at: new Date().toISOString() }).eq("id", request.id);
      await supabase.from("request_history").insert({ request_id: request.id, changed_by: user.id, change_type: "hold", note: holdReason });
      setShowHold(false);
      toast.success("Request on hold");
    }
    loadRequest();
  };

  const handleLogTime = async () => {
    if (!request || !user || !timeMinutes) return;
    const { error } = await supabase.from("time_entries").insert({
      request_id: request.id, agent_id: user.id, minutes_spent: parseInt(timeMinutes), description: timeDescription,
    });
    if (error) { toast.error(error.message); return; }
    setShowTimeEntry(false);
    setTimeMinutes("");
    setTimeDescription("");
    loadRequest();
  };

  const handleApprovalDecision = async (approvalId: string, decision: "approved" | "rejected") => {
    if (!user) return;
    const { error } = await supabase.from("approval_instances").update({
      status: decision, decided_at: new Date().toISOString(),
    }).eq("id", approvalId);
    if (error) { toast.error(error.message); return; }

    await supabase.from("request_history").insert({
      request_id: request.id, changed_by: user.id, change_type: decision,
      note: `Request ${decision} by approver`,
    });

    // Check if all approvals are done
    const { data: allApprovals } = await supabase.from("approval_instances")
      .select("status").eq("request_id", request.id);
    
    if (allApprovals) {
      const allDecided = allApprovals.every(a => a.status !== "pending");
      const anyRejected = allApprovals.some(a => a.status === "rejected");
      
      if (anyRejected) {
        await supabase.from("requests").update({ approval_status: "rejected" }).eq("id", request.id);
      } else if (allDecided) {
        await supabase.from("requests").update({ approval_status: "approved" }).eq("id", request.id);
      }
    }

    toast.success(`Approval ${decision}`);
    loadRequest();
  };

  const handleMatterReferenceChange = async (val: string) => {
    if (!request || !user) return;
    await supabase.from("requests").update({ matter_reference: val } as any).eq("id", request.id);
    loadRequest();
  };

  const handleDelegationLevelChange = async (val: string) => {
    if (!request || !user) return;
    await supabase.from("requests").update({ delegation_level: val } as any).eq("id", request.id);
    await supabase.from("request_history").insert({
      request_id: request.id, changed_by: user.id, change_type: "field_change",
      field_name: "delegation_level", new_value: val,
    });
    loadRequest();
  };

  // Search changes in the same workspace, excluding ones already linked.
  useEffect(() => {
    if (!linkChangeOpen || !request?.workspace_id) return;
    const excludeIds = linkedChanges.map(c => c.id);
    let query = supabase
      .from("itil_changes")
      .select("id, change_number, title, status")
      .eq("workspace_id", request.workspace_id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (excludeIds.length > 0) query = query.not("id", "in", `(${excludeIds.join(",")})`);
    if (linkChangeSearch.trim()) {
      const q = linkChangeSearch.trim().replace(/[%_]/g, "\\$&");
      query = query.or(`title.ilike.%${q}%,change_number.ilike.%${q}%`);
    }
    query.then(({ data }) => setChangeSearchResults(data ?? []));
  }, [linkChangeOpen, linkChangeSearch, request?.workspace_id, linkedChanges.length]);

  const handleLinkChange = async (changeId: string) => {
    if (!request || !user) return;
    const { error } = await supabase.from("itil_change_requests" as any).insert({
      change_id: changeId,
      request_id: request.id,
      linked_by: user.id,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Change linked");
    setLinkChangeOpen(false);
    setLinkChangeSearch("");
    loadRequest();
  };

  const handleUnlinkChange = async (changeId: string) => {
    if (!request) return;
    const { error } = await supabase
      .from("itil_change_requests" as any)
      .delete()
      .eq("change_id", changeId)
      .eq("request_id", request.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Change unlinked");
    loadRequest();
  };

  const initials = (name: string | undefined) => name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) ?? "?";

  if (loading || !request) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-sm text-muted-foreground">Loading request...</p>
      </div>
    );
  }

  const timeline = [
    ...notes.map(n => ({ type: "note" as const, data: n, at: n.created_at })),
    ...history.map(h => ({ type: "event" as const, data: h, at: h.created_at })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  const totalMinutes = timeEntries.reduce((sum, t) => sum + t.minutes_spent, 0);

  const isResBreached = !!(request.sla_resolution_breached ||
    (request.resolution_due_at && new Date(request.resolution_due_at) < new Date() && !request.resolved_at));
  const isRespBreached = !!(request.sla_response_breached ||
    (request.response_due_at && new Date(request.response_due_at) < new Date() && !request.first_responded_at));
  const anyBreached = isResBreached || isRespBreached;

  const overdueDur = (dueAt: string | null) => {
    if (!dueAt) return "Overdue";
    const ms = Date.now() - new Date(dueAt).getTime();
    const d = Math.floor(ms / 86400000);
    const h = Math.floor((ms % 86400000) / 3600000);
    return d > 0 ? `${d}d ${h}h` : `${h}h`;
  };

  return (
    <div
      className="space-y-4 -mx-4 -mt-4 md:-mx-6 md:-mt-6 px-4 md:px-6 pt-4 md:pt-6 pb-4 relative"
      style={anyBreached ? { background: "linear-gradient(180deg, #FFF5F5 0%, transparent 280px)" } : undefined}
    >
      {anyBreached && (
        <div className="absolute top-0 left-0 right-0 h-[3px]"
          style={{ background: "linear-gradient(90deg, #E11D48, #F97316 70%, #E11D48)" }} aria-hidden />
      )}
      {/* Header */}
      <div className="flex items-center gap-2 md:gap-3 flex-wrap">
        <Button variant="ghost" size="icon" className="shrink-0" onClick={() => navigate("/agent/requests")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <Badge variant="secondary" className="text-xs font-mono" style={{
          backgroundColor: `${request.workflow_statuses?.colour}15`,
          color: request.workflow_statuses?.colour,
          borderColor: request.workflow_statuses?.colour,
        }}>
          {request.request_number}
        </Badge>
        {request.is_sensitive && (
          <Badge variant="destructive" className="text-[10px] px-1.5">
            <ShieldAlert className="h-3 w-3 mr-0.5" /> Sensitive
          </Badge>
        )}
        {request.is_confidential && (
          <Badge variant="outline" className="text-[10px] px-1.5 border-warning/50 text-warning">
            <Lock className="h-3 w-3 mr-0.5" /> Confidential
          </Badge>
        )}
        {isLegal && (request as any).matter_reference && (
          <Badge variant="outline" className="text-[10px] px-1.5 font-mono">
            <FileText className="h-3 w-3 mr-0.5" /> {(request as any).matter_reference}
          </Badge>
        )}
        {request.legacy_source === "manageengine" && (
          <Badge variant="outline" className="text-[10px] px-1.5 text-muted-foreground border-muted-foreground/30">
            Imported from ManageEngine #{request.legacy_id}
          </Badge>
        )}
        {(request as any).is_scheduled && (
          <Badge variant="outline" className="text-[10px] px-1.5 text-muted-foreground border-muted-foreground/30 gap-0.5">
            <CalendarClock className="h-3 w-3" /> Scheduled
          </Badge>
        )}
        <h1 className="text-base md:text-lg font-semibold flex-1 basis-full md:basis-auto truncate">{request.title}</h1>
      </div>

      {/* Two-column layout — sidebar stacks below on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
        {/* LEFT COLUMN */}
        <div className="space-y-4">
          {/* Description */}
          <Card>
            <CardContent className="p-4">
              <p className="text-sm whitespace-pre-wrap">{request.description}</p>
              {request.custom_fields && Object.keys(request.custom_fields).length > 0 && (
                <div className="mt-4 pt-4 border-t space-y-2">
                  {Object.entries(request.custom_fields).map(([key, value]) => (
                    <div key={key} className="flex gap-2">
                      <span className="text-xs text-muted-foreground min-w-[120px]">{key}:</span>
                      <span className="text-sm">{String(value)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Activity Timeline */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Activity</CardTitle>
            </CardHeader>
            <CardContent className="relative space-y-3 pl-10">
              {/* Vertical rail */}
              <span aria-hidden className="absolute left-[18px] top-3 bottom-3 w-px bg-border" />
              {timeline.map((item, i) => {
                if (item.type === "note") {
                  const n = item.data;
                  return (
                    <div key={`n-${n.id}`} className="relative">
                      <Avatar className="absolute -left-[34px] top-0 h-7 w-7 ring-2 ring-white">
                        <AvatarFallback className="text-[10px] bg-muted">{initials(n.author?.full_name)}</AvatarFallback>
                      </Avatar>
                      <div
                        className={`p-3 rounded-[8px] ${n.is_internal ? "border" : "border bg-card"}`}
                        style={n.is_internal ? { backgroundColor: "#FEFCE8", borderColor: "#FDE68A" } : undefined}
                      >
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-xs font-semibold">{n.author?.full_name}</span>
                          {n.is_internal && (
                            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#92400E" }}>
                              📌 Internal note
                            </span>
                          )}
                          <span className="text-2xs text-muted-foreground ml-auto tnum">
                            {new Date(n.created_at).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        <p className="text-[13.5px] whitespace-pre-wrap">{n.body}</p>
                      </div>
                    </div>
                  );
                }
                const h = item.data;
                if (h.change_type === "note_added") return null;
                return (
                  <div key={`h-${h.id}`} className="relative flex items-center gap-2 py-1 text-xs" style={{ color: "var(--text-3)" }}>
                    <span className="absolute -left-[28px] top-1/2 -translate-y-1/2 h-5 w-5 rounded-full bg-muted flex items-center justify-center ring-2 ring-white">
                      <Clock className="h-2.5 w-2.5" />
                    </span>
                    <span>
                      {h.change_type === "status_change" && `Status: ${h.old_value} → ${h.new_value}`}
                      {h.change_type === "field_change" && `${h.field_name}: ${h.old_value} → ${h.new_value}`}
                      {h.change_type === "assignment" && `Assigned`}
                      {h.change_type === "created" && `Request created`}
                      {h.change_type === "hold" && `Put on hold: ${h.note}`}
                      {h.change_type === "unhold" && `Removed from hold`}
                      {h.change_type === "approved" && `✅ ${h.note}`}
                      {h.change_type === "rejected" && `❌ ${h.note}`}
                    </span>
                    <span className="ml-auto">{h.changed_by_profile?.full_name}</span>
                    <span>{new Date(h.created_at).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Note Composer */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <Switch checked={isInternal} onCheckedChange={setIsInternal} />
                  <Label className="text-xs">{isInternal ? "Internal Note" : "Public Reply"}</Label>
                </div>
                {isInternal && <Badge variant="outline" className="text-[9px] border-warning/30 text-warning"><Lock className="h-2.5 w-2.5 mr-0.5" />Not visible to requester</Badge>}
                <div className="ml-auto">
                  <CannedResponsePicker
                    request={request}
                    agentName={user?.user_metadata?.full_name ?? "Agent"}
                    onInsert={(body) => setNoteBody(prev => prev + (prev ? "\n" : "") + body.replace(/<[^>]+>/g, ""))}
                  />
                </div>
              </div>
              <Textarea
                value={noteBody}
                onChange={e => setNoteBody(e.target.value)}
                placeholder={isInternal ? "Add an internal note..." : "Reply to the requester..."}
                className="text-sm min-h-[80px]"
              />
              <div className="flex justify-end">
                <Button size="sm" disabled={!noteBody.trim() || sendingNote} onClick={handleAddNote}>
                  <MessageSquare className="h-3.5 w-3.5 mr-1" />
                  {sendingNote ? "Sending..." : isInternal ? "Add Note" : "Send Reply"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN */}
        <div
          className="space-y-3"
          style={anyBreached ? {
            padding: 14,
            borderRadius: 14,
            background: "linear-gradient(180deg, #FFF1F1 0%, #FFF8F8 60%, transparent 100%)",
          } : undefined}
        >
          {/* Status & Actions — unified card */}
          <div className="rounded-[12px] border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.1em]" style={{ color: "var(--text-3)" }}>Status</span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11px] font-semibold"
                style={{
                  backgroundColor: `${request.workflow_statuses?.colour}22`,
                  color: request.workflow_statuses?.colour,
                }}
              >
                <span className="h-[5px] w-[5px] rounded-full" style={{ backgroundColor: request.workflow_statuses?.colour }} />
                {request.workflow_statuses?.name}
              </span>
            </div>

            {/* Primary: Resolve */}
            <button
              onClick={() => setShowResolve(true)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[9px] py-3 text-white font-semibold transition-transform active:scale-[0.99]"
              style={{
                fontSize: "14.5px",
                backgroundColor: "var(--ok)",
                boxShadow: "0 1px 0 rgba(0,0,0,.06), 0 2px 6px rgba(5,150,105,.25)",
              }}
            >
              <CheckCircle2 className="h-4 w-4" /> Resolve
            </button>

            {/* Secondary: Hold + Reassign */}
            <div className="grid grid-cols-2 gap-2">
              {request.on_hold ? (
                <button onClick={handleToggleHold}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[7px] border bg-white py-2 text-[12.5px] font-medium hover:bg-muted/30"
                  style={{ color: "var(--text-2)" }}>
                  <Play className="h-3.5 w-3.5" /> Resume
                </button>
              ) : (
                <button onClick={() => setShowHold(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[7px] border bg-white py-2 text-[12.5px] font-medium hover:bg-muted/30"
                  style={{ color: "var(--text-2)" }}>
                  <Pause className="h-3.5 w-3.5" /> Hold
                </button>
              )}
              <button
                onClick={() => {
                  document.getElementById("assignment-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-[7px] border bg-white py-2 text-[12.5px] font-medium hover:bg-muted/30"
                style={{ color: "var(--text-2)" }}>
                <UserCog className="h-3.5 w-3.5" /> Reassign
              </button>
            </div>

            {/* Workflow transitions (other states) */}
            {transitions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {transitions.map((t: any) => (
                  <Button
                    key={t.id}
                    size="sm"
                    variant="outline"
                    className="text-[11.5px] h-7"
                    onClick={() => handleStatusChange(t.to_status.id, t.to_status.name)}
                  >
                    {t.label || t.to_status.name}
                  </Button>
                ))}
              </div>
            )}

            {/* Convert (Legal only) */}
            {isLegal && (
              <Button
                variant="outline"
                className="w-full h-9 text-sm font-medium"
                onClick={() => navigate(`/agent/matters/new?from_request=${request.id}`)}
              >
                <ArrowRightLeft className="h-4 w-4 mr-1.5" /> Convert to matter
              </Button>
            )}

            {request.on_hold && (
              <div className="text-xs p-2 rounded" style={{ backgroundColor: "var(--warn-bg)", color: "var(--warn)" }}>
                <strong>On Hold:</strong> {request.hold_reason}
              </div>
            )}
          </div>

          {/* SLA card */}
          {anyBreached ? (
            <div className="rounded-[12px] overflow-hidden" style={{ backgroundColor: "#FFF7F7", border: "1px solid #FECACA" }}>
              <div className="px-3 py-2 flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11px] font-bold uppercase tracking-wider text-white"
                  style={{ backgroundColor: "var(--danger)" }}>
                  <Flame className="h-3 w-3" /> Resolution SLA breached
                </span>
              </div>
              <div className="px-4 pb-4 space-y-2.5">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.12em]" style={{ color: "var(--text-3)" }}>SLA Timeline</p>
                {/* Visual timeline */}
                <div className="relative pt-3 pb-7" style={{ paddingLeft: 4, overflow: "visible" }}>
                  {(() => {
                    const opened = new Date(request.created_at).getTime();
                    const due = request.resolution_due_at ? new Date(request.resolution_due_at).getTime() : opened;
                    const now = Date.now();
                    const total = Math.max(now - opened, 1);
                    const greenPct = Math.max(0, Math.min(100, ((due - opened) / total) * 100));
                    return (
                      <div className="relative h-1 rounded-full bg-muted/40" style={{ overflow: "visible" }}>
                        <div className="absolute left-0 top-0 bottom-0 rounded-l-full"
                          style={{ width: `${greenPct}%`, backgroundColor: "var(--ok)" }} />
                        <div className="absolute top-0 bottom-0 rounded-r-full"
                          style={{ left: `${greenPct}%`, right: 0, backgroundColor: "var(--danger)" }} />
                        {/* Opened */}
                        <div className="absolute -top-1 left-0 -translate-x-1/2 h-3 w-3 rounded-full bg-white" style={{ border: "2px solid var(--ok)" }} />
                        <span className="absolute top-3.5 -translate-x-1/2 text-[10px] tnum" style={{ left: "0px", color: "var(--text-3)", whiteSpace: "nowrap" }}>Opened</span>
                        {/* Due */}
                        <div className="absolute -top-1 h-3 w-3 rounded-full bg-white" style={{ left: `${greenPct}%`, transform: "translateX(-50%)", border: "2px solid var(--danger)" }} />
                        <span className="absolute top-3.5 text-[10px] tnum" style={{ left: `${Math.max(greenPct, 8)}%`, transform: "translateX(-50%)", color: "var(--danger)", whiteSpace: "nowrap" }}>Due</span>
                        {/* NOW */}
                        <div className="absolute -top-[5px] right-0 translate-x-1/2 h-[14px] w-[14px] rounded-full ring-2"
                          style={{ backgroundColor: "var(--danger)", borderColor: "white", border: "2px solid white", boxShadow: "0 0 0 2px var(--danger)" }} />
                        <span className="absolute top-4 right-0 translate-x-1/2 text-[10px] font-bold tnum" style={{ color: "var(--danger)" }}>NOW</span>
                      </div>
                    );
                  })()}
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: "#FECACA" }}>
                  <span className="text-[11px] font-semibold tnum" style={{ color: "var(--danger)" }}>
                    Resolution due — Overdue {overdueDur(request.resolution_due_at)}
                  </span>
                  <span className="text-[11px] font-semibold tnum" style={{ color: request.first_responded_at ? "var(--ok)" : "var(--text-3)" }}>
                    First response — {request.first_responded_at ? "Met" : "—"}
                  </span>
                </div>
                {request.sla_policy && (
                  <p className="text-[10.5px]" style={{ color: "var(--text-3)" }}>Policy: {request.sla_policy.name}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-[12px] border bg-card p-4 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.1em]" style={{ color: "var(--text-3)" }}>SLA Performance</span>
              <SLAProgressBar createdAt={request.created_at} dueAt={request.response_due_at} label="Response" metAt={request.first_responded_at} />
              <SLAProgressBar createdAt={request.created_at} dueAt={request.resolution_due_at} label="Resolution" />
              {request.sla_policy && <p className="text-[10.5px]" style={{ color: "var(--text-3)" }}>Policy: {request.sla_policy.name}</p>}
            </div>
          )}

          {/* Assignment */}
          <Card id="assignment-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Assignment</CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={request.assigned_to_id ?? "__unassigned__"} onValueChange={v => handleAssign(v === "__unassigned__" ? "" : v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__unassigned__">Unassigned</SelectItem>
                  {agents.map(a => <SelectItem key={a.id} value={a.id}>{a.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Requester */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Requester</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="text-xs bg-muted">{initials(request.requester?.full_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{request.requester?.full_name}</p>
                  <p className="text-2xs text-muted-foreground truncate">{request.requester?.email}</p>
                  {request.requester?.job_title && <p className="text-2xs text-muted-foreground">{request.requester.job_title}</p>}
                  {request.requester?.department && <p className="text-2xs text-muted-foreground">{request.requester.department.name}</p>}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Details */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-2xs text-muted-foreground">Priority</span>
                <Select value={request.priority} onValueChange={handlePriorityChange}>
                  <SelectTrigger className="h-6 w-24 text-[10px] border-0 p-0 justify-end"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-between">
                <span className="text-2xs text-muted-foreground">Service</span>
                <span className="text-xs">{request.service?.name ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-2xs text-muted-foreground">Source</span>
                <span className="text-xs capitalize">{request.source}</span>
              </div>
              {request.itil_type && (
                <div className="flex justify-between">
                  <span className="text-2xs text-muted-foreground">Type</span>
                  <Badge variant="outline" className="text-[10px]">{request.itil_type === "incident" ? "Incident" : "Service Request"}</Badge>
                </div>
              )}
              {/* Legal: Matter Reference */}
              {isLegal && (
                <div className="space-y-1">
                  <span className="text-2xs text-muted-foreground">Matter Reference</span>
                  <Input
                    value={(request as any).matter_reference ?? ""}
                    onChange={e => handleMatterReferenceChange(e.target.value)}
                    placeholder="e.g. 2026/MAT/0042"
                    className="h-7 text-xs"
                  />
                </div>
              )}
              {/* Finance: Delegation Level */}
              {isFinance && isWorkspaceAdmin && (
                <div className="flex justify-between items-center">
                  <span className="text-2xs text-muted-foreground">Delegation Level</span>
                  <Select value={(request as any).delegation_level ?? ""} onValueChange={handleDelegationLevelChange}>
                    <SelectTrigger className="h-6 w-28 text-[10px] border-0 p-0 justify-end"><SelectValue placeholder="Set level" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low (&lt;$5k)</SelectItem>
                      <SelectItem value="medium">Medium ($5k-$50k)</SelectItem>
                      <SelectItem value="high">High (&gt;$50k)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              {isFinance && !isWorkspaceAdmin && (request as any).delegation_level && (
                <div className="flex justify-between">
                  <span className="text-2xs text-muted-foreground">Delegation Level</span>
                  <Badge variant="outline" className="text-[10px] capitalize">{(request as any).delegation_level}</Badge>
                </div>
              )}
              {isHR && (
                <div className="flex justify-between items-center">
                  <span className="text-2xs text-muted-foreground">Sensitive</span>
                  {isWorkspaceAdmin ? (
                    <Switch
                      checked={!!request.is_sensitive}
                      onCheckedChange={async (val) => {
                        await supabase.from("requests").update({ is_sensitive: val }).eq("id", request.id);
                        if (val && user) {
                          await supabase.from("request_history").insert({
                            request_id: request.id, changed_by: user.id, change_type: "field_change",
                            field_name: "is_sensitive", old_value: "false", new_value: "true",
                          });
                        }
                        loadRequest();
                      }}
                    />
                  ) : (
                    <span className="text-xs">{request.is_sensitive ? "Yes" : "No"}</span>
                  )}
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-2xs text-muted-foreground">Created</span>
                <span className="text-xs">{new Date(request.created_at).toLocaleDateString("en-AU")}</span>
              </div>
            </CardContent>
          </Card>

          {/* Time Tracking */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                Time Tracking
                <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => setShowTimeEntry(true)}>
                  <Plus className="h-3 w-3 mr-1" /> Log
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg font-bold">{Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m</p>
              {timeEntries.length > 0 && (
                <div className="mt-2 space-y-1">
                  {timeEntries.slice(0, 5).map(t => (
                    <div key={t.id} className="flex justify-between text-xs text-muted-foreground">
                      <span>{t.description || "Time logged"}</span>
                      <span>{t.minutes_spent}m</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Linked Changes */}
          <Card>
            <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <GitBranch className="h-3.5 w-3.5" /> Linked Changes
              </CardTitle>
              <Popover open={linkChangeOpen} onOpenChange={setLinkChangeOpen}>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-6 text-xs gap-1">
                    <Plus className="h-3 w-3" /> Link change
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-0" align="end">
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                      <Input
                        value={linkChangeSearch}
                        onChange={e => setLinkChangeSearch(e.target.value)}
                        placeholder="Search change number or title..."
                        className="h-7 pl-7 text-xs"
                        autoFocus
                      />
                    </div>
                  </div>
                  <ScrollArea className="max-h-[240px]">
                    {changeSearchResults.length === 0 ? (
                      <p className="p-3 text-xs text-muted-foreground text-center">
                        {linkChangeSearch ? "No matching changes" : "No changes to link"}
                      </p>
                    ) : (
                      changeSearchResults.map(c => (
                        <button
                          key={c.id}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-muted/50 transition-colors border-b last:border-b-0 flex items-center gap-2"
                          onClick={() => handleLinkChange(c.id)}
                        >
                          <span className="font-mono text-muted-foreground shrink-0">{c.change_number}</span>
                          <span className="truncate flex-1">{c.title}</span>
                          <Badge variant="outline" className="text-[9px] shrink-0 capitalize">{c.status?.replace(/_/g, " ")}</Badge>
                        </button>
                      ))
                    )}
                  </ScrollArea>
                </PopoverContent>
              </Popover>
            </CardHeader>
            <CardContent>
              {linkedChanges.length === 0 ? (
                <p className="text-xs text-muted-foreground">No linked changes</p>
              ) : (
                <div className="space-y-1">
                  {linkedChanges.map(c => (
                    <div key={c.id} className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/50 group">
                      <button
                        className="flex items-center gap-2 flex-1 min-w-0 text-left"
                        onClick={() => navigate(`/agent/changes/${c.id}`)}
                      >
                        <span className="text-[11px] font-mono text-muted-foreground shrink-0">{c.change_number}</span>
                        <span className="text-xs truncate flex-1">{c.title}</span>
                        <Badge variant="outline" className="text-[9px] shrink-0 capitalize">{c.status?.replace(/_/g, " ")}</Badge>
                        {c._origin && (
                          <Badge variant="outline" className="text-[9px] shrink-0">Origin</Badge>
                        )}
                      </button>
                      {!c._origin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                          onClick={(e) => { e.stopPropagation(); handleUnlinkChange(c.id); }}
                          title="Unlink"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Resolve Dialog */}
      <Dialog open={showResolve} onOpenChange={setShowResolve}>
        <DialogContent>
          <DialogHeader><DialogTitle>Resolve Request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Resolution Notes</Label>
              <Textarea value={resolutionNotes} onChange={e => setResolutionNotes(e.target.value)} className="text-sm min-h-[80px]" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Closure Code</Label>
              <Select value={closureCode} onValueChange={setClosureCode}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="resolved_by_user">Resolved by User</SelectItem>
                  <SelectItem value="workaround_provided">Workaround Provided</SelectItem>
                  <SelectItem value="no_fault_found">No Fault Found</SelectItem>
                  <SelectItem value="duplicate">Duplicate</SelectItem>
                  <SelectItem value="not_reproducible">Not Reproducible</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResolve(false)}>Cancel</Button>
            <Button onClick={handleResolve}>Resolve</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hold Dialog */}
      <Dialog open={showHold} onOpenChange={setShowHold}>
        <DialogContent>
          <DialogHeader><DialogTitle>Put On Hold</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs">Reason</Label>
            <Textarea value={holdReason} onChange={e => setHoldReason(e.target.value)} className="text-sm" placeholder="Why is this request on hold?" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowHold(false)}>Cancel</Button>
            <Button onClick={handleToggleHold} disabled={!holdReason.trim()}>Confirm Hold</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Time Entry Dialog */}
      <Dialog open={showTimeEntry} onOpenChange={setShowTimeEntry}>
        <DialogContent>
          <DialogHeader><DialogTitle>Log Time</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Minutes</Label>
              <Input type="number" value={timeMinutes} onChange={e => setTimeMinutes(e.target.value)} className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Input value={timeDescription} onChange={e => setTimeDescription(e.target.value)} className="h-9 text-sm" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTimeEntry(false)}>Cancel</Button>
            <Button onClick={handleLogTime} disabled={!timeMinutes}>Log Time</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
