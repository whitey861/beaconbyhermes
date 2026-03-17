import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Clock, MessageSquare, Send, Star, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow, format } from "date-fns";

const PRIORITY_COLOURS: Record<string, string> = {
  critical: "#EF4444", high: "#F59E0B", medium: "#3B82F6", low: "#6B7280",
};

export default function RequestDetailPage() {
  const { requestId } = useParams<{ requestId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [request, setRequest] = useState<any>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [csatRating, setCsatRating] = useState(0);
  const [csatComment, setCsatComment] = useState("");
  const [showCsat, setShowCsat] = useState(false);

  const fetchData = async () => {
    if (!requestId) return;

    const { data } = await supabase
      .from("requests")
      .select(`
        *, 
        workflow_statuses(name, colour, is_resolved, is_closed),
        workspaces(slug, name, short_name, colour),
        catalogue_services(name),
        profiles!requests_requester_id_fkey(full_name)
      `)
      .eq("id", requestId)
      .single();
    if (data) {
      setRequest(data);
      if ((data as any).workflow_statuses?.is_resolved && !(data as any).csat_rating) {
        setShowCsat(true);
      }
    }

    // Notes (non-internal for requester view)
    const { data: notesData } = await supabase
      .from("request_notes")
      .select("id, body, is_internal, created_at, profiles!request_notes_author_id_fkey(full_name)")
      .eq("request_id", requestId)
      .eq("is_internal", false)
      .order("created_at", { ascending: true });
    if (notesData) setNotes(notesData);

    // History
    const { data: histData } = await supabase
      .from("request_history")
      .select("id, change_type, field_name, old_value, new_value, note, created_at, profiles!request_history_changed_by_fkey(full_name)")
      .eq("request_id", requestId)
      .order("created_at", { ascending: true });
    if (histData) setHistory(histData);

    // Approvals
    const { data: appData } = await supabase
      .from("approval_instances")
      .select("id, step_name, status, comments, decided_at, profiles!approval_instances_approver_id_fkey(full_name)")
      .eq("request_id", requestId)
      .order("step_number");
    if (appData) setApprovals(appData);
  };

  useEffect(() => { fetchData(); }, [requestId]);

  const handleAddComment = async () => {
    if (!newComment.trim() || !user || !requestId) return;
    setIsSending(true);
    const { error } = await supabase.from("request_notes").insert({
      request_id: requestId,
      author_id: user.id,
      body: newComment,
      is_internal: false,
    });
    if (error) toast.error(error.message);
    else {
      setNewComment("");
      toast.success("Comment added");
      fetchData();
    }
    setIsSending(false);
  };

  const handleSubmitCsat = async () => {
    if (!csatRating || !requestId) return;
    const { error } = await supabase
      .from("requests")
      .update({
        csat_rating: csatRating,
        csat_comment: csatComment || null,
        csat_submitted_at: new Date().toISOString(),
      })
      .eq("id", requestId);
    if (error) toast.error(error.message);
    else {
      toast.success("Thanks for your feedback!");
      setShowCsat(false);
      fetchData();
    }
  };

  const handleCloseRequest = async () => {
    if (!requestId || !request) return;
    // Find closed status
    const { data: closedStatus } = await supabase
      .from("workflow_statuses")
      .select("id")
      .eq("workflow_id", request.workflow_statuses?.workflow_id || "")
      .eq("is_closed", true)
      .single();

    // fallback: just use any closed status in the workspace workflows
    let closedId = closedStatus?.id;
    if (!closedId) {
      const { data: wfs } = await supabase
        .from("request_workflows")
        .select("id")
        .eq("workspace_id", request.workspace_id);
      if (wfs) {
        for (const wf of wfs) {
          const { data: cs } = await supabase
            .from("workflow_statuses")
            .select("id")
            .eq("workflow_id", wf.id)
            .eq("is_closed", true)
            .limit(1)
            .single();
          if (cs) { closedId = cs.id; break; }
        }
      }
    }

    if (!closedId) { toast.error("Cannot find closed status"); return; }

    await supabase.from("requests").update({
      status_id: closedId,
      closed_at: new Date().toISOString(),
      closure_code: "resolved",
    }).eq("id", requestId);

    toast.success("Request closed");
    setShowCsat(true);
    fetchData();
  };

  if (!request) return null;

  const ws = request.workspaces as any;
  const status = request.workflow_statuses as any;
  const isResolved = status?.is_resolved;
  const isClosed = status?.is_closed;

  return (
    <div className="max-w-3xl mx-auto space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-start gap-2 md:gap-3">
        <Button variant="ghost" size="icon" className="h-8 w-8 md:h-10 md:w-10" onClick={() => navigate("/my-requests")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 md:gap-2 flex-wrap">
            <Badge variant="secondary" className="font-mono text-2xs md:text-xs" style={{ color: ws?.colour, backgroundColor: `${ws?.colour}12` }}>
              {request.request_number}
            </Badge>
            {status && (
              <Badge variant="outline" className="text-2xs" style={{ color: status.colour, borderColor: `${status.colour}40` }}>
                {status.name}
              </Badge>
            )}
            <Badge variant="secondary" className="text-2xs capitalize" style={{ color: PRIORITY_COLOURS[request.priority] }}>
              {request.priority}
            </Badge>
          </div>
          <h1 className="text-base md:text-lg font-semibold mt-1">{request.title}</h1>
          <p className="text-2xs md:text-xs text-muted-foreground mt-0.5">
            {ws?.name} · Created {request.created_at && format(new Date(request.created_at), "d MMM yyyy 'at' HH:mm")}
          </p>
        </div>
      </div>

      {/* SLA info */}
      {(request.response_due_at || request.resolution_due_at) && (
        <div className="flex flex-col md:flex-row gap-2 md:gap-4 text-xs">
          {request.response_due_at && (
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3 text-muted-foreground" />
              <span className={request.sla_response_breached ? "text-destructive font-medium" : "text-muted-foreground"}>
                Response {request.first_responded_at ? "met" : `due ${format(new Date(request.response_due_at), "d MMM HH:mm")}`}
                {request.sla_response_breached && " (breached)"}
              </span>
            </div>
          )}
          {request.resolution_due_at && (
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3 text-muted-foreground" />
              <span className={request.sla_resolution_breached ? "text-destructive font-medium" : "text-muted-foreground"}>
                Resolution due {format(new Date(request.resolution_due_at), "d MMM HH:mm")}
                {request.sla_resolution_breached && " (breached)"}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Description */}
      <Card>
        <CardContent className="p-4">
          <p className="text-sm whitespace-pre-wrap">{request.description}</p>
        </CardContent>
      </Card>

      {/* Custom fields */}
      {request.custom_fields && Object.keys(request.custom_fields).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Additional Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(request.custom_fields).map(([key, val]) => (
              <div key={key} className="flex gap-2 text-sm">
                <span className="text-muted-foreground min-w-[120px] text-xs">{key}:</span>
                <span>{String(val)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Approvals */}
      {approvals.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Approval Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {approvals.map(a => (
              <div key={a.id} className="flex items-center gap-2 text-sm">
                {a.status === "approved" && <CheckCircle2 className="h-4 w-4 text-accent" />}
                {a.status === "rejected" && <AlertCircle className="h-4 w-4 text-destructive" />}
                {a.status === "pending" && <Clock className="h-4 w-4 text-warning" />}
                <span className="font-medium">{(a.profiles as any)?.full_name}</span>
                <Badge variant="outline" className="text-2xs capitalize">{a.status}</Badge>
                {a.comments && <span className="text-xs text-muted-foreground">— {a.comments}</span>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Timeline */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Activity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[...history.map(h => ({ ...h, _type: "history" as const })), ...notes.map(n => ({ ...n, _type: "note" as const }))]
            .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
            .map(item => (
              <div key={item.id} className="flex gap-3 text-sm">
                <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center flex-shrink-0 mt-0.5">
                  {item._type === "note" ? (
                    <MessageSquare className="h-3 w-3 text-muted-foreground" />
                  ) : (
                    <Clock className="h-3 w-3 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  {item._type === "note" ? (
                    <>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{(item.profiles as any)?.full_name}</span>
                        {" · "}
                        {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">{item.body}</p>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{(item.profiles as any)?.full_name}</span>
                      {" "}
                      {item.change_type === "created" && "created this request"}
                      {item.change_type === "status_change" && `changed status from "${item.old_value}" to "${item.new_value}"`}
                      {item.change_type === "assignment" && `assigned to ${item.new_value}`}
                      {item.change_type === "field_change" && `updated ${item.field_name}`}
                      {item.note && ` — ${item.note}`}
                      {" · "}
                      {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                    </p>
                  )}
                </div>
              </div>
            ))}

          {history.length === 0 && notes.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-4">No activity yet</p>
          )}
        </CardContent>
      </Card>

      {/* Add comment */}
      {!isClosed && (
        <Card>
          <CardContent className="p-4">
            <div className="flex gap-2">
              <Textarea
                placeholder="Add a comment..."
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                className="text-sm min-h-[60px] flex-1"
              />
              <Button
                size="icon"
                className="h-10 w-10 flex-shrink-0 self-end"
                onClick={handleAddComment}
                disabled={!newComment.trim() || isSending}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Close / Confirm Resolution */}
      {isResolved && !isClosed && request.requester_id === user?.id && (
        <div className="flex justify-center">
          <Button onClick={handleCloseRequest} variant="outline" className="gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Confirm Resolution & Close
          </Button>
        </div>
      )}

      {/* CSAT */}
      {showCsat && request.requester_id === user?.id && (
        <Card className="border-accent/30 bg-accent/5">
          <CardContent className="p-4 space-y-3">
            <p className="text-sm font-medium">How was your experience?</p>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map(s => (
                <button
                  key={s}
                  onClick={() => setCsatRating(s)}
                  className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
                >
                  <Star
                    className={`h-7 w-7 md:h-6 md:w-6 transition-colors ${s <= csatRating ? "text-yellow-400 fill-yellow-400" : "text-muted-foreground/30"}`}
                  />
                </button>
              ))}
            </div>
            <Textarea
              placeholder="Optional feedback..."
              value={csatComment}
              onChange={e => setCsatComment(e.target.value)}
              className="text-sm min-h-[60px]"
            />
            <Button onClick={handleSubmitCsat} disabled={!csatRating} size="sm" className="w-full md:w-auto">
              Submit Feedback
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
