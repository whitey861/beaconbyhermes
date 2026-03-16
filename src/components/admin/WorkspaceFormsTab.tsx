import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, GripVertical, Trash2, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const FIELD_TYPES = ["text", "textarea", "select", "checkbox", "date", "number", "email", "file"];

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
      <div className="flex items-center gap-2 flex-wrap">
        {schemas.map(s => (
          <Button key={s.id} size="sm" variant={selectedSchema === s.id ? "default" : "outline"} className="h-7 text-xs" onClick={() => setSelectedSchema(s.id)}>
            {s.name}
          </Button>
        ))}
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowNew(true)}><Plus className="h-3 w-3 mr-1" /> New Schema</Button>
      </div>

      {selectedSchema && (
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Fields</CardTitle>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPreview(!preview)}><Eye className="h-3 w-3 mr-1" /> {preview ? "Editor" : "Preview"}</Button>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowAddField(true)}><Plus className="h-3 w-3 mr-1" /> Add Field</Button>
            </div>
          </CardHeader>
          <CardContent>
            {preview ? (
              <div className="space-y-3 p-3 border rounded bg-muted/30">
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
            ) : (
              <div className="space-y-1">
                {schemaFields.map(f => (
                  <div key={f.id} className="flex items-center justify-between text-xs border-b pb-1">
                    <div className="flex items-center gap-2">
                      <GripVertical className="h-3 w-3 text-muted-foreground" />
                      <span className="font-medium">{f.label}</span>
                      <Badge variant="outline" className="text-[9px]">{f.field_type}</Badge>
                      <span className="text-muted-foreground font-mono">{f.field_key}</span>
                      {f.is_required && <Badge variant="destructive" className="text-[8px]">Required</Badge>}
                    </div>
                    <Button size="sm" variant="ghost" className="h-5 w-5 p-0 text-destructive" onClick={() => deleteField(f.id)}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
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
