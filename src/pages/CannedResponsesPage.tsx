import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { RichTextEditor } from "@/components/RichTextEditor";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search, Eye } from "lucide-react";

const MERGE_FIELDS = [
  "{{request_number}}", "{{requester_name}}", "{{requester_first_name}}",
  "{{agent_name}}", "{{priority}}", "{{resolution_due}}",
  "{{workspace_name}}", "{{service_name}}",
];

const EXAMPLE_VALUES: Record<string, string> = {
  "{{request_number}}": "IT-00042",
  "{{requester_name}}": "Jane Smith",
  "{{requester_first_name}}": "Jane",
  "{{agent_name}}": "John Agent",
  "{{priority}}": "Medium",
  "{{resolution_due}}": "18 Mar 2026",
  "{{workspace_name}}": "IT Services",
  "{{service_name}}": "Password Reset",
};

function substituteMergeFields(body: string, values: Record<string, string>) {
  let result = body;
  for (const [k, v] of Object.entries(values)) {
    result = result.replaceAll(k, v);
  }
  return result;
}

export default function CannedResponsesPage() {
  const { currentWorkspaceId } = useWorkspace();
  const { user } = useAuth();
  const [responses, setResponses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showEditor, setShowEditor] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formBody, setFormBody] = useState("");

  useEffect(() => {
    if (currentWorkspaceId) loadResponses();
  }, [currentWorkspaceId]);

  const loadResponses = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("canned_responses")
      .select("*")
      .eq("workspace_id", currentWorkspaceId!)
      .order("name");
    if (data) setResponses(data);
    setLoading(false);
  };

  const openEditor = (item?: any) => {
    if (item) {
      setEditingId(item.id);
      setFormName(item.name);
      setFormBody(item.body);
    } else {
      setEditingId(null);
      setFormName("");
      setFormBody("");
    }
    setShowEditor(true);
  };

  const handleSave = async () => {
    if (!currentWorkspaceId || !formName.trim()) return;
    const payload = { name: formName, body: formBody, workspace_id: currentWorkspaceId, created_by: user?.id };

    if (editingId) {
      const { error } = await supabase.from("canned_responses").update({ name: formName, body: formBody }).eq("id", editingId);
      if (error) { toast.error(error.message); return; }
    } else {
      const { error } = await supabase.from("canned_responses").insert(payload);
      if (error) { toast.error(error.message); return; }
    }
    toast.success(editingId ? "Updated" : "Created");
    setShowEditor(false);
    loadResponses();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("canned_responses").delete().eq("id", id);
    toast.success("Deleted");
    loadResponses();
  };

  const filtered = responses.filter(r => r.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Canned Responses</h1>
          <p className="text-sm text-muted-foreground">Pre-written reply templates for agents</p>
        </div>
        <Button size="sm" onClick={() => openEditor()}>
          <Plus className="h-3.5 w-3.5 mr-1" /> New Response
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search responses..." className="h-8 pl-8 text-sm" />
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No canned responses found.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(r => (
            <Card key={r.id}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{r.name}</p>
                  <p className="text-xs text-muted-foreground truncate" dangerouslySetInnerHTML={{ __html: r.body.replace(/<[^>]+>/g, "").slice(0, 100) }} />
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setFormBody(r.body); setShowPreview(true); }}>
                  <Eye className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditor(r)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(r.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Editor Dialog */}
      <Dialog open={showEditor} onOpenChange={setShowEditor}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingId ? "Edit Response" : "New Canned Response"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Name</Label>
              <Input value={formName} onChange={e => setFormName(e.target.value)} className="h-8 text-sm" placeholder="e.g. Acknowledgement" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Body</Label>
              <RichTextEditor content={formBody} onChange={setFormBody} placeholder="Write the response template..." />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Available Merge Fields</Label>
              <div className="flex flex-wrap gap-1 mt-1">
                {MERGE_FIELDS.map(f => (
                  <Badge key={f} variant="secondary" className="text-[10px] cursor-pointer" onClick={() => setFormBody(b => b + ` ${f}`)}>
                    {f}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditor(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!formName.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent>
          <DialogHeader><DialogTitle>Preview</DialogTitle></DialogHeader>
          <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: substituteMergeFields(formBody, EXAMPLE_VALUES) }} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
