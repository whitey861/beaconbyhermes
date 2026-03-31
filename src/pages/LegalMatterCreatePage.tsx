import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";

const MATTER_TYPES = [
  { value: "contract", label: "Contract" },
  { value: "legal_advice", label: "Legal Advice" },
  { value: "employment", label: "Employment" },
  { value: "planning", label: "Planning & Development" },
  { value: "foi_gipa", label: "FOI / GIPA" },
  { value: "litigation", label: "Litigation" },
  { value: "compliance", label: "Compliance" },
  { value: "property", label: "Property" },
  { value: "insurance", label: "Insurance" },
  { value: "procurement", label: "Procurement" },
  { value: "governance", label: "Governance" },
  { value: "other", label: "Other" },
];

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

export default function LegalMatterCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestId = searchParams.get("from_request");
  const { currentWorkspaceId } = useWorkspace();
  const { user } = useAuth();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [matterType, setMatterType] = useState("contract");
  const [priority, setPriority] = useState("medium");
  const [assignedToId, setAssignedToId] = useState("");
  const [deptId, setDeptId] = useState("");
  const [contactId, setContactId] = useState("");
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().slice(0, 10));
  const [targetDate, setTargetDate] = useState("");
  const [statutoryDeadline, setStatutoryDeadline] = useState("");
  const [statutoryType, setStatutoryType] = useState("");
  const [isConfidential, setIsConfidential] = useState(true);
  const [isPrivileged, setIsPrivileged] = useState(false);
  const [saving, setSaving] = useState(false);

  const [departments, setDepartments] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [sourceRequest, setSourceRequest] = useState<any>(null);

  useEffect(() => {
    loadData();
    if (requestId) loadSourceRequest();
  }, [currentWorkspaceId]);

  const loadData = async () => {
    const [deptRes, agentRes] = await Promise.all([
      supabase.from("org_departments").select("id, name").eq("is_active", true).order("name"),
      supabase.from("workspace_agents").select("profile_id, workspace_role, profiles:profile_id(id, full_name)")
        .eq("workspace_id", currentWorkspaceId).eq("is_active", true),
    ]);
    setDepartments(deptRes.data || []);
    setAgents(agentRes.data || []);
    if (user) setAssignedToId(user.id);
  };

  const loadSourceRequest = async () => {
    if (!requestId) return;
    const { data } = await supabase
      .from("requests")
      .select("id, title, description, requester_id, org_department_id, service:service_id(name), requester:requester_id(id, full_name)")
      .eq("id", requestId)
      .single();
    if (data) {
      setSourceRequest(data);
      setTitle(data.title);
      setDescription(data.description || "");
      if (data.org_department_id) setDeptId(data.org_department_id);
      if (data.requester_id) setContactId(data.requester_id);
      // Auto-detect matter type from service name
      const sn = (data.service?.name || "").toLowerCase();
      if (sn.includes("contract")) setMatterType("contract");
      else if (sn.includes("foi") || sn.includes("gipa")) setMatterType("foi_gipa");
      else if (sn.includes("employment")) setMatterType("employment");
      else setMatterType("legal_advice");
    }
  };

  const generateMatterNumber = async () => {
    const year = new Date().getFullYear();
    // Check the last matter number for this year
    const { data: last } = await supabase
      .from("legal_matters")
      .select("matter_number")
      .like("matter_number", `LGL-${year}-%`)
      .order("matter_number", { ascending: false })
      .limit(1);

    let seq = 1;
    if (last && last.length > 0) {
      const parts = last[0].matter_number.split("-");
      seq = parseInt(parts[2], 10) + 1;
    }
    return `LGL-${year}-${String(seq).padStart(4, "0")}`;
  };

  const handleSave = async () => {
    if (!title.trim() || !matterType || !currentWorkspaceId || !user) {
      toast.error("Please fill in all required fields");
      return;
    }
    setSaving(true);

    try {
      const matterNumber = await generateMatterNumber();

      const { data: matter, error } = await supabase
        .from("legal_matters")
        .insert({
          workspace_id: currentWorkspaceId,
          matter_number: matterNumber,
          title: title.trim(),
          description: description.trim() || null,
          matter_type: matterType,
          priority,
          origin: requestId ? "beacon_request" : "manual",
          source_request_id: requestId || null,
          assigned_to_id: assignedToId || user.id,
          requesting_department_id: deptId || null,
          requesting_contact_id: contactId || null,
          received_date: receivedDate || null,
          target_completion_date: targetDate || null,
          statutory_deadline: statutoryDeadline || null,
          statutory_deadline_type: statutoryType || null,
          is_confidential: isConfidential,
          is_privileged: isPrivileged,
          created_by: user.id,
        } as any)
        .select("id, matter_number")
        .single();

      if (error) throw error;

      // Create email routing rule
      await supabase.from("legal_email_routing").insert({
        matter_id: matter.id,
        subject_pattern: matterNumber,
      } as any);

      // Auto-add access for assigned legal officer
      await supabase.from("legal_matter_access").insert({
        matter_id: matter.id,
        profile_id: assignedToId || user.id,
        access_type: "legal_officer",
        can_view_documents: true,
        can_add_notes: true,
        can_view_privileged: true,
        granted_by: user.id,
      } as any);

      // If from a request, add a note to the original request and grant dept access
      if (requestId && sourceRequest) {
        await supabase.from("request_notes").insert({
          request_id: requestId,
          author_id: user.id,
          body: `Converted to legal matter ${matterNumber}`,
          is_internal: true,
        } as any);

        // Grant requesting contact department access
        if (contactId) {
          await supabase.from("legal_matter_access").insert({
            matter_id: matter.id,
            profile_id: contactId,
            access_type: "department",
            can_view_documents: true,
            can_add_notes: true,
            can_view_privileged: false,
            granted_by: user.id,
          } as any);
        }

        // Add system note
        await supabase.from("legal_matter_notes").insert({
          matter_id: matter.id,
          author_id: user.id,
          body: `Matter created from Beacon request ${sourceRequest.title}`,
          note_type: "system",
          is_internal: true,
        } as any);
      }

      toast.success(`Matter ${matterNumber} created`);
      navigate(`/agent/matters/${matter.id}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to create matter");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-lg font-semibold">
          {requestId ? "Convert Request to Matter" : "New Legal Matter"}
        </h1>
      </div>

      {sourceRequest && (
        <Card className="border-l-4" style={{ borderLeftColor: "#1E3A8A" }}>
          <CardContent className="py-3">
            <p className="text-sm">
              <span className="text-muted-foreground">Converting from request:</span>{" "}
              <span className="font-medium">{sourceRequest.title}</span>
            </p>
          </CardContent>
        </Card>
      )}

      {/* Section 1: Matter Details */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Matter Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Title <span className="text-destructive">*</span></Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Smith Contract Review" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Matter Type <span className="text-destructive">*</span></Label>
              <Select value={matterType} onValueChange={setMatterType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MATTER_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTIONS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={4} />
          </div>
          <div>
            <Label>Assigned Legal Officer</Label>
            <Select value={assignedToId} onValueChange={setAssignedToId}>
              <SelectTrigger><SelectValue placeholder="Select officer..." /></SelectTrigger>
              <SelectContent>
                {agents.map((a: any) => (
                  <SelectItem key={a.profile_id} value={a.profile_id}>
                    {a.profiles?.full_name || "Unknown"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Requesting Department */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Requesting Department</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Department</Label>
            <Select value={deptId} onValueChange={setDeptId}>
              <SelectTrigger><SelectValue placeholder="Select department..." /></SelectTrigger>
              <SelectContent>
                {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">
            The requesting contact will be able to view matter progress but not confidential documents.
          </p>
        </CardContent>
      </Card>

      {/* Section 3: Key Dates */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Key Dates</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Received Date</Label>
              <Input type="date" value={receivedDate} onChange={e => setReceivedDate(e.target.value)} />
            </div>
            <div>
              <Label>Target Completion Date</Label>
              <Input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} />
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Statutory Deadline</Label>
              <Input type="date" value={statutoryDeadline} onChange={e => setStatutoryDeadline(e.target.value)} />
            </div>
            <div>
              <Label>Deadline Type</Label>
              <Input value={statutoryType} onChange={e => setStatutoryType(e.target.value)} placeholder="e.g. GIPA 20 business days" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section 4: Confidentiality */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Confidentiality</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Confidential</Label>
              <p className="text-xs text-muted-foreground">Only visible to assigned legal officer and explicitly granted users.</p>
            </div>
            <Switch checked={isConfidential} onCheckedChange={setIsConfidential} />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label>Legal Professional Privilege</Label>
              <p className="text-xs text-muted-foreground">Privileged documents will not be accessible to requesting department or external parties.</p>
            </div>
            <Switch checked={isPrivileged} onCheckedChange={setIsPrivileged} />
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-3 justify-end">
        <Button variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
        <Button onClick={handleSave} disabled={saving || !title.trim()}>
          {saving ? "Creating..." : "Create Matter"}
        </Button>
      </div>
    </div>
  );
}
