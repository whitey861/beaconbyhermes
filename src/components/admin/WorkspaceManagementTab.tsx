import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function WorkspaceManagementTab() {
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "", short_name: "", colour: "#1e5a96", icon: "monitor" });
  const { toast } = useToast();

  const fetch = async () => {
    const { data } = await supabase.from("workspaces").select("*").order("name");
    setWorkspaces(data ?? []);
  };
  useEffect(() => { fetch(); }, []);

  const save = async () => {
    if (editing) {
      await supabase.from("workspaces").update({ name: editing.name, short_name: editing.short_name, colour: editing.colour, icon: editing.icon }).eq("id", editing.id);
      toast({ title: "Workspace updated" });
      setEditing(null);
    } else {
      const slug = form.slug || form.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
      await supabase.from("workspaces").insert({ ...form, slug, is_active: true });
      toast({ title: "Workspace created" });
      setShowCreate(false);
      setForm({ name: "", slug: "", short_name: "", colour: "#1e5a96", icon: "monitor" });
    }
    fetch();
  };

  const toggleActive = async (ws: any) => {
    await supabase.from("workspaces").update({ is_active: !ws.is_active }).eq("id", ws.id);
    fetch();
  };

  const fields = (data: any, set: (v: any) => void) => (
    <div className="space-y-3">
      <div><Label className="text-xs">Name</Label><Input value={data.name} onChange={e => set({ ...data, name: e.target.value })} className="h-8 text-xs" /></div>
      {!editing && <div><Label className="text-xs">Slug</Label><Input value={data.slug} onChange={e => set({ ...data, slug: e.target.value })} className="h-8 text-xs" placeholder="auto-generated" /></div>}
      <div><Label className="text-xs">Short Name</Label><Input value={data.short_name} onChange={e => set({ ...data, short_name: e.target.value })} className="h-8 text-xs" /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><Label className="text-xs">Colour</Label><Input type="color" value={data.colour} onChange={e => set({ ...data, colour: e.target.value })} className="h-8" /></div>
        <div><Label className="text-xs">Icon</Label><Input value={data.icon ?? ""} onChange={e => set({ ...data, icon: e.target.value })} className="h-8 text-xs" placeholder="monitor" /></div>
      </div>
      <Button size="sm" className="w-full" onClick={save}>Save</Button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" className="h-8 text-xs" onClick={() => setShowCreate(true)}><Plus className="h-3 w-3 mr-1" /> New Workspace</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <table className="w-full table-dense">
            <thead><tr className="border-b">
              <th className="text-left text-xs font-medium text-muted-foreground">Workspace</th>
              <th className="text-left text-xs font-medium text-muted-foreground">Slug</th>
              <th className="text-center text-xs font-medium text-muted-foreground">Active</th>
              <th className="text-right text-xs font-medium text-muted-foreground">Actions</th>
            </tr></thead>
            <tbody>
              {workspaces.map(ws => (
                <tr key={ws.id} className="border-b hover:bg-muted/30">
                  <td className="text-xs font-medium flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full inline-block" style={{ backgroundColor: ws.colour }} />
                    {ws.name}
                  </td>
                  <td className="text-xs text-muted-foreground font-mono">{ws.slug}</td>
                  <td className="text-center"><Switch checked={ws.is_active} onCheckedChange={() => toggleActive(ws)} className="scale-75" /></td>
                  <td className="text-right"><Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => setEditing(ws)}>Edit</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Create Workspace</DialogTitle></DialogHeader>
          {fields(form, setForm)}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={() => setEditing(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Edit Workspace</DialogTitle></DialogHeader>
          {editing && fields(editing, setEditing)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
