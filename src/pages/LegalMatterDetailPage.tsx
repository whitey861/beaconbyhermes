import { useEffect, useState } from "react";
import { AccessManagementPanel } from "@/components/legal/AccessManagementPanel";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";
import {
  ArrowLeft, FileText, MessageSquare, Users, Calendar, Scale, Plus,
  Upload, Download, Trash2, CheckCircle2, AlertTriangle, Clock, Mail,
  Briefcase, Shield, ExternalLink, Copy, ChevronDown,
} from "lucide-react";
import { StatusPill, toneFromStatusName } from "@/components/atoms/StatusPill";

const LEGAL = "#1E3A8A";
const LEGAL_50 = "#EEF1FA";

const FILE_ICON_COLOUR = (mime?: string, name?: string) => {
  const n = (name || "").toLowerCase();
  if (mime?.includes("pdf") || n.endsWith(".pdf")) return "#DC2626";
  if (n.match(/\.docx?$/)) return "#2563EB";
  if (n.match(/\.xlsx?$/)) return "#059669";
  if (n.match(/\.(png|jpe?g|gif|webp)$/)) return "#8B5CF6";
  return "#6B7280";
};

function initials(name?: string) {
  if (!name) return "?";
  return name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase();
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  intake: { label: "Intake", color: "#6B7280" },
  active: { label: "Active", color: "#3B82F6" },
  pending_external: { label: "Pending External", color: "#F59E0B" },
  pending_client: { label: "Pending Client", color: "#F59E0B" },
  under_review: { label: "Under Review", color: "#8B5CF6" },
  resolved: { label: "Resolved", color: "#10B981" },
  closed: { label: "Closed", color: "#6B7280" },
  exported: { label: "In TRIM", color: "#059669" },
};

const TYPE_LABELS: Record<string, string> = {
  contract: "Contract", legal_advice: "Legal Advice", employment: "Employment",
  planning: "Planning", foi_gipa: "FOI/GIPA", litigation: "Litigation",
  compliance: "Compliance", property: "Property", insurance: "Insurance",
  procurement: "Procurement", governance: "Governance", other: "Other",
};

const DOC_TYPE_LABELS: Record<string, string> = {
  contract_draft: "Contract Draft", contract_final: "Contract Final",
  correspondence: "Correspondence", advice: "Advice", court_document: "Court Document",
  evidence: "Evidence", email: "Email", minutes: "Minutes", policy: "Policy",
  report: "Report", invoice: "Invoice", other: "Other",
};

const NOTE_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  general: { label: "Note", color: "#3B82F6" },
  advice: { label: "Advice", color: "#8B5CF6" },
  file_note: { label: "File Note", color: "#059669" },
  attendance_note: { label: "Attendance Note", color: "#D97706" },
  decision: { label: "Decision", color: "#DC2626" },
  status_change: { label: "Status Change", color: "#6B7280" },
  document_added: { label: "Document Added", color: "#6B7280" },
  email_received: { label: "Email", color: "#6B7280" },
  system: { label: "System", color: "#9CA3AF" },
};

const PARTY_ROLES: Record<string, string> = {
  counterparty: "Counterparty", respondent: "Respondent",
  external_counsel: "External Counsel", barrister: "Barrister",
  mediator: "Mediator", insurer: "Insurer", other_council: "Other Council",
  state_agency: "State Agency", other: "Other",
};

const OUTCOME_LABELS: Record<string, string> = {
  advice_provided: "Advice Provided", contract_executed: "Contract Executed",
  contract_declined: "Contract Declined", resolved_negotiation: "Resolved — Negotiation",
  resolved_litigation: "Resolved — Litigation", foi_released: "FOI Released",
  foi_refused: "FOI Refused", foi_partial: "FOI Partial Release",
  no_action_required: "No Action Required", referred_external: "Referred External",
  withdrawn: "Withdrawn", other: "Other",
};

export default function LegalMatterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentWorkspaceId } = useWorkspace();

  const [matter, setMatter] = useState<any>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [parties, setParties] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [routingRules, setRoutingRules] = useState<any[]>([]);
  const [accessList, setAccessList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Note composer
  const [noteBody, setNoteBody] = useState("");
  const [noteType, setNoteType] = useState("general");
  const [noteIsInternal, setNoteIsInternal] = useState(true);
  const [noteIsPrivileged, setNoteIsPrivileged] = useState(false);
  const [sendingNote, setSendingNote] = useState(false);

  // Dialogs
  const [showAddDoc, setShowAddDoc] = useState(false);
  const [showAddParty, setShowAddParty] = useState(false);
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [showStatusChange, setShowStatusChange] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [closeOutcome, setCloseOutcome] = useState("advice_provided");
  const [closeSummary, setCloseSummary] = useState("");

  // Add document form
  const [docTitle, setDocTitle] = useState("");
  const [docType, setDocType] = useState("other");
  const [docPrivileged, setDocPrivileged] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Add party form
  const [partyRole, setPartyRole] = useState("counterparty");
  const [partyName, setPartyName] = useState("");
  const [partyOrg, setPartyOrg] = useState("");
  const [partyEmail, setPartyEmail] = useState("");
  const [partyPhone, setPartyPhone] = useState("");
  const [partyNotes, setPartyNotes] = useState("");

  // Add milestone form
  const [msTitle, setMsTitle] = useState("");
  const [msDueDate, setMsDueDate] = useState("");
  const [msStatutory, setMsStatutory] = useState(false);
  const [msNotes, setMsNotes] = useState("");

  // Add routing pattern
  const [newPattern, setNewPattern] = useState("");

  useEffect(() => { if (id) loadMatter(); }, [id]);

  const loadMatter = async () => {
    if (!id) return;
    setLoading(true);
    const [matterRes, notesRes, docsRes, partiesRes, msRes, routeRes, accessRes] = await Promise.all([
      supabase.from("legal_matters").select(`
        *, assigned_to:assigned_to_id(id, full_name, email, avatar_url),
        requesting_dept:requesting_department_id(name),
        requesting_contact:requesting_contact_id(id, full_name, email),
        source_request:source_request_id(id, request_number, title, status_id, workflow_statuses:status_id(name, colour))
      `).eq("id", id).single(),
      supabase.from("legal_matter_notes").select("*, author:author_id(full_name, avatar_url)").eq("matter_id", id).order("created_at", { ascending: true }),
      supabase.from("legal_matter_documents").select("*, uploader:uploaded_by(full_name)").eq("matter_id", id).order("created_at", { ascending: false }),
      supabase.from("legal_matter_parties").select("*").eq("matter_id", id).order("created_at"),
      supabase.from("legal_matter_milestones").select("*").eq("matter_id", id).order("due_date"),
      supabase.from("legal_email_routing").select("*").eq("matter_id", id),
      supabase.from("legal_matter_access").select("*, profile:profile_id(full_name, email, avatar_url)").eq("matter_id", id),
    ]);

    setMatter(matterRes.data);
    setNotes(notesRes.data || []);
    setDocuments(docsRes.data || []);
    setParties(partiesRes.data || []);
    setMilestones(msRes.data || []);
    setRoutingRules(routeRes.data || []);
    setAccessList(accessRes.data || []);
    setLoading(false);
  };

  const handleAddNote = async () => {
    if (!noteBody.trim() || !id || !user) return;
    setSendingNote(true);
    await supabase.from("legal_matter_notes").insert({
      matter_id: id, author_id: user.id, body: noteBody.trim(),
      note_type: noteType, is_internal: noteIsInternal, is_privileged: noteIsPrivileged,
    } as any);
    setNoteBody(""); setNoteType("general"); setNoteIsPrivileged(false);
    setSendingNote(false);
    loadMatter();
    toast.success("Note added");
  };

  const handleUploadDoc = async () => {
    if (!docFile || !docTitle.trim() || !id || !user) return;
    setUploadingDoc(true);
    const path = `${id}/${Date.now()}_${docFile.name}`;
    const { error: uploadErr } = await supabase.storage.from("legal-documents").upload(path, docFile);
    if (uploadErr) { toast.error("Upload failed"); setUploadingDoc(false); return; }

    await supabase.from("legal_matter_documents").insert({
      matter_id: id, title: docTitle.trim(), document_type: docType,
      file_name: docFile.name, file_size: docFile.size, mime_type: docFile.type,
      storage_path: path, is_privileged: docPrivileged, uploaded_by: user.id,
    } as any);

    await supabase.from("legal_matter_notes").insert({
      matter_id: id, author_id: user.id, body: `Document added: ${docTitle.trim()}`,
      note_type: "document_added", is_internal: true,
    } as any);

    setShowAddDoc(false); setDocTitle(""); setDocFile(null); setDocPrivileged(false);
    setUploadingDoc(false);
    loadMatter();
    toast.success("Document uploaded");
  };

  const handleAddParty = async () => {
    if (!partyName.trim() || !id) return;
    await supabase.from("legal_matter_parties").insert({
      matter_id: id, party_role: partyRole, name: partyName.trim(),
      organisation: partyOrg || null, email: partyEmail || null,
      phone: partyPhone || null, notes: partyNotes || null,
    } as any);
    setShowAddParty(false); setPartyName(""); setPartyOrg(""); setPartyEmail(""); setPartyPhone(""); setPartyNotes("");
    loadMatter();
    toast.success("Party added");
  };

  const handleAddMilestone = async () => {
    if (!msTitle.trim() || !msDueDate || !id || !user) return;
    await supabase.from("legal_matter_milestones").insert({
      matter_id: id, title: msTitle.trim(), due_date: msDueDate,
      is_statutory: msStatutory, notes: msNotes || null, created_by: user.id,
    } as any);
    setShowAddMilestone(false); setMsTitle(""); setMsDueDate(""); setMsStatutory(false); setMsNotes("");
    loadMatter();
    toast.success("Milestone added");
  };

  const handleCompleteMilestone = async (msId: string) => {
    await supabase.from("legal_matter_milestones").update({ completed_date: new Date().toISOString().slice(0, 10) } as any).eq("id", msId);
    loadMatter();
  };

  const handleStatusChange = async () => {
    if (!newStatus || !id || !user) return;
    const old = matter.status;
    await supabase.from("legal_matters").update({ status: newStatus } as any).eq("id", id);
    await supabase.from("legal_matter_notes").insert({
      matter_id: id, author_id: user.id,
      body: `Status changed from ${STATUS_LABELS[old]?.label || old} to ${STATUS_LABELS[newStatus]?.label || newStatus}`,
      note_type: "status_change", is_internal: true,
    } as any);
    setShowStatusChange(false);
    loadMatter();
    toast.success("Status updated");
  };

  const handleCloseMatter = async () => {
    if (!id || !user) return;
    await supabase.from("legal_matters").update({
      status: "closed", outcome: closeOutcome, outcome_summary: closeSummary || null,
      actual_completion_date: new Date().toISOString().slice(0, 10),
    } as any).eq("id", id);
    await supabase.from("legal_matter_notes").insert({
      matter_id: id, author_id: user.id,
      body: `Matter closed. Outcome: ${OUTCOME_LABELS[closeOutcome] || closeOutcome}. ${closeSummary || ""}`,
      note_type: "status_change", is_internal: true,
    } as any);
    setShowCloseDialog(false);
    loadMatter();
    toast.success("Matter closed");
  };

  const handleAddRoutingPattern = async () => {
    if (!newPattern.trim() || !id) return;
    await supabase.from("legal_email_routing").insert({
      matter_id: id, subject_pattern: newPattern.trim(),
    } as any);
    setNewPattern("");
    loadMatter();
    toast.success("Routing pattern added");
  };

  const handleDownloadDoc = async (doc: any) => {
    const { data } = await supabase.storage.from("legal-documents").download(doc.storage_path);
    if (data) {
      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url; a.download = doc.file_name; a.click();
      URL.revokeObjectURL(url);
    }
  };

  if (loading) return <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-24 animate-pulse bg-muted rounded-lg" />)}</div>;
  if (!matter) return <p className="text-muted-foreground">Matter not found.</p>;

  const statusInfo = STATUS_LABELS[matter.status] || STATUS_LABELS.intake;

  return (
    <div data-ws="legal" className="max-w-6xl mx-auto px-6 py-6 space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-3 flex-wrap">
          <Button variant="ghost" size="icon" onClick={() => navigate("/agent/matters")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <span style={{
            fontFamily: "ui-monospace, SFMono-Regular, monospace",
            fontSize: 14, fontWeight: 600,
            color: LEGAL, background: LEGAL_50,
            padding: "4px 12px", borderRadius: 8,
          }}>{matter.matter_number}</span>
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { navigator.clipboard.writeText(matter.matter_number); toast.success("Copied"); }}>
            <Copy className="h-3 w-3" />
          </Button>
          <h1 className="font-display flex-1 min-w-0 truncate" style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)" }}>
            {matter.title}
          </h1>
        </div>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <StatusPill label={statusInfo.label} tone={toneFromStatusName(matter.status)} />
            <span style={{ fontSize: 11, color: "var(--text-2)", background: "var(--surface-3)", padding: "2px 8px", borderRadius: 5 }}>
              {TYPE_LABELS[matter.matter_type] || matter.matter_type}
            </span>
            <span style={{ fontSize: 11, color: "var(--text-2)", background: "var(--surface-3)", padding: "2px 8px", borderRadius: 5, textTransform: "capitalize" }}>
              {matter.priority}
            </span>
            {matter.is_confidential && (
              <span style={{ fontSize: 11, color: "var(--text-2)", background: "var(--surface-3)", padding: "2px 8px", borderRadius: 999 }} className="inline-flex items-center gap-1">
                <Shield size={11} /> Confidential
              </span>
            )}
            {matter.is_privileged && (
              <span style={{ fontSize: 11, fontWeight: 600, color: "#92400E", background: "#FEF3C7", padding: "2px 8px", borderRadius: 999 }} className="inline-flex items-center gap-1">
                ⚖ Privileged
              </span>
            )}
          </div>
          <div className="flex gap-2 flex-shrink-0">
            {!["closed", "exported"].includes(matter.status) && (
              <>
                <Button variant="outline" size="sm" onClick={() => setShowStatusChange(true)}>Change Status</Button>
                <Button variant="outline" size="sm" onClick={() => setShowCloseDialog(true)}>Close Matter</Button>
              </>
            )}
            {(matter.status === "closed" || matter.status === "exported") && (
              <Button size="sm" style={{ backgroundColor: LEGAL, color: "#fff" }} className="hover:opacity-90">
                <Download className="h-3.5 w-3.5 mr-1" /> Export to TRIM
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
        {/* Left: Tabs */}
        <Tabs defaultValue="overview" className="min-w-0">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="documents">Documents ({documents.length})</TabsTrigger>
            <TabsTrigger value="emails">Emails</TabsTrigger>
            <TabsTrigger value="notes">Notes ({notes.length})</TabsTrigger>
            <TabsTrigger value="parties">Parties ({parties.length})</TabsTrigger>
            <TabsTrigger value="milestones">Milestones ({milestones.length})</TabsTrigger>
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview" className="space-y-4">
            {matter.description && (
              <Card><CardContent className="py-4"><p className="text-sm whitespace-pre-wrap">{matter.description}</p></CardContent></Card>
            )}
            {(matter.status === "resolved" || matter.status === "closed" || matter.status === "exported") && matter.outcome && (
              <Card className="border-l-4 border-l-green-500">
                <CardContent className="py-4">
                  <p className="text-sm font-medium">Outcome: {OUTCOME_LABELS[matter.outcome] || matter.outcome}</p>
                  {matter.outcome_summary && <p className="text-sm text-muted-foreground mt-1">{matter.outcome_summary}</p>}
                </CardContent>
              </Card>
            )}
            {matter.source_request && (
              <Card className="border-l-4" style={{ borderLeftColor: "#1E3A8A" }}>
                <CardContent className="py-3 flex items-center gap-3">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{matter.source_request.request_number} — {matter.source_request.title}</p>
                    <Badge className="text-2xs mt-1" style={{ backgroundColor: `${matter.source_request.workflow_statuses?.colour}20`, color: matter.source_request.workflow_statuses?.colour }}>
                      {matter.source_request.workflow_statuses?.name}
                    </Badge>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => navigate(`/agent/requests/${matter.source_request.id}`)}>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Documents */}
          <TabsContent value="documents" className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setShowAddDoc(true)}>
                <Upload className="h-4 w-4 mr-1" /> Add Document
              </Button>
            </div>
            {documents.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No documents yet.</p>
            ) : (
              <div className="space-y-2">
                {documents.filter(d => d.is_current_version).map(doc => (
                  <div
                    key={doc.id}
                    className="flex items-center gap-3 p-3 rounded-lg border"
                    style={doc.is_privileged ? {
                      background: "#FEF9E7",
                      borderColor: "hsl(var(--border))",
                      borderLeft: "2px solid #D97706",
                    } : { borderColor: "hsl(var(--border))" }}
                  >
                    <FileText size={16} style={{ color: FILE_ICON_COLOUR(doc.mime_type, doc.file_name), flexShrink: 0 }} />
                    <div className="flex-1 min-w-0">
                      <p className="truncate" style={{ fontSize: 13, fontWeight: 500, color: "var(--text)" }}>{doc.title}</p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span style={{ fontSize: 10, color: "var(--text-3)", background: "var(--surface-3)", padding: "1px 6px", borderRadius: 4 }}>
                          {DOC_TYPE_LABELS[doc.document_type] || doc.document_type}
                        </span>
                        <span style={{ fontSize: 10, color: "var(--text-3)", background: "var(--surface-3)", padding: "1px 6px", borderRadius: 4 }}>v{doc.version}</span>
                        {doc.is_privileged && <span style={{ color: "#D97706", fontSize: 12 }}>⚖</span>}
                        <span style={{ fontSize: 11, color: "var(--text-3)" }}>{doc.uploader?.full_name}</span>
                        <span style={{ fontSize: 11, color: "var(--text-3)" }}>· {new Date(doc.created_at).toLocaleDateString("en-AU")}</span>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" style={{ height: 30, borderRadius: 7 }} onClick={() => handleDownloadDoc(doc)}>
                      <Download className="h-3.5 w-3.5 mr-1" /> Download
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Emails */}
          <TabsContent value="emails" className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Mail className="h-4 w-4" /> Email Routing Patterns
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-xs text-muted-foreground">Incoming emails with these patterns in the subject line will automatically attach to this matter.</p>
                <div className="flex flex-wrap gap-1">
                  {routingRules.map(r => (
                    <Badge key={r.id} variant="secondary" className="text-xs">{r.subject_pattern}</Badge>
                  ))}
                </div>
                <div className="flex gap-2 mt-2">
                  <Input value={newPattern} onChange={e => setNewPattern(e.target.value)} placeholder="Add subject keyword..." className="h-8 text-sm" />
                  <Button size="sm" variant="outline" onClick={handleAddRoutingPattern} disabled={!newPattern.trim()}>Add</Button>
                </div>
              </CardContent>
            </Card>
            {/* Email documents */}
            {documents.filter(d => d.document_type === "email").length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No emails attached yet.</p>
            ) : (
              <div className="space-y-2">
                {documents.filter(d => d.document_type === "email").map(doc => (
                  <div key={doc.id} className="p-3 rounded-lg border">
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">{doc.email_subject || doc.title}</span>
                    </div>
                    <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                      {doc.email_from && <span>From: {doc.email_from}</span>}
                      {doc.email_date && <span>{new Date(doc.email_date).toLocaleDateString("en-AU")}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Notes */}
          <TabsContent value="notes" className="space-y-4">
            <div className="relative pl-6">
              <div style={{ position: "absolute", left: 11, top: 4, bottom: 4, width: 1, background: "hsl(var(--border))" }} />
              <div className="space-y-3">
                {notes.map(note => {
                  const nt = NOTE_TYPE_LABELS[note.note_type] || NOTE_TYPE_LABELS.general;
                  const isSystem = ["status_change", "document_added", "email_received", "system"].includes(note.note_type);
                  let bg = "var(--surface)";
                  let borderLeft = "transparent";
                  if (note.note_type === "file_note") { bg = "#F0F7FF"; borderLeft = "#2563EB"; }
                  else if (note.note_type === "attendance_note") { bg = "#F0FFF4"; borderLeft = "#059669"; }
                  else if (note.note_type === "decision") { bg = LEGAL_50; borderLeft = LEGAL; }
                  if (isSystem) { bg = "var(--surface-2)"; borderLeft = "transparent"; }
                  return (
                    <div key={note.id} className="relative">
                      <span style={{
                        position: "absolute", left: -19, top: 14, width: 9, height: 9, borderRadius: 999,
                        background: borderLeft !== "transparent" ? borderLeft : "var(--text-4)",
                        boxShadow: "0 0 0 3px var(--surface)",
                      }} />
                      <div style={{
                        background: bg,
                        border: "1px solid hsl(var(--border))",
                        borderLeft: borderLeft !== "transparent" ? `3px solid ${borderLeft}` : "1px solid hsl(var(--border))",
                        borderRadius: 10, padding: 12,
                      }}>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Avatar className="h-5 w-5">
                            <AvatarFallback className="text-2xs">{note.author?.full_name?.charAt(0) || note.author_external_name?.charAt(0) || "?"}</AvatarFallback>
                          </Avatar>
                          <span style={{ fontSize: 12, fontWeight: 500, color: "var(--text)" }}>{note.author?.full_name || note.author_external_name || "System"}</span>
                          <span style={{ fontSize: 10, fontWeight: 600, color: nt.color, background: `${nt.color}1A`, padding: "1px 6px", borderRadius: 4 }}>{nt.label}</span>
                          {note.is_privileged && <span style={{ color: "#D97706", fontSize: 12 }}>⚖</span>}
                          {note.is_internal && (
                            <span style={{ fontSize: 10, color: "var(--text-3)", background: "var(--surface-3)", padding: "1px 6px", borderRadius: 999, marginLeft: "auto" }}>
                              Legal only
                            </span>
                          )}
                          <span style={{ fontSize: 10, color: "var(--text-3)", marginLeft: note.is_internal ? 0 : "auto" }}>
                            {new Date(note.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        <p className={`whitespace-pre-wrap ${isSystem ? "italic" : ""}`} style={{ fontSize: 13, color: isSystem ? "var(--text-3)" : "var(--text-2)" }}>{note.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Note composer */}
            <Card>
              <CardContent className="py-3 space-y-3">
                <div className="flex gap-2">
                  <Select value={noteType} onValueChange={setNoteType}>
                    <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">General Note</SelectItem>
                      <SelectItem value="file_note">File Note</SelectItem>
                      <SelectItem value="attendance_note">Attendance Note</SelectItem>
                      <SelectItem value="decision">Decision</SelectItem>
                      <SelectItem value="advice">Advice</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2">
                    <Switch checked={noteIsInternal} onCheckedChange={setNoteIsInternal} id="note-internal" />
                    <Label htmlFor="note-internal" className="text-xs">Internal only</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={noteIsPrivileged} onCheckedChange={setNoteIsPrivileged} id="note-priv" />
                    <Label htmlFor="note-priv" className="text-xs">Privileged</Label>
                  </div>
                </div>
                <Textarea value={noteBody} onChange={e => setNoteBody(e.target.value)} placeholder="Add a note..." rows={3} />
                <div className="flex justify-end">
                  <Button size="sm" onClick={handleAddNote} disabled={sendingNote || !noteBody.trim()}>
                    {sendingNote ? "Saving..." : "Add Note"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Parties */}
          <TabsContent value="parties" className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setShowAddParty(true)}>
                <Plus className="h-4 w-4 mr-1" /> Add Party
              </Button>
            </div>
            {parties.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No parties added.</p>
            ) : (
              <div className="space-y-2">
                {parties.map(p => (
                  <div key={p.id} className="flex items-center gap-3 p-3 rounded-lg border">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{p.name}</span>
                        <Badge variant="outline" className="text-2xs">{PARTY_ROLES[p.party_role] || p.party_role}</Badge>
                      </div>
                      {p.organisation && <p className="text-xs text-muted-foreground">{p.organisation}</p>}
                      <div className="flex gap-3 mt-0.5 text-xs text-muted-foreground">
                        {p.email && <span>{p.email}</span>}
                        {p.phone && <span>{p.phone}</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Milestones */}
          <TabsContent value="milestones" className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setShowAddMilestone(true)}>
                <Plus className="h-4 w-4 mr-1" /> Add Milestone
              </Button>
            </div>
            {matter.statutory_deadline && (() => {
              const dl = new Date(matter.statutory_deadline);
              const overdue = dl < new Date();
              const near = !overdue && (dl.getTime() - Date.now()) < 7 * 86400000;
              const colour = overdue ? "var(--danger)" : near ? "var(--warn)" : "var(--text)";
              return (
                <div style={{
                  background: overdue ? "var(--danger-bg)" : near ? "var(--warn-bg)" : "var(--surface)",
                  border: "1px solid hsl(var(--border))",
                  borderLeft: `3px solid ${colour}`,
                  borderRadius: 10, padding: "14px 16px",
                }}>
                  <div style={{ fontSize: 16, fontWeight: 600, color: "var(--text)" }}>Statutory Deadline</div>
                  <div className="font-display" style={{ fontSize: 18, fontWeight: 600, color: colour, marginTop: 4 }}>
                    {dl.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}
                  </div>
                  {matter.statutory_deadline_type && <p style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{matter.statutory_deadline_type}</p>}
                </div>
              );
            })()}
            {milestones.length === 0 ? (
              <p className="text-sm text-center py-8" style={{ color: "var(--text-3)" }}>No milestones set.</p>
            ) : (
              <div className="relative pl-6">
                <div style={{ position: "absolute", left: 11, top: 4, bottom: 4, width: 1, background: "hsl(var(--border))" }} />
                <div className="space-y-2">
                  {milestones.map(ms => {
                    const isOverdue = !ms.completed_date && new Date(ms.due_date) < new Date();
                    const isNear = !ms.completed_date && !isOverdue && (new Date(ms.due_date).getTime() - Date.now()) < 7 * 86400000;
                    const dot = ms.completed_date ? "var(--ok)" : isOverdue ? "var(--danger)" : isNear ? "var(--warn)" : LEGAL;
                    return (
                      <div key={ms.id} className="relative">
                        <span style={{
                          position: "absolute", left: -19, top: 14, width: 9, height: 9, borderRadius: 999,
                          background: dot, boxShadow: "0 0 0 3px var(--surface)",
                        }} />
                        <div className="flex items-center gap-3 p-3 rounded-lg" style={{ border: "1px solid hsl(var(--border))" }}>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span style={{
                                fontSize: 14, fontWeight: 500,
                                color: ms.completed_date ? "var(--text-3)" : "var(--text)",
                                textDecoration: ms.completed_date ? "line-through" : "none",
                              }}>{ms.title}</span>
                              {ms.is_statutory && <span style={{ fontSize: 10, fontWeight: 600, color: "var(--danger)", background: "var(--danger-bg)", padding: "1px 6px", borderRadius: 4 }}>Statutory</span>}
                            </div>
                            <p style={{ fontFamily: "ui-monospace, SFMono-Regular, monospace", fontSize: 13, color: "var(--text-3)", marginTop: 2 }}>
                              {new Date(ms.due_date).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                              {ms.completed_date && ` · done ${new Date(ms.completed_date).toLocaleDateString("en-AU")}`}
                            </p>
                          </div>
                          {!ms.completed_date && (
                            <Button variant="ghost" size="sm" onClick={() => handleCompleteMilestone(ms.id)}>
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Right sidebar */}
        <div className="space-y-4">
          {/* Info card */}
          <div style={{ background: "var(--surface)", border: "1px solid hsl(var(--border))", borderRadius: 12, padding: 16 }} className="space-y-4">
            {/* Assigned officer */}
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-3)", marginBottom: 6 }}>Assigned officer</div>
              <div className="flex items-center gap-2">
                <div style={{
                  width: 32, height: 32, borderRadius: 999,
                  background: LEGAL_50, color: LEGAL,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 12, fontWeight: 600,
                }}>{initials(matter.assigned_to?.full_name)}</div>
                <div className="flex-1 min-w-0">
                  <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text)" }} className="truncate">{matter.assigned_to?.full_name || "Unassigned"}</div>
                </div>
                <button onClick={() => setShowStatusChange(false)} style={{ fontSize: 11, color: LEGAL, fontWeight: 600 }}>Change</button>
              </div>
            </div>

            {/* Department */}
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-3)", marginBottom: 6 }}>Receiving department</div>
              <div className="flex items-center gap-2">
                <Briefcase size={14} style={{ color: "var(--text-3)" }} />
                <span style={{ fontSize: 13, color: "var(--text)" }}>{matter.requesting_dept?.name || "—"}</span>
              </div>
              {matter.requesting_contact?.full_name && (
                <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>Contact: {matter.requesting_contact.full_name}</div>
              )}
            </div>

            {/* Key dates */}
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-3)", marginBottom: 6 }}>Key dates</div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-3)" }}>Received</div>
                  <div style={{ fontSize: 13, color: "var(--text)" }}>{matter.received_date ? new Date(matter.received_date).toLocaleDateString("en-AU") : "—"}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-3)" }}>Target</div>
                  <div style={{ fontSize: 13, color: "var(--text)" }}>{matter.target_completion_date ? new Date(matter.target_completion_date).toLocaleDateString("en-AU") : "—"}</div>
                </div>
                {matter.statutory_deadline && (() => {
                  const dl = new Date(matter.statutory_deadline);
                  const overdue = dl < new Date();
                  return (
                    <div className="col-span-2">
                      <div style={{ fontSize: 11, color: "var(--text-3)" }}>Statutory deadline</div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: overdue ? "var(--danger)" : "var(--text)" }}>
                        {dl.toLocaleDateString("en-AU")}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {matter.external_counsel_engaged && (
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-3)", marginBottom: 6 }}>External counsel</div>
                <div style={{ fontSize: 12, color: "var(--text)" }}>{matter.external_counsel_name || "—"}</div>
                {matter.external_counsel_firm && <div style={{ fontSize: 12, color: "var(--text-3)" }}>{matter.external_counsel_firm}</div>}
              </div>
            )}

            {(matter.estimated_cost || matter.actual_cost) && (
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-3)", marginBottom: 6 }}>Costs</div>
                {matter.estimated_cost && <div className="flex justify-between" style={{ fontSize: 12 }}><span style={{ color: "var(--text-3)" }}>Estimated</span><span>${Number(matter.estimated_cost).toLocaleString()}</span></div>}
                {matter.actual_cost && <div className="flex justify-between" style={{ fontSize: 12 }}><span style={{ color: "var(--text-3)" }}>Actual</span><span>${Number(matter.actual_cost).toLocaleString()}</span></div>}
              </div>
            )}
          </div>

          {/* Access panel */}
          <AccessManagementPanel
            matterId={id!}
            matterNumber={matter.matter_number}
            accessList={accessList}
            onRefresh={loadMatter}
          />

          {/* TRIM Export */}
          {(matter.status === "closed" || matter.status === "exported") && (
            <div style={{
              background: matter.trim_export_completed_at ? "var(--ok-bg)" : "var(--surface-3)",
              border: matter.trim_export_completed_at ? "1px solid var(--ok)" : "1px dashed hsl(var(--border-strong, var(--border)))",
              borderRadius: 12, padding: 16,
            }}>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-3)", marginBottom: 8 }}>TRIM Export</div>
              {matter.trim_export_completed_at ? (
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={16} style={{ color: "var(--ok)", marginTop: 1 }} />
                  <div>
                    <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ok)" }}>
                      Exported {new Date(matter.trim_export_completed_at).toLocaleDateString("en-AU")}
                    </p>
                    {matter.trim_container_reference && (
                      <p style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2, fontFamily: "ui-monospace, monospace" }}>
                        Ref: {matter.trim_container_reference}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <Button variant="outline" size="sm" className="w-full" style={{ borderColor: LEGAL, color: LEGAL }}>
                  Prepare TRIM Export →
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Dialogs */}
      {/* Add Document */}
      <Dialog open={showAddDoc} onOpenChange={setShowAddDoc}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Document</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Title</Label>
              <Input value={docTitle} onChange={e => setDocTitle(e.target.value)} placeholder="Document title" />
            </div>
            <div>
              <Label>Document Type</Label>
              <Select value={docType} onValueChange={setDocType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>File</Label>
              <Input type="file" onChange={e => {
                const f = e.target.files?.[0];
                if (f) { setDocFile(f); if (!docTitle) setDocTitle(f.name.replace(/\.[^/.]+$/, "")); }
              }} />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={docPrivileged} onCheckedChange={setDocPrivileged} id="doc-priv" />
              <Label htmlFor="doc-priv" className="text-sm">Subject to legal professional privilege</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDoc(false)}>Cancel</Button>
            <Button onClick={handleUploadDoc} disabled={uploadingDoc || !docFile || !docTitle.trim()}>
              {uploadingDoc ? "Uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Party */}
      <Dialog open={showAddParty} onOpenChange={setShowAddParty}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Party</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Role</Label>
              <Select value={partyRole} onValueChange={setPartyRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PARTY_ROLES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Name</Label><Input value={partyName} onChange={e => setPartyName(e.target.value)} /></div>
            <div><Label>Organisation</Label><Input value={partyOrg} onChange={e => setPartyOrg(e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Email</Label><Input value={partyEmail} onChange={e => setPartyEmail(e.target.value)} /></div>
              <div><Label>Phone</Label><Input value={partyPhone} onChange={e => setPartyPhone(e.target.value)} /></div>
            </div>
            <div><Label>Notes</Label><Textarea value={partyNotes} onChange={e => setPartyNotes(e.target.value)} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddParty(false)}>Cancel</Button>
            <Button onClick={handleAddParty} disabled={!partyName.trim()}>Add Party</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Milestone */}
      <Dialog open={showAddMilestone} onOpenChange={setShowAddMilestone}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Milestone</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Title</Label><Input value={msTitle} onChange={e => setMsTitle(e.target.value)} /></div>
            <div><Label>Due Date</Label><Input type="date" value={msDueDate} onChange={e => setMsDueDate(e.target.value)} /></div>
            <div className="flex items-center gap-2">
              <Switch checked={msStatutory} onCheckedChange={setMsStatutory} id="ms-stat" />
              <Label htmlFor="ms-stat" className="text-sm">Statutory deadline</Label>
            </div>
            <div><Label>Notes</Label><Textarea value={msNotes} onChange={e => setMsNotes(e.target.value)} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddMilestone(false)}>Cancel</Button>
            <Button onClick={handleAddMilestone} disabled={!msTitle.trim() || !msDueDate}>Add Milestone</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Status Change */}
      <Dialog open={showStatusChange} onOpenChange={setShowStatusChange}>
        <DialogContent>
          <DialogHeader><DialogTitle>Change Status</DialogTitle></DialogHeader>
          <Select value={newStatus} onValueChange={setNewStatus}>
            <SelectTrigger><SelectValue placeholder="Select new status..." /></SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_LABELS).filter(([k]) => k !== matter.status).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowStatusChange(false)}>Cancel</Button>
            <Button onClick={handleStatusChange} disabled={!newStatus}>Update</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Matter */}
      <Dialog open={showCloseDialog} onOpenChange={setShowCloseDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Close Matter</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Outcome</Label>
              <Select value={closeOutcome} onValueChange={setCloseOutcome}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(OUTCOME_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Outcome Summary</Label>
              <Textarea value={closeSummary} onChange={e => setCloseSummary(e.target.value)} rows={3} placeholder="Brief summary of outcome..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCloseDialog(false)}>Cancel</Button>
            <Button onClick={handleCloseMatter}>Close Matter</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
