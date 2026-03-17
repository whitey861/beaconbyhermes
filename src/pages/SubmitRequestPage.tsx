import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, ArrowRight, Check, Clock, Upload } from "lucide-react";
import { toast } from "sonner";

interface ServiceDetail {
  id: string; name: string; description: string | null; short_description: string | null;
  workspace_id: string; default_priority: string | null;
  sla_policy_id: string | null; form_schema_id: string | null;
  workflow_id: string | null; requires_approval: boolean | null;
  workspaces: { slug: string; name: string; short_name: string; colour: string } | null;
}

interface FormField {
  id: string; label: string; field_key: string; field_type: string;
  placeholder: string | null; help_text: string | null;
  is_required: boolean | null; options: any; sort_order: number | null;
  conditional_logic: any;
}

interface SLAInfo {
  response_medium: number | null; resolution_medium: number | null;
}

function formatMinutes(mins: number | null): string {
  if (!mins) return "N/A";
  if (mins < 60) return `${mins} minutes`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""}`;
  return `${Math.floor(h / 24)} day${Math.floor(h / 24) > 1 ? "s" : ""}`;
}

export default function SubmitRequestPage() {
  const { workspaceSlug, serviceId } = useParams<{ workspaceSlug: string; serviceId: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [step, setStep] = useState(1);
  const [service, setService] = useState<ServiceDetail | null>(null);
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [sla, setSla] = useState<SLAInfo | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [customValues, setCustomValues] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{ requestNumber: string; requestId: string } | null>(null);

  useEffect(() => {
    if (!serviceId) return;

    supabase
      .from("catalogue_services")
      .select("id, name, description, short_description, workspace_id, default_priority, sla_policy_id, form_schema_id, workflow_id, requires_approval, workspaces(slug, name, short_name, colour)")
      .eq("id", serviceId)
      .single()
      .then(({ data }) => {
        if (data) {
          const s = data as any;
          setService(s);
          setTitle(s.name);
          setPriority(s.default_priority || "medium");

          // Fetch form fields
          if (s.form_schema_id) {
            supabase
              .from("form_fields")
              .select("*")
              .eq("schema_id", s.form_schema_id)
              .order("sort_order")
              .then(({ data: fields }) => { if (fields) setFormFields(fields as FormField[]); });
          }

          // Fetch SLA
          if (s.sla_policy_id) {
            supabase
              .from("sla_policies")
              .select("response_medium, resolution_medium")
              .eq("id", s.sla_policy_id)
              .single()
              .then(({ data: slaData }) => { if (slaData) setSla(slaData); });
          }
        }
      });
  }, [serviceId]);

  const setCustomField = (key: string, value: any) => {
    setCustomValues(prev => ({ ...prev, [key]: value }));
  };

  const shouldShowField = (field: FormField): boolean => {
    if (!field.conditional_logic || Object.keys(field.conditional_logic).length === 0) return true;
    const logic = field.conditional_logic as any;
    if (logic.depends_on && logic.equals) {
      return customValues[logic.depends_on] === logic.equals;
    }
    return true;
  };

  const renderField = (field: FormField) => {
    if (!shouldShowField(field)) return null;

    if (field.field_type === "section_heading") {
      return <h3 key={field.id} className="text-sm font-semibold mt-4 mb-1">{field.label}</h3>;
    }
    if (field.field_type === "info_text") {
      return <p key={field.id} className="text-xs text-muted-foreground bg-muted/50 p-3 rounded-md">{field.label}</p>;
    }

    return (
      <div key={field.id} className="space-y-1.5">
        <Label className="text-xs">
          {field.label}
          {field.is_required && <span className="text-destructive ml-0.5">*</span>}
        </Label>
        {field.help_text && <p className="text-2xs text-muted-foreground">{field.help_text}</p>}

        {field.field_type === "text" && (
          <Input
            placeholder={field.placeholder ?? ""}
            value={customValues[field.field_key] ?? ""}
            onChange={e => setCustomField(field.field_key, e.target.value)}
            className="h-10 md:h-9 text-sm"
          />
        )}
        {field.field_type === "textarea" && (
          <Textarea
            placeholder={field.placeholder ?? ""}
            value={customValues[field.field_key] ?? ""}
            onChange={e => setCustomField(field.field_key, e.target.value)}
            className="text-sm min-h-[80px]"
          />
        )}
        {field.field_type === "number" && (
          <Input
            type="number"
            placeholder={field.placeholder ?? ""}
            value={customValues[field.field_key] ?? ""}
            onChange={e => setCustomField(field.field_key, e.target.value)}
            className="h-9 text-sm"
          />
        )}
        {field.field_type === "date" && (
          <Input
            type="date"
            value={customValues[field.field_key] ?? ""}
            onChange={e => setCustomField(field.field_key, e.target.value)}
            className="h-9 text-sm"
          />
        )}
        {field.field_type === "datetime" && (
          <Input
            type="datetime-local"
            value={customValues[field.field_key] ?? ""}
            onChange={e => setCustomField(field.field_key, e.target.value)}
            className="h-9 text-sm"
          />
        )}
        {(field.field_type === "select" || field.field_type === "radio") && (
          <Select
            value={customValues[field.field_key] ?? ""}
            onValueChange={v => setCustomField(field.field_key, v)}
          >
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder={field.placeholder ?? "Select..."} />
            </SelectTrigger>
            <SelectContent>
              {(field.options as any[])?.map((opt: any) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {field.field_type === "checkbox" && (
          <div className="flex items-center gap-2 min-h-[44px]">
            <Checkbox
              checked={!!customValues[field.field_key]}
              onCheckedChange={v => setCustomField(field.field_key, v)}
            />
            <span className="text-sm">{field.placeholder || "Yes"}</span>
          </div>
        )}
        {field.field_type === "file_upload" && (
          <div className="border border-dashed rounded-md p-4 text-center cursor-pointer hover:bg-muted/30 transition-colors">
            <Upload className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
            <p className="text-xs text-muted-foreground">Click or drag files here</p>
          </div>
        )}
      </div>
    );
  };

  const handleSubmit = async () => {
    if (!service || !user) return;

    // Validate required fields
    for (const field of formFields) {
      if (field.is_required && shouldShowField(field) && !customValues[field.field_key]) {
        toast.error(`"${field.label}" is required`);
        return;
      }
    }
    if (!description.trim()) {
      toast.error("Description is required");
      return;
    }

    setIsSubmitting(true);

    try {
      // Get initial status
      let statusId: string | null = null;
      if (service.workflow_id) {
        const { data: statuses } = await supabase
          .from("workflow_statuses")
          .select("id")
          .eq("workflow_id", service.workflow_id)
          .eq("is_initial", true)
          .single();
        statusId = statuses?.id ?? null;
      }

      if (!statusId) {
        // fallback: get default workflow for workspace
        const { data: wf } = await supabase
          .from("request_workflows")
          .select("id")
          .eq("workspace_id", service.workspace_id)
          .eq("is_default", true)
          .single();
        if (wf) {
          const { data: statuses } = await supabase
            .from("workflow_statuses")
            .select("id")
            .eq("workflow_id", wf.id)
            .eq("is_initial", true)
            .single();
          statusId = statuses?.id ?? null;
        }
      }

      if (!statusId) {
        toast.error("Unable to determine initial status. Contact support.");
        setIsSubmitting(false);
        return;
      }

      // Generate request number
      const ws = service.workspaces;
      const prefixMap: Record<string, string> = { it: "IT", hr: "HR", legal: "LGL", finance: "FIN", payroll: "PAY" };
      const prefix = prefixMap[ws?.slug ?? ""] ?? "REQ";
      const { count } = await supabase
        .from("requests")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", service.workspace_id);
      const num = (count ?? 0) + 1;
      const requestNumber = `${prefix}-${String(num).padStart(5, "0")}`;

      // Determine if this is a sensitive request (e.g., Grievance Lodgement)
      const isSensitive = service.name?.toLowerCase().includes("grievance");
      // Legal workspace: all requests default to confidential
      const isLegalWs = ws?.slug === "legal";

      const { data: newReq, error } = await supabase
        .from("requests")
        .insert({
          request_number: requestNumber,
          workspace_id: service.workspace_id,
          service_id: service.id,
          title,
          description,
          priority,
          status_id: statusId,
          requester_id: user.id,
          custom_fields: customValues,
          sla_policy_id: service.sla_policy_id,
          org_department_id: profile?.department_id,
          location_id: profile?.location_id,
          approval_status: service.requires_approval ? "pending" : "not_required",
          is_sensitive: isSensitive,
          is_confidential: isSensitive || isLegalWs,
        })
        .select("id, request_number")
        .single();

      if (error) {
        toast.error(error.message);
        setIsSubmitting(false);
        return;
      }

      // Add history entry
      await supabase.from("request_history").insert({
        request_id: newReq.id,
        changed_by: user.id,
        change_type: "created",
        note: `Request created via portal`,
      });

      setSubmitted({ requestNumber: newReq.request_number, requestId: newReq.id });
    } catch (err: any) {
      toast.error(err.message || "Failed to submit request");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!service) return null;

  // Success screen
  if (submitted) {
    return (
      <div className="max-w-lg mx-auto text-center space-y-6 py-8 md:py-12 px-4">
        <div className="h-14 w-14 rounded-full bg-accent/10 flex items-center justify-center mx-auto">
          <Check className="h-7 w-7 text-accent" />
        </div>
        <div>
          <h1 className="text-lg font-semibold">Request Submitted</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Your request <span className="font-mono font-medium">{submitted.requestNumber}</span> has been created.
          </p>
        </div>
        {sla && (
          <div className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>Expected response within {formatMinutes(sla.response_medium)}</span>
          </div>
        )}
        <div className="flex flex-col md:flex-row gap-3 justify-center">
          <Button variant="outline" className="w-full md:w-auto" onClick={() => navigate("/my-requests")}>Track your request</Button>
          <Button className="w-full md:w-auto" onClick={() => navigate(`/portal/${workspaceSlug}`)}>Submit another</Button>
        </div>
      </div>
    );
  }

  const ws = service.workspaces;

  return (
    <div className="max-w-2xl mx-auto space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(`/portal/${workspaceSlug}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold">{service.name}</h1>
            {ws && (
              <Badge variant="secondary" className="text-2xs" style={{ color: ws.colour, backgroundColor: `${ws.colour}12` }}>
                {ws.short_name}
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Steps indicator */}
      <div className="flex items-center gap-1 md:gap-2">
        {[1, 2, 3].map(s => (
          <div key={s} className="flex items-center gap-1 md:gap-2 flex-1">
            <div
              className={`h-6 w-6 md:h-7 md:w-7 rounded-full flex items-center justify-center text-2xs md:text-xs font-medium transition-colors flex-shrink-0 ${
                step >= s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              {s}
            </div>
            <span className={`text-2xs md:text-xs font-medium hidden md:inline ${step >= s ? "text-foreground" : "text-muted-foreground"}`}>
              {s === 1 ? "Confirm" : s === 2 ? "Details" : "Review"}
            </span>
            {s < 3 && <div className={`flex-1 h-px ${step > s ? "bg-primary" : "bg-border"}`} />}
          </div>
        ))}
        {/* Mobile step label */}
        <span className="text-xs text-muted-foreground md:hidden ml-1">
          Step {step} of 3
        </span>
      </div>

      {/* Step 1: Confirm */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Service Confirmation</CardTitle>
            <CardDescription className="text-sm">{service.description || service.short_description || service.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {sla && (
              <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                <p className="text-sm font-medium">Service Level Agreement</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-2xs text-muted-foreground">Response time</p>
                    <p className="text-sm font-medium">{formatMinutes(sla.response_medium)}</p>
                  </div>
                  <div>
                    <p className="text-2xs text-muted-foreground">Resolution time</p>
                    <p className="text-sm font-medium">{formatMinutes(sla.resolution_medium)}</p>
                  </div>
                </div>
              </div>
            )}
            {service.requires_approval && (
              <div className="text-xs text-muted-foreground bg-amber-50 border border-amber-200 rounded-md p-3">
                ⚠️ This service requires manager approval before work begins.
              </div>
            )}
            <Button className="w-full" size="lg" onClick={() => setStep(2)}>
              Continue <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Details */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Request Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Title <span className="text-destructive">*</span></Label>
              <Input
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description <span className="text-destructive">*</span></Label>
              <Textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Please describe your request in detail..."
                className="text-sm min-h-[120px]"
              />
            </div>

            {/* Custom form fields */}
            {formFields.map(f => renderField(f))}

            <div className="flex flex-col-reverse md:flex-row gap-3 pt-2">
              <Button variant="outline" className="w-full md:w-auto" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button className="flex-1" size="lg" onClick={() => {
                if (!title.trim() || !description.trim()) {
                  toast.error("Title and description are required");
                  return;
                }
                setStep(3);
              }}>
                Review <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Review */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Review & Submit</CardTitle>
            <CardDescription>
              Submitting to: <Badge variant="secondary" className="ml-1 text-2xs" style={{ color: ws?.colour, backgroundColor: `${ws?.colour}12` }}>{ws?.name}</Badge>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-2xs text-muted-foreground">Title</p>
                <p className="font-medium">{title}</p>
              </div>
              <div>
                <p className="text-2xs text-muted-foreground">Description</p>
                <p className="whitespace-pre-wrap">{description}</p>
              </div>
              <div className="flex gap-4">
                <div>
                  <p className="text-2xs text-muted-foreground">Priority</p>
                  <Select value={priority} onValueChange={setPriority}>
                    <SelectTrigger className="h-8 text-sm w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Custom field summary */}
              {formFields.filter(f => customValues[f.field_key] && shouldShowField(f)).map(f => (
                <div key={f.id}>
                  <p className="text-2xs text-muted-foreground">{f.label}</p>
                  <p>{String(customValues[f.field_key])}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-col-reverse md:flex-row gap-3 pt-2">
              <Button variant="outline" className="w-full md:w-auto" onClick={() => setStep(2)}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button className="flex-1" size="lg" onClick={handleSubmit} disabled={isSubmitting}>
                {isSubmitting ? "Submitting..." : "Submit Request"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
