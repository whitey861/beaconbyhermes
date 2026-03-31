import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { FileText, Download, Calendar, MessageSquare, Scale, AlertTriangle } from "lucide-react";

const STATUS_LABELS: Record<string, string> = {
  intake: "Intake", active: "Active", pending_external: "Pending External",
  pending_client: "Pending Client", under_review: "Under Review",
  resolved: "Resolved", closed: "Closed", exported: "Archived",
};

const TYPE_LABELS: Record<string, string> = {
  contract: "Contract", legal_advice: "Legal Advice", employment: "Employment",
  planning: "Planning", foi_gipa: "FOI/GIPA", litigation: "Litigation",
  compliance: "Compliance", property: "Property", insurance: "Insurance",
  procurement: "Procurement", governance: "Governance", other: "Other",
};

export default function ExternalMatterViewPage() {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [access, setAccess] = useState<any>(null);
  const [matter, setMatter] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [commentBody, setCommentBody] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  useEffect(() => {
    if (token) loadExternalView();
  }, [token]);

  const loadExternalView = async () => {
    if (!token) return;
    setLoading(true);

    try {
      // Call edge function to validate token and get matter data
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/external-matter-view`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        }
      );

      const data = await response.json();

      if (!response.ok || data.error) {
        setError(data.error || "This link has expired or is no longer valid.");
        setLoading(false);
        return;
      }

      setAccess(data.access);
      setMatter(data.matter);
      setDocuments(data.documents || []);
      setNotes(data.notes || []);
      setMilestones(data.milestones || []);
    } catch {
      setError("Unable to load matter. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  const handleAddComment = async () => {
    if (!commentBody.trim() || !access || !matter) return;
    setSendingComment(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/external-matter-view`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            action: "add_comment",
            comment: commentBody.trim(),
          }),
        }
      );

      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error);

      toast.success("Comment added");
      setCommentBody("");
      loadExternalView();
    } catch (err: any) {
      toast.error(err.message || "Failed to add comment");
    } finally {
      setSendingComment(false);
    }
  };

  const handleDownload = async (doc: any) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/external-matter-view`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            action: "download_document",
            document_id: doc.id,
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Download failed");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.file_name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error(err.message || "Download failed");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-8 text-center space-y-4">
            <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto" />
            <h1 className="text-lg font-semibold">Link Unavailable</h1>
            <p className="text-sm text-muted-foreground">
              {error}
            </p>
            <p className="text-xs text-muted-foreground">
              Contact the PMHC Legal Services team for a new link.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const expiresDate = access?.external_token_expires_at
    ? new Date(access.external_token_expires_at).toLocaleDateString("en-AU", {
        day: "numeric", month: "long", year: "numeric",
      })
    : null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-[#0F2D54] text-white px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="8" cy="24" r="3" fill="#00A651"/>
              <path d="M12 20a8 8 0 0 0 0-11.31" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
              <path d="M16.5 24.5a16 16 0 0 0 0-22.63" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.7"/>
            </svg>
            <div>
              <p className="text-sm font-bold tracking-wide">Beacon Legal Services</p>
              <p className="text-xs text-white/60">Port Macquarie-Hastings Council</p>
            </div>
          </div>
          <div className="mt-3 text-xs text-white/70 bg-white/10 rounded px-3 py-2">
            You are viewing this matter as an external party.
            {expiresDate && <> This link expires {expiresDate}.</>}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        {/* Matter header */}
        <div>
          <p className="text-sm font-mono text-muted-foreground">{matter.matter_number}</p>
          <h1 className="text-xl font-semibold mt-1">{matter.title}</h1>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <Badge variant="outline">{TYPE_LABELS[matter.matter_type] || matter.matter_type}</Badge>
            <Badge variant="outline">{STATUS_LABELS[matter.status] || matter.status}</Badge>
            <span className="text-sm text-muted-foreground">Assigned: {matter.assigned_officer_name || "—"}</span>
          </div>
        </div>

        {matter.description && (
          <Card>
            <CardContent className="py-4">
              <p className="text-sm whitespace-pre-wrap">{matter.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Documents */}
        {access.can_view_documents && documents.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText className="h-4 w-4" /> Documents
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {documents.map(doc => (
                <div key={doc.id} className="flex items-center gap-3 p-3 rounded-lg border">
                  <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{doc.title}</p>
                    <p className="text-xs text-muted-foreground">{doc.file_name}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleDownload(doc)}>
                    <Download className="h-3.5 w-3.5 mr-1" /> Download
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Notes (external only) */}
        {notes.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <MessageSquare className="h-4 w-4" /> Notes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {notes.map(note => (
                <div key={note.id} className="p-3 rounded-lg border">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium">
                      {note.author_name || note.author_external_name || "Legal Team"}
                    </span>
                    <span className="text-xs text-muted-foreground ml-auto">
                      {new Date(note.created_at).toLocaleDateString("en-AU", {
                        day: "numeric", month: "short", year: "numeric",
                        hour: "2-digit", minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{note.body}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Comment form */}
        {access.can_add_notes && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Add Comment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={commentBody}
                onChange={e => setCommentBody(e.target.value)}
                placeholder="Type your comment..."
                rows={3}
              />
              <div className="flex justify-end">
                <Button size="sm" onClick={handleAddComment} disabled={sendingComment || !commentBody.trim()}>
                  {sendingComment ? "Sending..." : "Submit Comment"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Milestones */}
        {milestones.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Calendar className="h-4 w-4" /> Milestones
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {milestones.map(ms => (
                <div key={ms.id} className="flex items-center gap-3 p-2 rounded border">
                  <Calendar className={`h-4 w-4 ${ms.completed_date ? "text-green-500" : "text-muted-foreground"}`} />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{ms.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Due: {new Date(ms.due_date).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}
                      {ms.completed_date && ` — Completed ${new Date(ms.completed_date).toLocaleDateString("en-AU")}`}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <Separator />
        <p className="text-xs text-muted-foreground text-center">
          Beacon Legal Services — Port Macquarie-Hastings Council<br />
          This is a secure, view-only portal. Some details may be restricted to the legal team.
        </p>
      </div>
    </div>
  );
}
