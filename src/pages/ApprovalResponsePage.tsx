import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { CheckCircle2, XCircle, Clock, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function ApprovalResponsePage() {
  const { approvalId } = useParams<{ approvalId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [approval, setApproval] = useState<any>(null);
  const [request, setRequest] = useState<any>(null);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [comments, setComments] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!approvalId) return;

    supabase
      .from("approval_instances")
      .select(`
        *,
        profiles!approval_instances_approver_id_fkey(full_name, email)
      `)
      .eq("id", approvalId)
      .single()
      .then(({ data }) => {
        if (data) {
          setApproval(data);
          supabase
            .from("requests")
            .select(`
              *,
              workspaces(name, short_name, colour),
              catalogue_services(name),
              profiles!requests_requester_id_fkey(full_name, email, job_title)
            `)
            .eq("id", (data as any).request_id)
            .single()
            .then(({ data: reqData }) => {
              if (reqData) setRequest(reqData);
            });
        }
      });
  }, [approvalId]);

  const handleDecision = async (decision: "approved" | "rejected") => {
    if (decision === "rejected" && !comments.trim()) {
      toast.error("Please provide a reason for rejection");
      return;
    }

    setIsProcessing(true);
    const { error } = await supabase
      .from("approval_instances")
      .update({
        status: decision,
        comments: comments || null,
        decided_at: new Date().toISOString(),
      })
      .eq("id", approvalId!);

    if (error) {
      toast.error(error.message);
      setIsProcessing(false);
      return;
    }

    // Update request approval status
    if (request) {
      await supabase
        .from("requests")
        .update({ approval_status: decision })
        .eq("id", request.id);

      // Add history
      await supabase.from("request_history").insert({
        request_id: request.id,
        changed_by: user!.id,
        change_type: decision,
        note: comments || `Request ${decision}`,
      });
    }

    toast.success(`Request ${decision}`);
    setShowApproveDialog(false);
    setShowRejectDialog(false);
    setIsProcessing(false);

    // Re-fetch
    const { data } = await supabase
      .from("approval_instances")
      .select("*, profiles!approval_instances_approver_id_fkey(full_name, email)")
      .eq("id", approvalId!)
      .single();
    if (data) setApproval(data);
  };

  if (!approval || !request) return null;

  const ws = request.workspaces as any;
  const requester = request.profiles as any;
  const alreadyDecided = approval.status !== "pending";

  return (
    <div className="max-w-2xl mx-auto space-y-4 md:space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="h-8 w-8 md:h-10 md:w-10" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-base md:text-lg font-semibold">Approval Request</h1>
          <p className="text-2xs md:text-xs text-muted-foreground">{approval.step_name || "Approval step"}</p>
        </div>
      </div>

      {alreadyDecided && (
        <div className={`rounded-lg p-3 md:p-4 flex items-center gap-3 border ${
          approval.status === "approved" ? "bg-accent/10 border-accent/30" : "bg-destructive/10 border-destructive/30"
        }`}>
          {approval.status === "approved" ? (
            <CheckCircle2 className="h-5 w-5 text-accent flex-shrink-0" />
          ) : (
            <XCircle className="h-5 w-5 text-destructive flex-shrink-0" />
          )}
          <div>
            <p className="text-sm font-medium capitalize">{approval.status}</p>
            {approval.decided_at && (
              <p className="text-xs text-muted-foreground">
                Decided on {format(new Date(approval.decided_at), "d MMM yyyy 'at' HH:mm")}
              </p>
            )}
            {approval.comments && <p className="text-xs mt-1">{approval.comments}</p>}
          </div>
        </div>
      )}

      {/* Request Summary */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="font-mono text-2xs md:text-xs" style={{ color: ws?.colour, backgroundColor: `${ws?.colour}12` }}>
              {request.request_number}
            </Badge>
            <Badge variant="secondary" className="text-2xs">{ws?.short_name}</Badge>
          </div>
          <CardTitle className="text-sm md:text-base mt-2">{request.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-2xs text-muted-foreground">Requester</p>
              <p className="font-medium text-sm">{requester?.full_name}</p>
              {requester?.job_title && <p className="text-xs text-muted-foreground">{requester.job_title}</p>}
            </div>
            <div>
              <p className="text-2xs text-muted-foreground">Service</p>
              <p className="font-medium text-sm">{(request.catalogue_services as any)?.name || "General"}</p>
            </div>
            <div>
              <p className="text-2xs text-muted-foreground">Priority</p>
              <Badge variant="secondary" className="text-2xs capitalize">{request.priority}</Badge>
            </div>
            <div>
              <p className="text-2xs text-muted-foreground">Submitted</p>
              <p className="text-sm">{request.created_at && format(new Date(request.created_at), "d MMM yyyy")}</p>
            </div>
          </div>

          <div>
            <p className="text-2xs text-muted-foreground mb-1">Description</p>
            <p className="text-sm whitespace-pre-wrap bg-muted/30 rounded-md p-3">{request.description}</p>
          </div>

          {request.custom_fields && Object.keys(request.custom_fields).length > 0 && (
            <div>
              <p className="text-2xs text-muted-foreground mb-1">Additional Details</p>
              <div className="space-y-1">
                {Object.entries(request.custom_fields).map(([k, v]) => (
                  <div key={k} className="flex gap-2 text-sm">
                    <span className="text-muted-foreground text-xs">{k}:</span>
                    <span>{String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Action buttons — large on mobile */}
      {!alreadyDecided && approval.approver_id === user?.id && (
        <div className="flex flex-col-reverse md:flex-row gap-3">
          <Button
            variant="outline"
            className="flex-1 gap-2 text-destructive border-destructive/30 hover:bg-destructive/5 h-14 md:h-10 text-base md:text-sm"
            onClick={() => setShowRejectDialog(true)}
          >
            <XCircle className="h-5 w-5 md:h-4 md:w-4" />
            Reject
          </Button>
          <Button
            className="flex-1 gap-2 h-14 md:h-10 text-base md:text-sm"
            onClick={() => setShowApproveDialog(true)}
          >
            <CheckCircle2 className="h-5 w-5 md:h-4 md:w-4" />
            Approve
          </Button>
        </div>
      )}

      {/* Approve Dialog */}
      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Label className="text-xs">Comment (optional)</Label>
            <Textarea
              placeholder="Add a comment..."
              value={comments}
              onChange={e => setComments(e.target.value)}
              className="text-sm"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApproveDialog(false)}>Cancel</Button>
            <Button onClick={() => handleDecision("approved")} disabled={isProcessing}>
              {isProcessing ? "Processing..." : "Confirm Approval"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Label className="text-xs">Reason for rejection <span className="text-destructive">*</span></Label>
            <Textarea
              placeholder="Please provide a reason..."
              value={comments}
              onChange={e => setComments(e.target.value)}
              className="text-sm"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => handleDecision("rejected")}
              disabled={isProcessing || !comments.trim()}
            >
              {isProcessing ? "Processing..." : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
