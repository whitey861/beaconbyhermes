import { useEffect, useState, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { formatSchedule, calculateNextOccurrences, substituteTokens, type ScheduleConfig } from "@/lib/scheduleUtils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { CalendarClock, Play, Save, ArrowLeft, CalendarDays, Clock } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

const FREQUENCIES = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "fortnightly", label: "Fortnightly" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "biannual", label: "Every 6 Months" },
  { value: "annual", label: "Annually" },
  { value: "custom_cron", label: "Custom" },
];

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TOKENS = [
  { token: "{{date}}", example: "18 March 2026" },
  { token: "{{date_short}}", example: "18/03/26" },
  { token: "{{day}}", example: "Wednesday" },
  { token: "{{week}}", example: "Week 12" },
  { token: "{{week_range}}", example: "17–21 March 2026" },
  { token: "{{month}}", example: "March" },
  { token: "{{month_year}}", example: "March 2026" },
  { token: "{{quarter}}", example: "Q1 2026" },
  { token: "{{year}}", example: "2026" },
  { token: "{{financial_year}}", example: "FY2025-26" },
  { token: "{{run_number}}", example: "Run #14" },
];

interface TemplateForm {
  name: string;
  description: string;
  generates: "request" | "change";
  is_active: boolean;
  submitter_id: string;
  // Request fields
  request_title: string;
  request_description: string;
  request_itil_type: string;
  request_priority: string;
  request_service_id: string;
  request_assigned_to_id: string;
  request_assigned_team_id: string;
  request_tags: string;
  // Change fields
  change_title: string;
  change_description: string;
  change_type: string;
  change_risk_level: string;
  change_priority: string;
  change_assigned_to_id: string;
  change_implementation_plan: string;
  change_rollback_plan: string;
  change_test_plan: string;
  change_business_justification: string;
}

interface ScheduleForm {
  frequency: string;
  interval_value: number;
  days_of_week: number[];
  monthly_pattern: string;
  monthly_date: number;
  monthly_weekday: number;
  run_time: string;
  advance_notice_days: number;
  cron_expression: string;
  starts_at: string;
  ends_at: string;
  skip_on_weekends: boolean;
  notify_assignee: boolean;
  notify_team: boolean;
}

export default function ScheduledTaskFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { currentWorkspaceId } = useWorkspace();
  const { user } = useAuth();

  const [templateForm, setTemplateForm] = useState<TemplateForm>({
    name: "", description: "", generates: "request", is_active: true,
    submitter_id: user?.id || "",
    request_title: "", request_description: "", request_itil_type: "incident",
    request_priority: "medium", request_service_id: "", request_assigned_to_id: "",
    request_assigned_team_id: "", request_tags: "",
    change_title: "", change_description: "", change_type: "standard",
    change_risk_level: "low", change_priority: "medium", change_assigned_to_id: "",
    change_implementation_plan: "", change_rollback_plan: "",
    change_test_plan: "", change_business_justification: "",
  });

  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>({
    frequency: "weekly", interval_value: 1, days_of_week: [0],
    monthly_pattern: "specific_date", monthly_date: 1, monthly_weekday: 0,
    run_time: "08:00", advance_notice_days: 0, cron_expression: "",
    starts_at: new Date().toISOString().split("T")[0], ends_at: "",
    skip_on_weekends: false, notify_assignee: true, notify_team: false,
  });

  const [profiles, setProfiles] = useState<{ id: string; full_name: string }[]>([]);
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [services, setServices] = useState<{ id: string; name: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [scheduleId, setScheduleId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentWorkspaceId) return;
    Promise.all([
      supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
      supabase.from("workspace_teams").select("id, name").eq("workspace_id", currentWorkspaceId),
      supabase.from("catalogue_services").select("id, name").eq("workspace_id", currentWorkspaceId).eq("is_active", true),
    ]).then(([p, t, s]) => {
      setProfiles(p.data || []);
      setTeams(t.data || []);
      setServices(s.data || []);
    });

    if (isEdit) loadTemplate();
  }, [currentWorkspaceId, id]);

  async function loadTemplate() {
    const { data } = await supabase
      .from("scheduled_templates")
      .select(`*, scheduled_template_schedules (*)`)
      .eq("id", id!)
      .single();
    
    if (!data) { navigate("/agent/scheduled"); return; }
    const t = data as any;

    setTemplateForm({
      name: t.name || "", description: t.description || "",
      generates: t.generates, is_active: t.is_active,
      submitter_id: t.submitter_id || user?.id || "",
      request_title: t.request_title || "", request_description: t.request_description || "",
      request_itil_type: t.request_itil_type || "incident",
      request_priority: t.request_priority || "medium",
      request_service_id: t.request_service_id || "",
      request_assigned_to_id: t.request_assigned_to_id || "",
      request_assigned_team_id: t.request_assigned_team_id || "",
      request_tags: (t.request_tags || []).join(", "),
      change_title: t.change_title || "", change_description: t.change_description || "",
      change_type: t.change_type || "standard",
      change_risk_level: t.change_risk_level || "low",
      change_priority: t.change_priority || "medium",
      change_assigned_to_id: t.change_assigned_to_id || "",
      change_implementation_plan: t.change_implementation_plan || "",
      change_rollback_plan: t.change_rollback_plan || "",
      change_test_plan: t.change_test_plan || "",
      change_business_justification: t.change_business_justification || "",
    });

    if (t.scheduled_template_schedules?.length) {
      const s = t.scheduled_template_schedules[0];
      setScheduleId(s.id);
      setScheduleForm({
        frequency: s.frequency, interval_value: s.interval_value || 1,
        days_of_week: s.days_of_week || [0],
        monthly_pattern: s.monthly_pattern || "specific_date",
        monthly_date: s.monthly_date || 1, monthly_weekday: s.monthly_weekday || 0,
        run_time: s.run_time?.slice(0, 5) || "08:00",
        advance_notice_days: s.advance_notice_days || 0,
        cron_expression: s.cron_expression || "",
        starts_at: s.starts_at || new Date().toISOString().split("T")[0],
        ends_at: s.ends_at || "",
        skip_on_weekends: s.skip_on_weekends || false,
        notify_assignee: s.notify_assignee ?? true,
        notify_team: s.notify_team || false,
      });
    }
  }

  const scheduleConfig: ScheduleConfig = useMemo(() => ({
    frequency: scheduleForm.frequency,
    interval_value: scheduleForm.interval_value,
    days_of_week: scheduleForm.days_of_week,
    monthly_pattern: scheduleForm.monthly_pattern,
    monthly_date: scheduleForm.monthly_date,
    monthly_weekday: scheduleForm.monthly_weekday,
    run_time: scheduleForm.run_time,
    advance_notice_days: scheduleForm.advance_notice_days,
    cron_expression: scheduleForm.cron_expression,
    starts_at: scheduleForm.starts_at,
    ends_at: scheduleForm.ends_at || null,
    skip_on_weekends: scheduleForm.skip_on_weekends,
  }), [scheduleForm]);

  const nextOccurrences = useMemo(() => calculateNextOccurrences(scheduleConfig, 5), [scheduleConfig]);

  const previewTitle = useMemo(() => {
    const title = templateForm.generates === "request" ? templateForm.request_title : templateForm.change_title;
    return substituteTokens(title || templateForm.name, new Date(), 1);
  }, [templateForm.generates, templateForm.request_title, templateForm.change_title, templateForm.name]);

  async function handleSave(activate: boolean) {
    if (!templateForm.name.trim()) { toast.error("Template name is required"); return; }
    if (!currentWorkspaceId || !user) return;

    setSaving(true);
    try {
      const nextRun = nextOccurrences[0];
      const templatePayload: any = {
        workspace_id: currentWorkspaceId,
        name: templateForm.name.trim(),
        description: templateForm.description || null,
        generates: templateForm.generates,
        is_active: activate,
        submitter_id: templateForm.submitter_id || user.id,
        next_run_at: nextRun?.toISOString() || null,
        request_title: templateForm.request_title || null,
        request_description: templateForm.request_description || null,
        request_itil_type: templateForm.request_itil_type || null,
        request_priority: templateForm.request_priority || "medium",
        request_service_id: templateForm.request_service_id || null,
        request_assigned_to_id: templateForm.request_assigned_to_id || null,
        request_assigned_team_id: templateForm.request_assigned_team_id || null,
        request_custom_fields: {},
        request_tags: templateForm.request_tags ? templateForm.request_tags.split(",").map(s => s.trim()).filter(Boolean) : null,
        change_title: templateForm.change_title || null,
        change_description: templateForm.change_description || null,
        change_type: templateForm.change_type || null,
        change_risk_level: templateForm.change_risk_level || "low",
        change_priority: templateForm.change_priority || "medium",
        change_assigned_to_id: templateForm.change_assigned_to_id || null,
        change_implementation_plan: templateForm.change_implementation_plan || null,
        change_rollback_plan: templateForm.change_rollback_plan || null,
        change_test_plan: templateForm.change_test_plan || null,
        change_business_justification: templateForm.change_business_justification || null,
      };

      let templateId = id;

      if (isEdit) {
        await supabase.from("scheduled_templates").update(templatePayload).eq("id", id!);
      } else {
        templatePayload.created_by = user.id;
        const { data, error } = await supabase.from("scheduled_templates").insert(templatePayload).select("id").single();
        if (error) throw error;
        templateId = data.id;
      }

      // Save schedule
      const schedulePayload: any = {
        template_id: templateId,
        is_active: activate,
        frequency: scheduleForm.frequency,
        interval_value: scheduleForm.interval_value,
        days_of_week: scheduleForm.days_of_week,
        monthly_pattern: scheduleForm.monthly_pattern,
        monthly_date: scheduleForm.monthly_date,
        monthly_weekday: scheduleForm.monthly_weekday,
        run_time: scheduleForm.run_time,
        advance_notice_days: scheduleForm.advance_notice_days,
        cron_expression: scheduleForm.cron_expression || null,
        starts_at: scheduleForm.starts_at,
        ends_at: scheduleForm.ends_at || null,
        skip_on_weekends: scheduleForm.skip_on_weekends,
        notify_assignee: scheduleForm.notify_assignee,
        notify_team: scheduleForm.notify_team,
        next_run_at: nextRun?.toISOString() || null,
      };

      if (scheduleId) {
        await supabase.from("scheduled_template_schedules").update(schedulePayload).eq("id", scheduleId);
      } else {
        await supabase.from("scheduled_template_schedules").insert(schedulePayload);
      }

      toast.success(activate ? "Schedule saved & activated" : "Schedule saved as draft");
      navigate("/agent/scheduled");
    } catch (err: any) {
      toast.error("Failed to save: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  const updateTemplate = (key: keyof TemplateForm, value: any) => setTemplateForm(prev => ({ ...prev, [key]: value }));
  const updateSchedule = (key: keyof ScheduleForm, value: any) => setScheduleForm(prev => ({ ...prev, [key]: value }));

  const toggleDay = (day: number) => {
    setScheduleForm(prev => ({
      ...prev,
      days_of_week: prev.days_of_week.includes(day)
        ? prev.days_of_week.filter(d => d !== day)
        : [...prev.days_of_week, day].sort(),
    }));
  };

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pt-8 pb-12 space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/scheduled")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-[28px] font-semibold leading-tight" style={{ fontFamily: "var(--font-display, Sora, Inter, sans-serif)" }}>{isEdit ? "Edit Schedule" : "New Schedule"}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "var(--text-3)" }}>Configure automated request or change generation</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-6">
        {/* Left: Form */}
        <div className="space-y-6">
          {/* Section 1: Template Details */}
          <Card>
            <CardHeader><CardTitle className="text-base">Template Details</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Template Name *</Label>
                <Input value={templateForm.name} onChange={e => updateTemplate("name", e.target.value)} placeholder="e.g. Weekly Backup Check" />
              </div>
              <div className="space-y-2">
                <Label>Internal Description</Label>
                <Textarea value={templateForm.description} onChange={e => updateTemplate("description", e.target.value)} placeholder="What does this schedule do?" rows={2} />
              </div>
              <div className="space-y-2">
                <Label>Generates *</Label>
                <div className="flex gap-3">
                  {(["request", "change"] as const).map(g => (
                    <Button key={g} variant={templateForm.generates === g ? "default" : "outline"} onClick={() => updateTemplate("generates", g)} className="flex-1 gap-2">
                      {g === "request" ? "🎫 Request" : "🔄 Change"}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Submitter</Label>
                <Select value={templateForm.submitter_id} onValueChange={v => updateTemplate("submitter_id", v)}>
                  <SelectTrigger><SelectValue placeholder="Select submitter" /></SelectTrigger>
                  <SelectContent>{profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Template Content */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{templateForm.generates === "request" ? "Request Template" : "Change Template"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Token chips */}
              <div>
                <Label className="text-xs text-muted-foreground">Available tokens (click to copy):</Label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {TOKENS.map(t => (
                    <Badge key={t.token} variant="secondary" className="cursor-pointer text-xs hover:bg-accent"
                      title={`Example: ${t.example}`}
                      onClick={() => { navigator.clipboard.writeText(t.token); toast.success(`Copied ${t.token}`); }}>
                      {t.token}
                    </Badge>
                  ))}
                </div>
              </div>

              {templateForm.generates === "request" ? (
                <>
                  <div className="flex gap-3">
                    <div className="flex-1 space-y-2">
                      <Label>Request Type</Label>
                      <Select value={templateForm.request_itil_type} onValueChange={v => updateTemplate("request_itil_type", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="incident">Incident</SelectItem>
                          <SelectItem value="service_request">Service Request</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1 space-y-2">
                      <Label>Priority</Label>
                      <Select value={templateForm.request_priority} onValueChange={v => updateTemplate("request_priority", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="critical">Critical</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Title *</Label>
                    <Input value={templateForm.request_title} onChange={e => updateTemplate("request_title", e.target.value)} placeholder="Weekly Backup Tape Check — {{week_range}}" />
                  </div>
                  <div className="space-y-2">
                    <Label>Description *</Label>
                    <Textarea value={templateForm.request_description} onChange={e => updateTemplate("request_description", e.target.value)} rows={6} placeholder="Use tokens like {{date}} and {{run_number}}" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Assign to</Label>
                      <Select value={templateForm.request_assigned_to_id || "__none__"} onValueChange={v => updateTemplate("request_assigned_to_id", v === "__none__" ? "" : v)}>
                        <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Unassigned</SelectItem>
                          {profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Team</Label>
                      <Select value={templateForm.request_assigned_team_id || "__none__"} onValueChange={v => updateTemplate("request_assigned_team_id", v === "__none__" ? "" : v)}>
                        <SelectTrigger><SelectValue placeholder="No team" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">No team</SelectItem>
                          {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Catalogue Service</Label>
                    <Select value={templateForm.request_service_id || "__none__"} onValueChange={v => updateTemplate("request_service_id", v === "__none__" ? "" : v)}>
                      <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {services.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Tags (comma-separated)</Label>
                    <Input value={templateForm.request_tags} onChange={e => updateTemplate("request_tags", e.target.value)} placeholder="backup, weekly, scheduled" />
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>Change Type</Label>
                      <Select value={templateForm.change_type} onValueChange={v => updateTemplate("change_type", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="standard">Standard</SelectItem>
                          <SelectItem value="normal">Normal</SelectItem>
                          <SelectItem value="emergency">Emergency</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Risk Level</Label>
                      <Select value={templateForm.change_risk_level} onValueChange={v => updateTemplate("change_risk_level", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Priority</Label>
                      <Select value={templateForm.change_priority} onValueChange={v => updateTemplate("change_priority", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="critical">Critical</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Title *</Label>
                    <Input value={templateForm.change_title} onChange={e => updateTemplate("change_title", e.target.value)} placeholder="Monthly Windows Server Patching — {{month_year}}" />
                  </div>
                  <div className="space-y-2">
                    <Label>Description *</Label>
                    <Textarea value={templateForm.change_description} onChange={e => updateTemplate("change_description", e.target.value)} rows={4} />
                  </div>
                  <div className="space-y-2">
                    <Label>Business Justification</Label>
                    <Textarea value={templateForm.change_business_justification} onChange={e => updateTemplate("change_business_justification", e.target.value)} rows={3} />
                  </div>
                  <div className="space-y-2">
                    <Label>Implementation Plan</Label>
                    <Textarea value={templateForm.change_implementation_plan} onChange={e => updateTemplate("change_implementation_plan", e.target.value)} rows={4} />
                  </div>
                  <div className="space-y-2">
                    <Label>Rollback Plan</Label>
                    <Textarea value={templateForm.change_rollback_plan} onChange={e => updateTemplate("change_rollback_plan", e.target.value)} rows={3} />
                  </div>
                  <div className="space-y-2">
                    <Label>Test Plan</Label>
                    <Textarea value={templateForm.change_test_plan} onChange={e => updateTemplate("change_test_plan", e.target.value)} rows={3} />
                  </div>
                  <div className="space-y-2">
                    <Label>Assign to</Label>
                    <Select value={templateForm.change_assigned_to_id || "__none__"} onValueChange={v => updateTemplate("change_assigned_to_id", v === "__none__" ? "" : v)}>
                      <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Unassigned</SelectItem>
                        {profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Section 3: Schedule Configuration */}
          <Card>
            <CardHeader><CardTitle className="text-base">When should this run?</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {/* Frequency selector — large pills */}
              <div className="flex flex-wrap gap-2">
                {FREQUENCIES.map(f => {
                  const active = scheduleForm.frequency === f.value;
                  return (
                    <button
                      key={f.value}
                      onClick={() => updateSchedule("frequency", f.value)}
                      className="text-[12px] font-semibold transition-colors"
                      style={{
                        height: 36,
                        padding: "0 16px",
                        borderRadius: 999,
                        background: active ? "var(--ws)" : "white",
                        color: active ? "white" : "var(--text-2)",
                        border: active ? "1px solid var(--ws)" : "1px solid var(--border)",
                      }}
                    >{f.label}</button>
                  );
                })}
              </div>

              {/* Frequency-specific options */}
              {scheduleForm.frequency === "daily" && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Label className="shrink-0">Repeat every</Label>
                    <Input type="number" min={1} max={30} value={scheduleForm.interval_value} onChange={e => updateSchedule("interval_value", parseInt(e.target.value) || 1)} className="w-20" />
                    <span className="text-sm text-muted-foreground">days</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox checked={scheduleForm.skip_on_weekends} onCheckedChange={v => updateSchedule("skip_on_weekends", !!v)} id="skipWeekends" />
                    <label htmlFor="skipWeekends" className="text-sm">Skip weekends</label>
                  </div>
                </div>
              )}

              {(scheduleForm.frequency === "weekly" || scheduleForm.frequency === "fortnightly") && (
                <div className="space-y-3">
                  {scheduleForm.frequency === "weekly" && (
                    <div className="flex items-center gap-3">
                      <Label className="shrink-0">Repeat every</Label>
                      <Input type="number" min={1} max={12} value={scheduleForm.interval_value} onChange={e => updateSchedule("interval_value", parseInt(e.target.value) || 1)} className="w-20" />
                      <span className="text-sm text-muted-foreground">weeks</span>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label>On these days</Label>
                    <div className="flex gap-1.5">
                      {DAY_LABELS.map((label, idx) => {
                        const active = scheduleForm.days_of_week.includes(idx);
                        return (
                          <button
                            key={idx}
                            onClick={() => toggleDay(idx)}
                            className="text-[12px] font-semibold transition-colors"
                            style={{
                              height: 36, width: 36, borderRadius: 999,
                              background: active ? "var(--ws)" : "white",
                              color: active ? "white" : "var(--text-2)",
                              border: active ? "1px solid var(--ws)" : "1px solid var(--border)",
                            }}
                          >{label.slice(0, 2)}</button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {(scheduleForm.frequency === "monthly" || scheduleForm.frequency === "quarterly" || scheduleForm.frequency === "biannual") && (
                <div className="space-y-3">
                  {scheduleForm.frequency === "monthly" && (
                    <div className="flex items-center gap-3">
                      <Label className="shrink-0">Repeat every</Label>
                      <Input type="number" min={1} max={12} value={scheduleForm.interval_value} onChange={e => updateSchedule("interval_value", parseInt(e.target.value) || 1)} className="w-20" />
                      <span className="text-sm text-muted-foreground">months</span>
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label>Day of month</Label>
                    <Select value={scheduleForm.monthly_pattern} onValueChange={v => updateSchedule("monthly_pattern", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="specific_date">On a specific date</SelectItem>
                        <SelectItem value="first_weekday">First weekday of the month</SelectItem>
                        <SelectItem value="last_weekday">Last weekday of the month</SelectItem>
                        <SelectItem value="first_business_day">First business day</SelectItem>
                        <SelectItem value="last_business_day">Last business day</SelectItem>
                      </SelectContent>
                    </Select>
                    {scheduleForm.monthly_pattern === "specific_date" && (
                      <Input type="number" min={1} max={28} value={scheduleForm.monthly_date} onChange={e => updateSchedule("monthly_date", parseInt(e.target.value) || 1)} className="w-24" />
                    )}
                    {(scheduleForm.monthly_pattern === "first_weekday" || scheduleForm.monthly_pattern === "last_weekday") && (
                      <Select value={String(scheduleForm.monthly_weekday)} onValueChange={v => updateSchedule("monthly_weekday", parseInt(v))}>
                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {DAY_LABELS.map((label, idx) => <SelectItem key={idx} value={String(idx)}>{label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              )}

              {scheduleForm.frequency === "annual" && (
                <p className="text-sm text-muted-foreground">The start date below determines the annual month and day.</p>
              )}

              {scheduleForm.frequency === "custom_cron" && (
                <div className="space-y-2">
                  <Label>Cron Expression (5-part)</Label>
                  <Input value={scheduleForm.cron_expression} onChange={e => updateSchedule("cron_expression", e.target.value)} placeholder="0 8 * * 1" />
                  <p className="text-xs text-muted-foreground">Precision to the exact minute is not guaranteed. The schedule checker runs approximately every 15 minutes.</p>
                </div>
              )}

              <Separator />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Time of day (AEST)</Label>
                  <Input type="time" value={scheduleForm.run_time} onChange={e => updateSchedule("run_time", e.target.value)} step={900} />
                </div>
                <div className="space-y-2">
                  <Label>Advance notice (days)</Label>
                  <Input type="number" min={0} max={60} value={scheduleForm.advance_notice_days} onChange={e => updateSchedule("advance_notice_days", parseInt(e.target.value) || 0)} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start date</Label>
                  <Input type="date" value={scheduleForm.starts_at} onChange={e => updateSchedule("starts_at", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>End date (optional)</Label>
                  <Input type="date" value={scheduleForm.ends_at} onChange={e => updateSchedule("ends_at", e.target.value)} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 4: Notifications */}
          <Card>
            <CardHeader><CardTitle className="text-base">Notifications</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Notify assigned agent</Label>
                <Switch checked={scheduleForm.notify_assignee} onCheckedChange={v => updateSchedule("notify_assignee", v)} />
              </div>
              <div className="flex items-center justify-between">
                <Label>Notify assigned team</Label>
                <Switch checked={scheduleForm.notify_team} onCheckedChange={v => updateSchedule("notify_team", v)} />
              </div>
              <p className="text-xs text-muted-foreground">Schedules run when an IT agent has Beacon open. For critical daily schedules, ensure the app is open at the scheduled time.</p>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={() => handleSave(true)} disabled={saving} className="gap-2 flex-1 sm:flex-none">
              <Play className="h-4 w-4" /> {saving ? "Saving..." : "Save & Activate"}
            </Button>
            <Button variant="outline" onClick={() => handleSave(false)} disabled={saving} className="gap-2">
              <Save className="h-4 w-4" /> Save as Draft
            </Button>
            <Button variant="ghost" onClick={() => navigate("/agent/scheduled")}>Cancel</Button>
          </div>
        </div>

        {/* Right: Preview */}
        <div>
          <div
            className="sticky top-4 bg-white p-4 space-y-5"
            style={{ borderRadius: 12, border: "1px solid var(--border)" }}
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-3)" }}>Schedule summary</p>
              <p className="text-[14px]" style={{ color: "var(--text)" }}>{formatSchedule(scheduleConfig)}</p>
            </div>

            <div className="border-t pt-4" style={{ borderColor: "var(--border)" }}>
              <p className="text-[11px] font-semibold uppercase tracking-wide mb-2 flex items-center gap-1.5" style={{ color: "var(--text-3)" }}>
                <CalendarDays className="h-3 w-3" /> Next 5 occurrences
              </p>
              {nextOccurrences.length === 0 ? (
                <p className="text-[12px]" style={{ color: "var(--text-3)" }}>Configure a schedule to see upcoming dates</p>
              ) : (
                <ol className="space-y-1.5">
                  {nextOccurrences.map((d, i) => (
                    <li key={i} className="text-[12px] flex gap-2" style={{ color: "var(--text-2)" }}>
                      <span style={{ color: "var(--text-4)", width: 16 }}>{i + 1}.</span>
                      <span style={{ fontFamily: "var(--font-mono, ui-monospace, monospace)" }}>{format(d, "EEE d MMM yyyy · HH:mm")}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="border-t pt-4" style={{ borderColor: "var(--border)" }}>
              <p className="text-[11px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-3)" }}>Generated title preview</p>
              <div className="flex items-start gap-2">
                <span className="inline-flex items-center px-2 h-[20px] rounded text-[10px] font-semibold uppercase tracking-wide shrink-0" style={{ background: "var(--surface-3)", color: "var(--text-3)" }}>Example</span>
                <p className="text-[13px] italic" style={{ color: "var(--text-3)" }}>{previewTitle || "—"}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
