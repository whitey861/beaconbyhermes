import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, GripVertical, Trash2, Eye, Type, AlignLeft, ChevronDown, CheckSquare, Calendar, Hash, Mail, Paperclip } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const FIELD_TYPES = ["text", "textarea", "select", "checkbox", "date", "number", "email", "file"];
const FIELD_ICONS: Record<string, any> = {
  text: Type, textarea: AlignLeft, select: ChevronDown, checkbox: CheckSquare,
  date: Calendar, number: Hash, email: Mail, file: Paperclip,
};

interface Props { workspaceId: string; }

export default function WorkspaceFormsTab({ workspaceId }: Props) {
  const [schemas, setSchemas] = useState<any[]>([]);
  const [fields, setFields] = useState<any[]>([]);
  const [selectedSchema, setSelectedSchema] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newSchema, setNewSchema] = useState({ name: "", description: "" });
  const [showAddField, setShowAddField] = useState(false);
  const [newField, setNewField] = useState({ label: "", field_key: "", field_type: "text", placeholder: "", help_text: "", is_required: false, options: "[]" });
  const [preview, setPreview] = useState(false);
  const { toast } = useToast();

  const fetch = () => {
    supabase.from("form_schemas").select("*").eq("workspace_id", workspaceId).order("name").then(r => {
      setSchemas(r.data ?? []);
      if (r.data?.length && !selectedSchema) setSelectedSchema(r.data[0].id);
    });
    supabase.from("form_fields").select("*").order("sort_order").then(r => setFields(r.data ?? []));
  };
  useEffect(fetch, [workspaceId]);

  const schemaFields = fields.filter(f => f.schema_id === selectedSchema);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);
  const activeField = schemaFields.find(f => f.id === activeFieldId) ?? null;

  const createSchema = async () => {
    await supabase.from("form_schemas").insert({ ...newSchema, workspace_id: workspaceId });
    toast({ title: "Form schema created" }); setShowNew(false); setNewSchema({ name: "", description: "" }); fetch();
  };

  const addField = async () => {
    const key = newField.field_key || newField.label.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
    let opts: any[] = [];
    try { opts = JSON.parse(newField.options); } catch { opts = []; }
    await supabase.from("form_fields").insert({
      schema_id: selectedSchema, label: newField.label, field_key: key, field_type: newField.field_type,
      placeholder: newField.placeholder || null, help_text: newField.help_text || null,
      is_required: newField.is_required, options: opts, sort_order: schemaFields.length,
    });
    toast({ title: "Field added" }); setShowAddField(false);
    setNewField({ label: "", field_key: "", field_type: "text", placeholder: "", help_text: "", is_required: false, options: "[]" }); fetch();
  };

  const deleteField = async (id: string) => {
    await supabase.from("form_fields").delete().eq("id", id);
    fetch();
  };

  return (
    <div className="space-y-4">
      {/* Schema selector — underline tabs */}
      <div className="flex items-center gap-1 border-b overflow-x-auto" style={{ borderColor: "var(--border)" }}>
        {schemas.map(s => (
          <button
            key={s.id}
            onClick={() => { setSelectedSchema(s.id); setActiveFieldId(null); }}
            className="relative px-3 py-2 text-[13px] font-medium whitespace-nowrap"
            style={{ color: selectedSchema === s.id ? "var(--ws)" : "var(--text-3)" }}
          >
            {s.name}
            {selectedSchema === s.id && <span className="absolute left-0 right-0 -bottom-px h-[2px]" style={{ background: "var(--ws)" }} />}
          </button>
        ))}
        <button
          onClick={() => setShowNew(true)}
          className="px-3 py-2 text-[12px] font-medium ml-1 inline-flex items-center gap-1"
          style={{ color: "var(--ws)" }}
        >
          <Plus className="h-3.5 w-3.5" /> New Schema
        </button>
      </div>

      {selectedSchema && (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
          {/* Left: field list */}
          <div className="rounded-[12px] border bg-white flex flex-col overflow-hidden" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between px-3 py-2 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-3)" }}>Fields</span>
              <button onClick={() => setPreview(!preview)} className="text-[11px] font-medium inline-flex items-center gap-1" style={{ color: "var(--ws)" }}>
                <Eye className="h-3 w-3" /> {preview ? "Editor" : "Preview"}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {schemaFields.map(f => {
                const Icon = FIELD_ICONS[f.field_type] ?? Type;
                const active = activeFieldId === f.id;
                return (
                  <div
                    key={f.id}
                    onClick={() => setActiveFieldId(f.id)}
                    className="flex items-center gap-2 h-10 px-3 cursor-pointer border-b last:border-b-0 transition-colors"
                    style={{
                      borderColor: "var(--border)",
                      background: active ? "var(--ws-tint)" : "transparent",
                      borderLeft: active ? "3px solid var(--ws)" : "3px solid transparent",
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0" style={{ color: "var(--ws)" }} />
                    <span className="text-[13px] font-medium truncate flex-1" style={{ color: "var(--text)" }}>{f.label}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: "var(--surface-3)", color: "var(--text-3)" }}>{f.field_type}</span>
                    {f.is_required && <span className="text-[10px]" style={{ color: "var(--danger, #DC2626)" }}>*</span>}
                    <GripVertical className="h-3 w-3" style={{ color: "var(--text-4)" }} />
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setShowAddField(true)}
              className="w-full h-9 flex items-center justify-center gap-1.5 text-[12px] font-medium text-white border-t"
              style={{ background: "var(--ws)", borderColor: "var(--border)" }}
            >
              <Plus className="h-3.5 w-3.5" /> Add field
            </button>
          </div>

          {/* Right: editor / preview */}
          <div className="rounded-[14px] border bg-white p-5" style={{ borderColor: "var(--border)" }}>
            {preview ? (
              <div className="space-y-3">
                {schemaFields.map(f => (
                  <div key={f.id}>
                    <Label className="text-xs">{f.label} {f.is_required && <span className="text-destructive">*</span>}</Label>
                    {f.help_text && <p className="text-[10px] text-muted-foreground">{f.help_text}</p>}
                    {f.field_type === "textarea" ? <Textarea placeholder={f.placeholder ?? ""} className="text-xs h-16" readOnly /> :
                     f.field_type === "select" ? (
                      <Select><SelectTrigger className="h-8 text-xs"><SelectValue placeholder={f.placeholder ?? "Select..."} /></SelectTrigger>
                        <SelectContent>{((f.options as any[]) ?? []).map((o: any, i: number) => <SelectItem key={i} value={o.value ?? o}>{o.label ?? o}</SelectItem>)}</SelectContent>
                      </Select>
                     ) : f.field_type === "checkbox" ? <div className="flex items-center gap-1"><Switch /><span className="text-xs">{f.placeholder}</span></div> :
                     <Input type={f.field_type} placeholder={f.placeholder ?? ""} className="h-8 text-xs" readOnly />}
                  </div>
                ))}
              </div>
            ) : activeField ? (
              <div className="space-y-5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--text-3)" }}>Basics</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label className="text-xs">Label</Label><Input value={activeField.label} readOnly className="h-9 text-sm" /></div>
                    <div><Label className="text-xs">Field Key</Label><Input value={activeField.field_key} readOnly className="h-9 text-sm font-mono" /></div>
                  </div>
                  <div className="mt-3">
                    <Label className="text-xs">Type</Label>
                    <Input value={activeField.field_type} readOnly className="h-9 text-sm capitalize" />
                  </div>
                </div>
                <div className="border-t pt-4" style={{ borderColor: "var(--border)" }}>
                  <p className="text-[11px] font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--text-3)" }}>Help & Validation</p>
                  <div className="space-y-3">
                    <div><Label className="text-xs">Placeholder</Label><Input value={activeField.placeholder ?? ""} readOnly className="h-9 text-sm" /></div>
                    <div><Label className="text-xs">Help Text</Label><Input value={activeField.help_text ?? ""} readOnly className="h-9 text-sm" /></div>
                    <div className="flex items-center gap-2"><Switch checked={activeField.is_required} disabled /><Label className="text-xs">Required</Label></div>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: "var(--border)" }}>
                  <Button variant="outline" size="sm" className="h-9 text-destructive" onClick={() => deleteField(activeField.id)}>
                    <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-[13px]" style={{ color: "var(--text-3)" }}>
                Select a field to edit, or add a new one.
              </div>
            )}
          </div>
        </div>
      )}

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">New Form Schema</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Name</Label><Input value={newSchema.name} onChange={e => setNewSchema({ ...newSchema, name: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Description</Label><Input value={newSchema.description} onChange={e => setNewSchema({ ...newSchema, description: e.target.value })} className="h-8 text-xs" /></div>
            <Button size="sm" className="w-full" onClick={createSchema}>Create</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddField} onOpenChange={setShowAddField}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">Add Field</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Label</Label><Input value={newField.label} onChange={e => setNewField({ ...newField, label: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Field Key</Label><Input value={newField.field_key} onChange={e => setNewField({ ...newField, field_key: e.target.value })} className="h-8 text-xs font-mono" placeholder="auto-generated" /></div>
            <div><Label className="text-xs">Type</Label>
              <Select value={newField.field_type} onValueChange={v => setNewField({ ...newField, field_type: v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{FIELD_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Placeholder</Label><Input value={newField.placeholder} onChange={e => setNewField({ ...newField, placeholder: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Help Text</Label><Input value={newField.help_text} onChange={e => setNewField({ ...newField, help_text: e.target.value })} className="h-8 text-xs" /></div>
            {newField.field_type === "select" && <div><Label className="text-xs">Options (JSON array)</Label><Textarea value={newField.options} onChange={e => setNewField({ ...newField, options: e.target.value })} className="text-xs h-16 font-mono" /></div>}
            <div className="flex items-center gap-2"><Switch checked={newField.is_required} onCheckedChange={v => setNewField({ ...newField, is_required: v })} /><Label className="text-xs">Required</Label></div>
            <Button size="sm" className="w-full" onClick={addField}>Add Field</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
