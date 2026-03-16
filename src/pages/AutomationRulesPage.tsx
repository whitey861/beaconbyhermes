import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, Trash2, GripVertical, Zap, Play, Pencil } from "lucide-react";

const TRIGGER_EVENTS = [
  { value: "request_created", label: "Request Created" },
  { value: "status_changed", label: "Request Status Changed" },
  { value: "request_assigned", label: "Request Assigned" },
  { value: "sla_response_breached", label: "SLA Response Breached" },
  { value: "sla_resolution_breached", label: "SLA Resolution Breached" },
  { value: "request_resolved", label: "Request Resolved" },
  { value: "approval_required", label: "Approval Required" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const CONDITION_FIELDS = [
  { value: "priority", label: "Priority" },
  { value: "service", label: "Service" },
  { value: "catalogue_group", label: "Catalogue Group" },
  { value: "requester_department", label: "Requester Department" },
  { value: "source", label: "Source" },
  { value: "assigned_to", label: "Assigned To" },
  { value: "status", label: "Status" },
  { value: "itil_type", label: "ITIL Type" },
];

const OPERATORS = [
  { value: "is", label: "is" },
  { value: "is_not", label: "is not" },
  { value: "is_empty", label: "is empty" },
  { value: "is_not_empty", label: "is not empty" },
  { value: "contains", label: "contains" },
];

const ACTION_TYPES = [
  { value: "assign_agent", label: "Assign to Agent" },
  { value: "assign_team", label: "Assign to Team" },
  { value: "set_priority", label: "Set Priority" },
  { value: "set_status", label: "Set Status" },
  { value: "add_tag", label: "Add Tag" },
  { value: "add_internal_note", label: "Add Internal Note" },
  { value: "send_notification", label: "Send Notification" },
  { value: "request_approval", label: "Request Approval" },
];

interface Condition {
  field: string;
  operator: string;
  value: string;
}

interface Action {
  type: string;
  config: string;
}

interface RuleForm {
  name: string;
  description: string;
  is_active: boolean;
  trigger_event: string;
  conditions: Condition[];
  actions: Action[];
}

const emptyRule: RuleForm = {
  name: "",
  description: "",
  is_active: true,
  trigger_event: "request_created",
  conditions: [],
  actions: [],
};

export default function AutomationRulesPage() {
  const { currentWorkspaceId } = useWorkspace();
  const { user } = useAuth();
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RuleForm>(emptyRule);
  const [testResults, setTestResults] = useState<any[] | null>(null);

  useEffect(() => {
    if (currentWorkspaceId) loadRules();
  }, [currentWorkspaceId]);

  const loadRules = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("automation_rules")
      .select("*")
      .eq("workspace_id", currentWorkspaceId!)
      .order("sort_order");
    if (data) setRules(data);
    setLoading(false);
  };

  const openEditor = (rule?: any) => {
    if (rule) {
      setEditingId(rule.id);
      setForm({
        name: rule.name,
        description: rule.description ?? "",
        is_active: rule.is_active,
        trigger_event: rule.trigger_event ?? "request_created",
        conditions: (rule.conditions as Condition[]) ?? [],
        actions: (rule.actions as Action[]) ?? [],
      });
    } else {
      setEditingId(null);
      setForm(emptyRule);
    }
    setTestResults(null);
    setShowEditor(true);
  };

  const handleSave = async () => {
    if (!currentWorkspaceId || !form.name.trim()) return;
    const payload = {
      name: form.name,
      description: form.description || null,
      is_active: form.is_active,
      trigger_event: form.trigger_event,
      conditions: form.conditions as any,
      actions: form.actions as any,
      workspace_id: currentWorkspaceId,
    };

    if (editingId) {
      const { error } = await supabase.from("automation_rules").update(payload).eq("id", editingId);
      if (error) { toast.error(error.message); return; }
    } else {
      const { error } = await supabase.from("automation_rules").insert(payload);
      if (error) { toast.error(error.message); return; }
    }
    toast.success(editingId ? "Rule updated" : "Rule created");
    setShowEditor(false);
    loadRules();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("automation_rules").delete().eq("id", id);
    toast.success("Rule deleted");
    loadRules();
  };

  const handleToggleActive = async (id: string, active: boolean) => {
    await supabase.from("automation_rules").update({ is_active: active }).eq("id", id);
    loadRules();
  };

  const handleTestRule = async () => {
    if (!currentWorkspaceId) return;
    const { data } = await supabase
      .from("requests")
      .select("id, request_number, title, priority, source")
      .eq("workspace_id", currentWorkspaceId)
      .order("created_at", { ascending: false })
      .limit(5);

    if (data) {
      const matched = data.filter(req => {
        return form.conditions.every(cond => {
          const fieldVal = (req as any)[cond.field] ?? "";
          if (cond.operator === "is") return String(fieldVal).toLowerCase() === cond.value.toLowerCase();
          if (cond.operator === "is_not") return String(fieldVal).toLowerCase() !== cond.value.toLowerCase();
          if (cond.operator === "is_empty") return !fieldVal;
          if (cond.operator === "is_not_empty") return !!fieldVal;
          if (cond.operator === "contains") return String(fieldVal).toLowerCase().includes(cond.value.toLowerCase());
          return true;
        });
      });
      setTestResults(matched);
    }
  };

  const addCondition = () => setForm(f => ({ ...f, conditions: [...f.conditions, { field: "priority", operator: "is", value: "" }] }));
  const removeCondition = (i: number) => setForm(f => ({ ...f, conditions: f.conditions.filter((_, idx) => idx !== i) }));
  const updateCondition = (i: number, patch: Partial<Condition>) =>
    setForm(f => ({ ...f, conditions: f.conditions.map((c, idx) => idx === i ? { ...c, ...patch } : c) }));

  const addAction = () => setForm(f => ({ ...f, actions: [...f.actions, { type: "set_priority", config: "" }] }));
  const removeAction = (i: number) => setForm(f => ({ ...f, actions: f.actions.filter((_, idx) => idx !== i) }));
  const updateAction = (i: number, patch: Partial<Action>) =>
    setForm(f => ({ ...f, actions: f.actions.map((a, idx) => idx === i ? { ...a, ...patch } : a) }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Automation Rules</h1>
          <p className="text-sm text-muted-foreground">Automate request routing, notifications, and actions</p>
        </div>
        <Button size="sm" onClick={() => openEditor()}>
          <Plus className="h-3.5 w-3.5 mr-1" /> New Rule
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : rules.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No automation rules configured yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {rules.map(rule => (
            <Card key={rule.id}>
              <CardContent className="p-4 flex items-center gap-3">
                <GripVertical className="h-4 w-4 text-muted-foreground/50 shrink-0" />
                <Zap className={`h-4 w-4 shrink-0 ${rule.is_active ? "text-accent" : "text-muted-foreground/30"}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{rule.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant="secondary" className="text-[10px]">
                      {TRIGGER_EVENTS.find(t => t.value === rule.trigger_event)?.label ?? rule.trigger_event}
                    </Badge>
                    <span className="text-2xs text-muted-foreground">
                      {(rule.conditions as any[])?.length ?? 0} conditions · {(rule.actions as any[])?.length ?? 0} actions
                    </span>
                  </div>
                </div>
                <Switch checked={rule.is_active} onCheckedChange={v => handleToggleActive(rule.id, v)} />
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditor(rule)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(rule.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Rule Editor Dialog */}
      <Dialog open={showEditor} onOpenChange={setShowEditor}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Rule" : "New Automation Rule"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Rule Name</Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="h-8 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Trigger Event</Label>
                <Select value={form.trigger_event} onValueChange={v => setForm(f => ({ ...f, trigger_event: v }))}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TRIGGER_EVENTS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="text-sm min-h-[40px]" />
            </div>

            <div className="flex items-center gap-2">
              <Switch checked={form.is_active} onCheckedChange={v => setForm(f => ({ ...f, is_active: v }))} />
              <Label className="text-xs">Active</Label>
            </div>

            {/* Conditions */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs flex items-center justify-between">
                  Conditions — Run when ALL are true
                  <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={addCondition}><Plus className="h-3 w-3 mr-1" /> Add</Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {form.conditions.length === 0 && <p className="text-xs text-muted-foreground">No conditions — rule runs on every trigger.</p>}
                {form.conditions.map((cond, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <GripVertical className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />
                    <Select value={cond.field} onValueChange={v => updateCondition(i, { field: v })}>
                      <SelectTrigger className="h-7 text-[11px] w-36"><SelectValue /></SelectTrigger>
                      <SelectContent>{CONDITION_FIELDS.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}</SelectContent>
                    </Select>
                    <Select value={cond.operator} onValueChange={v => updateCondition(i, { operator: v })}>
                      <SelectTrigger className="h-7 text-[11px] w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>{OPERATORS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                    </Select>
                    {!["is_empty", "is_not_empty"].includes(cond.operator) && (
                      <Input value={cond.value} onChange={e => updateCondition(i, { value: e.target.value })} className="h-7 text-[11px] flex-1" placeholder="Value" />
                    )}
                    <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => removeCondition(i)}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Actions */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs flex items-center justify-between">
                  Actions — Then do ALL of these
                  <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={addAction}><Plus className="h-3 w-3 mr-1" /> Add</Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {form.actions.length === 0 && <p className="text-xs text-muted-foreground">No actions configured.</p>}
                {form.actions.map((act, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <GripVertical className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />
                    <Select value={act.type} onValueChange={v => updateAction(i, { type: v })}>
                      <SelectTrigger className="h-7 text-[11px] w-40"><SelectValue /></SelectTrigger>
                      <SelectContent>{ACTION_TYPES.map(a => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}</SelectContent>
                    </Select>
                    <Input value={act.config} onChange={e => updateAction(i, { config: e.target.value })} className="h-7 text-[11px] flex-1" placeholder="Configuration value" />
                    <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => removeAction(i)}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Test */}
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" className="text-xs" onClick={handleTestRule}>
                <Play className="h-3 w-3 mr-1" /> Test Rule
              </Button>
              <span className="text-2xs text-muted-foreground">Tests conditions against the last 5 requests (no actions executed)</span>
            </div>
            {testResults !== null && (
              <div className="border rounded-md p-3 space-y-1">
                <p className="text-xs font-medium">{testResults.length} of 5 requests matched</p>
                {testResults.map(r => (
                  <div key={r.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="text-[10px] font-mono">{r.request_number}</Badge>
                    <span className="truncate">{r.title}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditor(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!form.name.trim()}>Save Rule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
