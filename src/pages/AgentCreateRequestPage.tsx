import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { ArrowLeft, Upload } from "lucide-react";
import { addBusinessMinutes, getResponseMinutes, getResolutionMinutes, type SLAPolicy } from "@/lib/sla";

export default function AgentCreateRequestPage() {
  const { currentWorkspaceId, currentWorkspaceShortName, currentWorkspaceSlug } = useWorkspace();
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [groups, setGroups] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [formFields, setFormFields] = useState<any[]>([]);

  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [requesterId, setRequesterId] = useState(user?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [source, setSource] = useState("portal");
  const [itilType, setItilType] = useState<string>("");
  const [customValues, setCustomValues] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isIT = currentWorkspaceSlug === "it";

  useEffect(() => {
    if (!currentWorkspaceId) return;
    // Load catalogue
    supabase
      .from("catalogue_groups")
      .select("id, name, sort_order")
      .eq("workspace_id", currentWorkspaceId)
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => { if (data) setGroups(data); });

    supabase
      .from("catalogue_services")
      .select("id, name, group_id, default_priority, form_schema_id, workflow_id, sla_policy_id, requires_approval")
      .eq("workspace_id", currentWorkspaceId)
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => { if (data) setServices(data); });

    // Load profiles for requester picker
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("is_active", true)
      .order("full_name")
      .then(({ data }) => { if (data) setProfiles(data); });
  }, [currentWorkspaceId]);

  // Load form fields when service changes
  useEffect(() => {
    const svc = services.find(s => s.id === selectedServiceId);
    if (svc) {
      setTitle(svc.name);
      setPriority(svc.default_priority || "medium");
      if (svc.form_schema_id) {
        supabase
          .from("form_fields")
          .select("*")
          .eq("schema_id", svc.form_schema_id)
          .order("sort_order")
          .then(({ data }) => { if (data) setFormFields(data); });
      } else {
        setFormFields([]);
      }
    }
  }, [selectedServiceId, services]);

  const handleSubmit = async () => {
    if (!currentWorkspaceId || !user) return;
    if (!selectedServiceId) { toast.error("Select a service"); return; }
    if (!title.trim()) { toast.error("Title is required"); return; }
    if (!description.trim()) { toast.error("Description is required"); return; }

    setIsSubmitting(true);
    const svc = services.find(s => s.id === selectedServiceId);

    try {
      // Get initial status
      let statusId: string | null = null;
      if (svc?.workflow_id) {
        const { data: st } = await supabase
          .from("workflow_statuses")
          .select("id")
          .eq("workflow_id", svc.workflow_id)
          .eq("is_initial", true)
          .single();
        statusId = st?.id ?? null;
      }
      if (!statusId) {
        const { data: wf } = await supabase
          .from("request_workflows")
          .select("id")
          .eq("workspace_id", currentWorkspaceId)
          .eq("is_default", true)
          .single();
        if (wf) {
          const { data: st } = await supabase
            .from("workflow_statuses")
            .select("id")
            .eq("workflow_id", wf.id)
            .eq("is_initial", true)
            .single();
          statusId = st?.id ?? null;
        }
      }
      if (!statusId) { toast.error("Cannot determine initial status"); setIsSubmitting(false); return; }

      // Generate request number
      const prefixMap: Record<string, string> = { it: "IT", hr: "HR", legal: "LGL", finance: "FIN", payroll: "PAY" };
      const prefix = prefixMap[currentWorkspaceSlug ?? ""] ?? "REQ";
      const { count } = await supabase
        .from("requests")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", currentWorkspaceId);
      const num = (count ?? 0) + 1;
      const requestNumber = `${prefix}-${String(num).padStart(5, "0")}`;

      // Calculate SLA
      let responseDue: string | null = null;
      let resolutionDue: string | null = null;
      if (svc?.sla_policy_id) {
        const { data: pol } = await supabase
          .from("sla_policies")
          .select("*")
          .eq("id", svc.sla_policy_id)
          .single();
        if (pol) {
          const now = new Date();
          const policy = pol as unknown as SLAPolicy;
          responseDue = addBusinessMinutes(now, getResponseMinutes(policy, priority), policy).toISOString();
          resolutionDue = addBusinessMinutes(now, getResolutionMinutes(policy, priority), policy).toISOString();
        }
      }

      const { data: newReq, error } = await supabase
        .from("requests")
        .insert({
          request_number: requestNumber,
          workspace_id: currentWorkspaceId,
          service_id: selectedServiceId,
          title,
          description,
          priority,
          status_id: statusId,
          requester_id: requesterId || user.id,
          assigned_to_id: user.id,
          custom_fields: customValues,
          sla_policy_id: svc?.sla_policy_id ?? null,
          response_due_at: responseDue,
          resolution_due_at: resolutionDue,
          source,
          itil_type: isIT ? (itilType || null) : null,
          approval_status: svc?.requires_approval ? "pending" : "not_required",
        })
        .select("id, request_number")
        .single();

      if (error) { toast.error(error.message); setIsSubmitting(false); return; }

      await supabase.from("request_history").insert({
        request_id: newReq.id,
        changed_by: user.id,
        change_type: "created",
        note: `Request created by agent via ${source}`,
      });

      toast.success(`Request ${newReq.request_number} created`);
      navigate(`/agent/requests/${newReq.id}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to create request");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderField = (field: any) => {
    if (field.field_type === "section_heading") return <h3 key={field.id} className="text-sm font-semibold mt-4 mb-1">{field.label}</h3>;
    if (field.field_type === "info_text") return <p key={field.id} className="text-xs text-muted-foreground bg-muted/50 p-3 rounded-md">{field.label}</p>;

    return (
      <div key={field.id} className="space-y-1.5">
        <Label className="text-xs">{field.label}{field.is_required && <span className="text-destructive ml-0.5">*</span>}</Label>
        {field.field_type === "text" && <Input placeholder={field.placeholder ?? ""} value={customValues[field.field_key] ?? ""} onChange={e => setCustomValues(p => ({ ...p, [field.field_key]: e.target.value }))} className="h-9 text-sm" />}
        {field.field_type === "textarea" && <Textarea placeholder={field.placeholder ?? ""} value={customValues[field.field_key] ?? ""} onChange={e => setCustomValues(p => ({ ...p, [field.field_key]: e.target.value }))} className="text-sm min-h-[80px]" />}
        {(field.field_type === "select" || field.field_type === "radio") && (
          <Select value={customValues[field.field_key] ?? ""} onValueChange={v => setCustomValues(p => ({ ...p, [field.field_key]: v }))}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select..." /></SelectTrigger>
            <SelectContent>{(field.options as any[])?.map((o: any) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
        )}
        {field.field_type === "date" && <Input type="date" value={customValues[field.field_key] ?? ""} onChange={e => setCustomValues(p => ({ ...p, [field.field_key]: e.target.value }))} className="h-9 text-sm" />}
        {field.field_type === "checkbox" && (
          <div className="flex items-center gap-2"><Checkbox checked={!!customValues[field.field_key]} onCheckedChange={v => setCustomValues(p => ({ ...p, [field.field_key]: v }))} /><span className="text-sm">{field.placeholder || "Yes"}</span></div>
        )}
      </div>
    );
  };

  // Grouped services for selector
  const groupedServices = groups.map(g => ({
    ...g,
    items: services.filter(s => s.group_id === g.id),
  })).filter(g => g.items.length > 0);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/requests")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-lg font-semibold">New {currentWorkspaceShortName} Request</h1>
      </div>

      <Card>
        <CardContent className="p-6 space-y-4">
          {/* Requester */}
          <div className="space-y-1.5">
            <Label className="text-xs">Requester (on behalf of)</Label>
            <Select value={requesterId} onValueChange={setRequesterId}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select requester..." /></SelectTrigger>
              <SelectContent>
                {profiles.map(p => (
                  <SelectItem key={p.id} value={p.id}>{p.full_name} ({p.email})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Service */}
          <div className="space-y-1.5">
            <Label className="text-xs">Service <span className="text-destructive">*</span></Label>
            <Select value={selectedServiceId} onValueChange={setSelectedServiceId}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select a service..." /></SelectTrigger>
              <SelectContent>
                {groupedServices.map(g => (
                  <div key={g.id}>
                    <div className="px-2 py-1 text-2xs font-semibold text-muted-foreground uppercase">{g.name}</div>
                    {g.items.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </div>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* IT type toggle */}
          {isIT && (
            <div className="space-y-1.5">
              <Label className="text-xs">Request Type</Label>
              <Select value={itilType} onValueChange={setItilType}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select type..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="incident">Incident</SelectItem>
                  <SelectItem value="service_request">Service Request</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5">
            <Label className="text-xs">Title <span className="text-destructive">*</span></Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} className="h-9 text-sm" />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label className="text-xs">Description <span className="text-destructive">*</span></Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} className="text-sm min-h-[120px]" placeholder="Describe the request..." />
          </div>

          {/* Custom fields */}
          {formFields.map(f => renderField(f))}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Source</Label>
              <Select value={source} onValueChange={setSource}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="portal">Portal</SelectItem>
                  <SelectItem value="phone">Phone</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="walk_in">Walk-in</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button className="w-full" disabled={isSubmitting} onClick={handleSubmit}>
            {isSubmitting ? "Creating..." : "Create Request"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
