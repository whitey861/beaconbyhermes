import { useEffect, useState, useRef, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, ArrowRight, Check, Clock, Upload, X, Zap, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface ServiceDetail {
  id: string; name: string; description: string | null; short_description: string | null;
  workspace_id: string; default_priority: string | null;
  sla_policy_id: string | null; form_schema_id: string | null;
  workflow_id: string | null; requires_approval: boolean | null; icon?: string | null;
  workspaces: { slug: string; name: string; short_name: string; colour: string } | null;
}
interface FormField {
  id: string; label: string; field_key: string; field_type: string;
  placeholder: string | null; help_text: string | null;
  is_required: boolean | null; options: any; sort_order: number | null;
  conditional_logic: any;
}
interface SLAInfo { response_medium: number | null; resolution_medium: number | null; }

function formatMinutes(mins: number | null): string {
  if (!mins) return "N/A";
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""}`;
  return `${Math.floor(h / 24)} day${Math.floor(h / 24) > 1 ? "s" : ""}`;
}

const SectionLabel = ({ children, className = "" }: any) => (
  <div className={`text-[11px] font-bold uppercase tracking-[0.04em] ${className}`} style={{ color: "var(--text-3)" }}>{children}</div>
);

function StepCircle({ n, state }: { n: number; state: "done" | "active" | "inactive" }) {
  const styles =
    state === "done" ? { background: "var(--ok)", color: "#fff" } :
    state === "active" ? { background: "var(--ws)", color: "#fff" } :
    { background: "var(--surface-3)", color: "var(--text-4)" };
  return (
    <div className="flex items-center justify-center rounded-full font-semibold text-[13px] shrink-0" style={{ width: 28, height: 28, ...styles }}>
      {state === "done" ? <Check className="h-3.5 w-3.5" /> : n}
    </div>
  );
}

function StepTrack({ step }: { step: number }) {
  const labels = ["Service", "Details", "Review"];
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {labels.map((label, i) => {
          const n = i + 1;
          const state: "done" | "active" | "inactive" = step > n ? "done" : step === n ? "active" : "inactive";
          return (
            <div key={label} className="flex items-center gap-2 flex-1">
              <StepCircle n={n} state={state} />
              <span className="text-[13px]" style={{ fontWeight: state === "active" ? 600 : 500, color: state === "active" ? "var(--text)" : state === "done" ? "var(--text-3)" : "var(--text-4)" }}>
                {label}
              </span>
              {n < 3 && (
                <div className="flex-1 h-px" style={{ background: step > n ? "var(--ok)" : "hsl(var(--border))" }} />
              )}
            </div>
          );
        })}
      </div>
      <div className="text-[11px]" style={{ color: "var(--text-3)" }}>
        Step {step} of 3 — {step === 1 ? "let's get started" : step === 2 ? "almost there" : "review and submit"}
      </div>
    </div>
  );
}

function FieldLabel({ children, required, large }: any) {
  if (large) {
    return (
      <label className="block font-semibold mb-2" style={{ fontSize: 15, color: "var(--text)" }}>
        {children}
        {required && <span className="inline-block ml-1.5 h-1.5 w-1.5 rounded-full align-middle" style={{ background: "var(--danger)" }} />}
      </label>
    );
  }
  return (
    <label className="block mb-1.5 text-[11px] font-semibold uppercase" style={{ color: "var(--text-3)", letterSpacing: "0.04em" }}>
      {children}
      {required && <span className="inline-block ml-1.5 h-1.5 w-1.5 rounded-full align-middle" style={{ background: "var(--danger)" }} />}
    </label>
  );
}

const focusGlow = "focus:outline-none focus:ring-[3px]";
const focusStyle = { boxShadow: "none" } as any;

export default function SubmitRequestPage() {
  const { workspaceSlug, serviceId } = useParams<{ workspaceSlug: string; serviceId: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [step, setStep] = useState(1);
  const [service, setService] = useState<ServiceDetail | null>(null);
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [sla, setSla] = useState<SLAInfo | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [customValues, setCustomValues] = useState<Record<string, any>>({});
  const [attachments, setAttachments] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{ requestNumber: string; requestId: string } | null>(null);
  const [recentRequests, setRecentRequests] = useState<any[]>([]);
  const [descExpanded, setDescExpanded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!serviceId) return;
    supabase
      .from("catalogue_services")
      .select("id, name, description, short_description, workspace_id, default_priority, sla_policy_id, form_schema_id, workflow_id, requires_approval, icon, workspaces(slug, name, short_name, colour)")
      .eq("id", serviceId)
      .single()
      .then(({ data }) => {
        if (data) {
          const s = data as any;
          setService(s);
          setTitle(s.name);
          setPriority(s.default_priority || "medium");
          if (s.form_schema_id) {
            supabase.from("form_fields").select("*").eq("schema_id", s.form_schema_id).order("sort_order")
              .then(({ data: fields }) => { if (fields) setFormFields(fields as FormField[]); });
          }
          if (s.sla_policy_id) {
            supabase.from("sla_policies").select("response_medium, resolution_medium").eq("id", s.sla_policy_id).single()
              .then(({ data: slaData }) => { if (slaData) setSla(slaData); });
          }
        }
      });
  }, [serviceId]);

  // Load recent requests for success screen
  useEffect(() => {
    if (!submitted || !user) return;
    supabase.from("requests")
      .select("id, request_number, title, created_at, workflow_statuses:status_id(name, colour)")
      .eq("requester_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data }) => { if (data) setRecentRequests(data); });
  }, [submitted, user]);

  const setCustomField = (key: string, value: any) => setCustomValues(prev => ({ ...prev, [key]: value }));

  const shouldShowField = (field: FormField): boolean => {
    if (!field.conditional_logic || Object.keys(field.conditional_logic).length === 0) return true;
    const logic = field.conditional_logic as any;
    if (logic.depends_on && logic.equals) return customValues[logic.depends_on] === logic.equals;
    return true;
  };

  const renderField = (field: FormField) => {
    if (!shouldShowField(field)) return null;
    if (field.field_type === "section_heading") {
      return (
        <h3 key={field.id} className="text-[13px] font-semibold pt-5 pb-2" style={{ color: "var(--text)", borderBottom: "1px solid hsl(var(--border))" }}>
          {field.label}
        </h3>
      );
    }
    if (field.field_type === "info_text") {
      return (
        <div key={field.id} className="text-[12px] italic px-3.5 py-2.5 rounded-[8px]"
          style={{ background: "var(--surface-3)", borderLeft: "3px solid var(--ws)", color: "var(--text-2)" }}>
          {field.label}
        </div>
      );
    }
    const inputClass = `w-full h-9 rounded-[8px] border px-3 text-[13px] bg-white ${focusGlow}`;
    const inputStyle = { borderColor: "hsl(var(--border))", "--tw-ring-color": "color-mix(in srgb, var(--ws) 25%, transparent)" } as any;
    return (
      <div key={field.id}>
        <FieldLabel required={field.is_required}>{field.label}</FieldLabel>
        {field.help_text && <p className="text-[11px] mb-1.5" style={{ color: "var(--text-4)" }}>{field.help_text}</p>}
        {field.field_type === "text" && (
          <input className={inputClass} style={inputStyle} placeholder={field.placeholder ?? ""}
            value={customValues[field.field_key] ?? ""} onChange={e => setCustomField(field.field_key, e.target.value)} />
        )}
        {field.field_type === "textarea" && (
          <textarea className={`${inputClass} h-auto py-2 min-h-[90px]`} style={inputStyle}
            placeholder={field.placeholder ?? ""}
            value={customValues[field.field_key] ?? ""} onChange={e => setCustomField(field.field_key, e.target.value)} />
        )}
        {field.field_type === "number" && (
          <input type="number" className={inputClass} style={inputStyle} placeholder={field.placeholder ?? ""}
            value={customValues[field.field_key] ?? ""} onChange={e => setCustomField(field.field_key, e.target.value)} />
        )}
        {field.field_type === "date" && (
          <input type="date" className={inputClass} style={inputStyle}
            value={customValues[field.field_key] ?? ""} onChange={e => setCustomField(field.field_key, e.target.value)} />
        )}
        {field.field_type === "datetime" && (
          <input type="datetime-local" className={inputClass} style={inputStyle}
            value={customValues[field.field_key] ?? ""} onChange={e => setCustomField(field.field_key, e.target.value)} />
        )}
        {(field.field_type === "select" || field.field_type === "radio") && (
          <Select value={customValues[field.field_key] ?? ""} onValueChange={v => setCustomField(field.field_key, v)}>
            <SelectTrigger className="h-9 text-[13px] rounded-[8px]"><SelectValue placeholder={field.placeholder ?? "Select..."} /></SelectTrigger>
            <SelectContent>
              {(field.options as any[])?.map((opt: any) => (<SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>))}
            </SelectContent>
          </Select>
        )}
        {field.field_type === "checkbox" && (
          <div className="flex items-center gap-2 min-h-[36px]">
            <Checkbox checked={!!customValues[field.field_key]} onCheckedChange={v => setCustomField(field.field_key, v)} />
            <span className="text-[13px]">{field.placeholder || "Yes"}</span>
          </div>
        )}
      </div>
    );
  };

  // Attachment helpers
  const onFileSelect = (files: FileList | null) => {
    if (!files) return;
    setAttachments(prev => [...prev, ...Array.from(files)]);
  };
  const removeAttachment = (i: number) => setAttachments(prev => prev.filter((_, idx) => idx !== i));
  const formatBytes = (b: number) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`;

  // KB deflection (only for IT, when title has 3+ words)
  const isIT = service?.workspaces?.slug === "it";
  const titleWords = title.trim().split(/\s+/).filter(Boolean).length;
  const showDeflection = isIT && titleWords >= 3;
  const [kbMatches, setKbMatches] = useState<any[]>([]);
  useEffect(() => {
    if (!showDeflection || !service) { setKbMatches([]); return; }
    const terms = title.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    if (terms.length === 0) return;
    supabase.from("kb_articles")
      .select("id, title, summary, slug")
      .eq("workspace_id", service.workspace_id)
      .eq("status", "published")
      .or(terms.map(t => `title.ilike.%${t}%`).join(","))
      .limit(3)
      .then(({ data }) => setKbMatches(data ?? []));
  }, [title, showDeflection, service]);

  const handleSubmit = async () => {
    if (!service || !user) return;
    for (const field of formFields) {
      if (field.is_required && shouldShowField(field) && !customValues[field.field_key]) {
        toast.error(`"${field.label}" is required`); return;
      }
    }
    if (!description.trim()) { toast.error("Description is required"); return; }
    setIsSubmitting(true);
    try {
      let statusId: string | null = null;
      if (service.workflow_id) {
        const { data: statuses } = await supabase.from("workflow_statuses").select("id").eq("workflow_id", service.workflow_id).eq("is_initial", true).single();
        statusId = statuses?.id ?? null;
      }
      if (!statusId) {
        const { data: wf } = await supabase.from("request_workflows").select("id").eq("workspace_id", service.workspace_id).eq("is_default", true).single();
        if (wf) {
          const { data: statuses } = await supabase.from("workflow_statuses").select("id").eq("workflow_id", wf.id).eq("is_initial", true).single();
          statusId = statuses?.id ?? null;
        }
      }
      if (!statusId) { toast.error("Unable to determine initial status. Contact support."); setIsSubmitting(false); return; }
      const ws = service.workspaces;
      const prefixMap: Record<string, string> = { it: "IT", hr: "HR", legal: "LGL", finance: "FIN", payroll: "PAY" };
      const prefix = prefixMap[ws?.slug ?? ""] ?? "REQ";
      const { count } = await supabase.from("requests").select("id", { count: "exact", head: true }).eq("workspace_id", service.workspace_id);
      const num = (count ?? 0) + 1;
      const requestNumber = `${prefix}-${String(num).padStart(5, "0")}`;
      const isSensitive = service.name?.toLowerCase().includes("grievance");
      const isLegalWs = ws?.slug === "legal";
      const { data: newReq, error } = await supabase.from("requests").insert({
        request_number: requestNumber, workspace_id: service.workspace_id, service_id: service.id,
        title, description, priority, status_id: statusId, requester_id: user.id,
        custom_fields: customValues, sla_policy_id: service.sla_policy_id,
        org_department_id: profile?.department_id, location_id: profile?.location_id,
        approval_status: service.requires_approval ? "pending" : "not_required",
        is_sensitive: isSensitive, is_confidential: isSensitive || isLegalWs,
      }).select("id, request_number").single();
      if (error) { toast.error(error.message); setIsSubmitting(false); return; }
      await supabase.from("request_history").insert({ request_id: newReq.id, changed_by: user.id, change_type: "created", note: `Request created via portal` });
      setSubmitted({ requestNumber: newReq.request_number, requestId: newReq.id });
    } catch (err: any) { toast.error(err.message || "Failed to submit request"); }
    finally { setIsSubmitting(false); }
  };

  if (!service) return null;
  const ws = service.workspaces;

  // ===== Success screen =====
  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 md:py-14 space-y-8">
        <div className="text-center space-y-5">
          <div className="mx-auto rounded-full flex items-center justify-center" style={{ width: 64, height: 64, background: "var(--ok-bg)" }}>
            <Check style={{ width: 32, height: 32, color: "var(--ok)" }} />
          </div>
          <h1 className="font-semibold" style={{ fontFamily: "Sora, system-ui", fontSize: 24, color: "var(--text)" }}>Request submitted</h1>
          <div className="flex justify-center">
            <span className="inline-block rounded-full px-4 py-1.5 font-mono font-semibold tnum"
              style={{ fontFamily: "Sora, monospace", fontSize: 18, background: "var(--ws-50)", color: "var(--ws)" }}>
              {submitted.requestNumber}
            </span>
          </div>
          {sla && (
            <p className="text-[14px]" style={{ color: "var(--text-2)" }}>
              We'll be in touch within {formatMinutes(sla.response_medium)}
            </p>
          )}
        </div>
        <div className="space-y-3">
          <Button className="w-full h-[48px] rounded-[10px] text-[14px] font-semibold" style={{ background: "var(--ws)", color: "#fff" }} onClick={() => navigate("/my-requests")}>
            Track my request →
          </Button>
          <Button variant="outline" className="w-full h-[48px] rounded-[10px] text-[14px] font-semibold" style={{ borderColor: "var(--ws)", color: "var(--ws)" }} onClick={() => navigate(`/portal/${workspaceSlug}`)}>
            Submit another request
          </Button>
        </div>
        {recentRequests.length > 0 && (
          <div className="space-y-3">
            <SectionLabel>Your recent requests</SectionLabel>
            <div className="rounded-[12px] border bg-white divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {recentRequests.map(r => (
                <button key={r.id} onClick={() => navigate(`/requests/${r.id}`)}
                  className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[var(--surface-2)]">
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium truncate" style={{ color: "var(--text)" }}>{r.title}</div>
                    <div className="text-[11px] font-mono" style={{ color: "var(--text-3)" }}>{r.request_number}</div>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap"
                    style={{ background: `${r.workflow_statuses?.colour ?? "#888"}1A`, color: r.workflow_statuses?.colour ?? "var(--text-3)" }}>
                    {r.workflow_statuses?.name ?? "—"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===== Right context panel =====
  const ContextPanel = (
    <aside className="md:sticky md:top-4 space-y-4">
      <div className="rounded-[12px] border bg-white overflow-hidden" style={{ borderColor: "hsl(var(--border))" }}>
        <div style={{ height: 4, background: ws?.colour ?? "var(--ws)" }} />
        <div className="p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="rounded-[10px] flex items-center justify-center shrink-0" style={{ width: 36, height: 36, background: "var(--ws-50)", color: "var(--ws)", fontWeight: 700 }}>
              {service.name.slice(0, 1)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[14px] font-semibold leading-tight" style={{ color: "var(--text)" }}>{service.name}</h3>
                {ws && <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: "var(--ws-50)", color: "var(--ws)" }}>{ws.short_name}</span>}
              </div>
              {(service.short_description || service.description) && (
                <p className="text-[12px] mt-1 line-clamp-2" style={{ color: "var(--text-3)" }}>
                  {service.short_description || service.description}
                </p>
              )}
            </div>
          </div>
          {sla && (
            <div className="rounded-[8px] p-3 space-y-1.5" style={{ background: "var(--surface-3)" }}>
              <div className="flex items-center justify-between text-[12px]">
                <span className="inline-flex items-center gap-1.5" style={{ color: "var(--text-3)" }}>
                  <Clock className="h-3.5 w-3.5" /> Expected response
                </span>
                <span className="font-semibold" style={{ color: "var(--ws)" }}>{formatMinutes(sla.response_medium)}</span>
              </div>
              <div className="flex items-center justify-between text-[12px]">
                <span className="inline-flex items-center gap-1.5" style={{ color: "var(--text-3)" }}>
                  <Clock className="h-3.5 w-3.5" /> Expected resolution
                </span>
                <span className="font-semibold" style={{ color: "var(--ws)" }}>{formatMinutes(sla.resolution_medium)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {step === 2 && (
        <div className="rounded-[12px] border bg-white p-4 space-y-2" style={{ borderColor: "hsl(var(--border))" }}>
          <SectionLabel>Tips for faster service</SectionLabel>
          <ul className="text-[12px] space-y-1.5 list-disc pl-4" style={{ color: "var(--text-2)" }}>
            <li>Be specific in your title</li>
            <li>Attach screenshots of error messages</li>
            <li>Fill in all fields, not just required ones</li>
          </ul>
        </div>
      )}

      {step === 3 && (
        <div className="rounded-[12px] border bg-white p-4 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
          <SectionLabel>Your submission</SectionLabel>
          <div className="flex items-center gap-2.5">
            <div className="rounded-full flex items-center justify-center text-[11px] font-semibold" style={{ width: 28, height: 28, background: "var(--ws-50)", color: "var(--ws)" }}>
              {(profile?.full_name ?? "?").split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)}
            </div>
            <div className="text-[13px]" style={{ color: "var(--text)" }}>{profile?.full_name ?? "You"}</div>
          </div>
          <div className="text-[12px]" style={{ color: "var(--text-3)" }}>Submitting now</div>
          <div className="text-[12px] flex items-center gap-1.5">
            <span style={{ color: "var(--text-3)" }}>Will be assigned to</span>
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: ws?.colour ?? "var(--ws)" }} />
            <span className="font-medium" style={{ color: "var(--text)" }}>{ws?.name}</span>
          </div>
        </div>
      )}
    </aside>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-4 md:py-6">
      <div className="grid grid-cols-1 md:grid-cols-[3fr_2fr] gap-6">
        {/* LEFT */}
        <div className="space-y-6 min-w-0">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => navigate(`/portal/${workspaceSlug}`)}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>Submit a request</h1>
          </div>

          <StepTrack step={step} />

          {/* Step 1 */}
          {step === 1 && (
            <div className="rounded-[12px] border bg-white p-5 space-y-4" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="flex items-start gap-3">
                <div className="rounded-[10px] flex items-center justify-center shrink-0 font-bold" style={{ width: 32, height: 32, background: "color-mix(in srgb, var(--ws) 12%, transparent)", color: "var(--ws)" }}>
                  {service.name.slice(0, 1)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-semibold" style={{ fontFamily: "Sora, system-ui", fontSize: 18, color: "var(--text)" }}>{service.name}</h2>
                    {ws && <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: "var(--ws-50)", color: "var(--ws)" }}>{ws.short_name}</span>}
                  </div>
                </div>
              </div>
              {(service.description || service.short_description) && (
                <p className="text-[13px]" style={{ color: "var(--text-2)" }}>
                  {service.description || service.short_description}
                </p>
              )}
              {sla && (
                <div className="rounded-[8px] px-3.5 py-2.5 flex items-center gap-2 text-[12px]" style={{ background: "var(--surface-3)", color: "var(--text-3)" }}>
                  <Clock className="h-3.5 w-3.5" />
                  We aim to respond within <strong style={{ color: "var(--text-2)" }}>{formatMinutes(sla.response_medium)}</strong>
                  and resolve within <strong style={{ color: "var(--text-2)" }}>{formatMinutes(sla.resolution_medium)}</strong>.
                </div>
              )}
              {service.requires_approval && (
                <div className="text-[12px] rounded-[8px] px-3.5 py-2.5" style={{ background: "var(--warn-bg)", color: "var(--warn)" }}>
                  ⚠️ This service requires manager approval before work begins.
                </div>
              )}
              <button onClick={() => navigate(`/portal/${workspaceSlug}`)} className="text-[12px]" style={{ color: "var(--ws)" }}>
                Change service
              </button>
              <Button className="w-full h-[44px] rounded-[11px] text-[14px] font-semibold"
                style={{ background: "var(--ws)", color: "#fff", fontFamily: "Sora, system-ui" }}
                onClick={() => setStep(2)}>
                Continue →
              </Button>
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <div className="space-y-5">
              {/* Title */}
              <div>
                <FieldLabel large required>What do you need help with?</FieldLabel>
                <input
                  className="w-full rounded-[10px] border px-3.5 bg-white focus:outline-none focus:ring-[3px]"
                  style={{ height: 48, fontSize: 15, borderColor: "hsl(var(--border))", "--tw-ring-color": "color-mix(in srgb, var(--ws) 25%, transparent)" } as any}
                  placeholder="Describe your issue in a few words — e.g. 'Laptop won't connect to wi-fi'"
                  value={title} onChange={e => setTitle(e.target.value)}
                />
              </div>

              {/* Description */}
              <div>
                <FieldLabel large required>Tell us more</FieldLabel>
                <textarea
                  className="w-full rounded-[10px] border px-3.5 py-3 bg-white focus:outline-none focus:ring-[3px]"
                  style={{ minHeight: 120, fontSize: 14, lineHeight: 1.6, borderColor: "hsl(var(--border))", "--tw-ring-color": "color-mix(in srgb, var(--ws) 25%, transparent)" } as any}
                  placeholder="Provide as much detail as you can…"
                  value={description} onChange={e => setDescription(e.target.value)}
                />
                <p className="text-[11px] italic mt-1.5" style={{ color: "var(--text-3)" }}>The more detail you give, the faster we can help.</p>
              </div>

              {/* AI deflection (IT only) */}
              {showDeflection && (kbMatches.length > 0) && (
                <div className="rounded-[10px] p-3.5 space-y-2.5" style={{ background: "var(--ws-50)", borderLeft: "3px solid var(--ws)" }}>
                  <div className="flex items-center gap-2 text-[13px] font-semibold" style={{ color: "var(--ws)" }}>
                    <Zap className="h-4 w-4" /> Before you submit — we found some things that might help:
                  </div>
                  <div className="space-y-2">
                    {kbMatches.map(a => (
                      <div key={a.id} className="rounded-[8px] bg-white border p-3 flex items-start gap-3" style={{ borderColor: "hsl(var(--border))" }}>
                        <div className="flex-1 min-w-0">
                          <div className="text-[13px] font-medium truncate" style={{ color: "var(--text)" }}>{a.title}</div>
                          {a.summary && <div className="text-[12px] mt-0.5 line-clamp-1" style={{ color: "var(--text-3)" }}>{a.summary}</div>}
                        </div>
                        <button className="text-[11px] font-semibold whitespace-nowrap" style={{ color: "var(--ok)" }}>
                          This solved my problem ✓
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="text-right">
                    <a href="#after-deflection" className="text-[11px]" style={{ color: "var(--text-3)" }}>None of these help — continue to submit</a>
                  </div>
                </div>
              )}

              {/* Custom fields */}
              <div id="after-deflection" className="space-y-4">
                {formFields.map(f => renderField(f))}
              </div>

              {/* Attachments */}
              <div>
                <FieldLabel>Attachments</FieldLabel>
                <div
                  onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={e => { e.preventDefault(); setDragOver(false); onFileSelect(e.dataTransfer.files); }}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-[10px] flex flex-col items-center justify-center cursor-pointer transition-colors"
                  style={{
                    border: `2px dashed ${dragOver ? "var(--ws)" : "hsl(var(--border))"}`,
                    minHeight: 48, padding: "12px 16px",
                    background: dragOver ? "var(--ws-tint)" : "transparent",
                  }}
                >
                  <div className="flex items-center gap-2 text-[13px]" style={{ color: "var(--text-3)" }}>
                    <Upload className="h-4 w-4" style={{ color: "var(--text-4)" }} />
                    Attach files or drag and drop
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: "var(--text-4)" }}>PNG, JPG, PDF, DOCX up to 10MB</div>
                </div>
                <input ref={fileInputRef} type="file" multiple className="hidden" onChange={e => onFileSelect(e.target.files)} />
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {attachments.map((f, i) => (
                      <div key={i} className="flex items-center gap-2 rounded-[6px] px-2.5 py-1.5" style={{ background: "var(--surface-3)" }}>
                        <span className="font-mono text-[12px] max-w-[180px] truncate">{f.name}</span>
                        <span className="text-[11px]" style={{ color: "var(--text-3)" }}>{formatBytes(f.size)}</span>
                        <button onClick={e => { e.stopPropagation(); removeAttachment(i); }} className="hover:opacity-70" aria-label="Remove">
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Priority */}
              <div>
                <FieldLabel>Priority</FieldLabel>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { val: "medium", title: "Standard", sub: "Resolved within normal SLA times" },
                    { val: "low", title: "Low priority", sub: "No immediate urgency" },
                  ].map(p => {
                    const sel = priority === p.val;
                    return (
                      <button key={p.val} onClick={() => setPriority(p.val)}
                        className="text-left rounded-[10px] border p-3.5 relative transition-colors"
                        style={{
                          borderColor: sel ? "var(--ws)" : "hsl(var(--border))",
                          background: sel ? "var(--ws-tint)" : "white",
                        }}>
                        {sel && <Check className="absolute top-2 right-2 h-4 w-4" style={{ color: "var(--ws)" }} />}
                        <div className="text-[13px] font-semibold" style={{ color: "var(--text)" }}>{p.title}</div>
                        <div className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>{p.sub}</div>
                      </button>
                    );
                  })}
                </div>
                {isIT && (
                  <p className="text-[11px] mt-2" style={{ color: "var(--text-3)" }}>For urgent issues, contact IT directly by phone.</p>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="rounded-[10px]" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4 mr-1" /> Back
                </Button>
                <Button className="flex-1 h-[44px] rounded-[10px] font-semibold"
                  style={{ background: "var(--ws)", color: "#fff" }}
                  onClick={() => {
                    if (!title.trim() || !description.trim()) { toast.error("Title and description are required"); return; }
                    setStep(3);
                  }}>
                  Review →
                </Button>
              </div>
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="rounded-[12px] border bg-white p-5 space-y-4 relative" style={{ borderColor: "hsl(var(--border))" }}>
                <button onClick={() => setStep(2)} className="absolute top-4 right-4 text-[12px] font-semibold" style={{ color: "var(--ws)" }}>Edit</button>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>{service.name}</h3>
                  {ws && <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: "var(--ws-50)", color: "var(--ws)" }}>{ws.short_name}</span>}
                </div>
                <div>
                  <SectionLabel className="mb-1">Title</SectionLabel>
                  <div className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>{title}</div>
                </div>
                <div>
                  <SectionLabel className="mb-1">Description</SectionLabel>
                  <p className={`text-[13px] whitespace-pre-wrap ${descExpanded ? "" : "line-clamp-4"}`} style={{ color: "var(--text-2)" }}>
                    {description}
                  </p>
                  {description.split("\n").length > 4 || description.length > 280 ? (
                    <button onClick={() => setDescExpanded(v => !v)} className="text-[12px] mt-1" style={{ color: "var(--ws)" }}>
                      {descExpanded ? "Show less" : "Show more"}
                    </button>
                  ) : null}
                </div>
                {formFields.filter(f => customValues[f.field_key] && shouldShowField(f) && f.field_type !== "section_heading" && f.field_type !== "info_text").length > 0 && (
                  <div>
                    <SectionLabel className="mb-2">Form responses</SectionLabel>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {formFields.filter(f => customValues[f.field_key] && shouldShowField(f) && f.field_type !== "section_heading" && f.field_type !== "info_text").map(f => (
                        <div key={f.id}>
                          <div className="text-[11px] uppercase font-semibold" style={{ color: "var(--text-3)", letterSpacing: "0.04em" }}>{f.label}</div>
                          <div className="text-[13px]" style={{ color: "var(--text)" }}>{String(customValues[f.field_key])}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {attachments.length > 0 && (
                  <div>
                    <SectionLabel className="mb-2">Attachments</SectionLabel>
                    <div className="flex flex-wrap gap-2">
                      {attachments.map((f, i) => (
                        <div key={i} className="flex items-center gap-2 rounded-[6px] px-2.5 py-1.5" style={{ background: "var(--surface-3)" }}>
                          <span className="font-mono text-[12px] max-w-[180px] truncate">{f.name}</span>
                          <span className="text-[11px]" style={{ color: "var(--text-3)" }}>{formatBytes(f.size)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <SectionLabel className="mb-1">Priority</SectionLabel>
                  <span className="inline-block text-[11px] font-semibold rounded-full px-2.5 py-0.5 capitalize"
                    style={{ background: "var(--ws-50)", color: "var(--ws)" }}>
                    {priority === "medium" ? "Standard" : "Low"}
                  </span>
                </div>
              </div>

              <Button
                disabled={isSubmitting}
                onClick={handleSubmit}
                className="w-full rounded-[11px] font-semibold"
                style={{ height: 52, fontSize: 16, background: "var(--ws)", color: "#fff", fontFamily: "Sora, system-ui", opacity: isSubmitting ? 0.7 : 1 }}>
                {isSubmitting ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting…</>) : "Submit request →"}
              </Button>
              <div className="text-center text-[12px] flex items-center justify-center gap-1.5" style={{ color: "var(--text-3)" }}>
                Submitting to
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: ws?.colour ?? "var(--ws)" }} />
                <span style={{ color: "var(--text-2)", fontWeight: 500 }}>{ws?.name}</span>
              </div>
              <div className="flex justify-center">
                <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                  <ArrowLeft className="h-4 w-4 mr-1" /> Back to details
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT */}
        {ContextPanel}
      </div>
    </div>
  );
}
