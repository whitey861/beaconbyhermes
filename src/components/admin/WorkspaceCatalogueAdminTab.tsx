import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronRight, Plus, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Props { workspaceId: string; }

export default function WorkspaceCatalogueAdminTab({ workspaceId }: Props) {
  const [groups, setGroups] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [editGroup, setEditGroup] = useState<any | null>(null);
  const [editService, setEditService] = useState<any | null>(null);
  const [newGroup, setNewGroup] = useState(false);
  const [newService, setNewService] = useState<string | null>(null);
  const [groupForm, setGroupForm] = useState({ name: "", description: "", colour: "#1e5a96", icon: "" });
  const [serviceForm, setServiceForm] = useState({ name: "", short_description: "", default_priority: "medium", is_active: true, is_visible_to_staff: true, group_id: "" });
  const { toast } = useToast();

  const fetch = () => {
    supabase.from("catalogue_groups").select("*").eq("workspace_id", workspaceId).order("sort_order").then(r => setGroups(r.data ?? []));
    supabase.from("catalogue_services").select("*").eq("workspace_id", workspaceId).order("sort_order").then(r => setServices(r.data ?? []));
  };
  useEffect(fetch, [workspaceId]);

  const saveGroup = async (isNew: boolean) => {
    const data = isNew ? groupForm : editGroup;
    if (isNew) {
      await supabase.from("catalogue_groups").insert({ ...data, workspace_id: workspaceId });
    } else {
      await supabase.from("catalogue_groups").update({ name: data.name, description: data.description, colour: data.colour, icon: data.icon, is_active: data.is_active }).eq("id", data.id);
    }
    toast({ title: isNew ? "Group created" : "Group updated" });
    setNewGroup(false); setEditGroup(null); setGroupForm({ name: "", description: "", colour: "#1e5a96", icon: "" }); fetch();
  };

  const saveService = async (isNew: boolean) => {
    const data = isNew ? { ...serviceForm, group_id: newService } : editService;
    if (isNew) {
      await supabase.from("catalogue_services").insert({ ...data, workspace_id: workspaceId });
    } else {
      await supabase.from("catalogue_services").update({
        name: data.name, short_description: data.short_description, default_priority: data.default_priority,
        is_active: data.is_active, is_visible_to_staff: data.is_visible_to_staff,
      }).eq("id", data.id);
    }
    toast({ title: isNew ? "Service created" : "Service updated" });
    setNewService(null); setEditService(null); setServiceForm({ name: "", short_description: "", default_priority: "medium", is_active: true, is_visible_to_staff: true, group_id: "" }); fetch();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" className="h-8 text-xs" onClick={() => setNewGroup(true)}><Plus className="h-3 w-3 mr-1" /> New Group</Button>
      </div>

      {groups.map(g => (
        <Card key={g.id}>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: g.colour }} />
              <CardTitle className="text-sm">{g.name}</CardTitle>
              {!g.is_active && <Badge variant="outline" className="text-[9px]">Inactive</Badge>}
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => setEditGroup(g)}>Edit</Button>
              <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => setNewService(g.id)}><Plus className="h-3 w-3" /></Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {services.filter(s => s.group_id === g.id).map(s => (
                <div key={s.id} className="flex items-center justify-between text-xs border-b pb-1">
                  <div className="flex items-center gap-1.5">
                    <ChevronRight className="h-3 w-3 text-muted-foreground" />
                    <span className={s.is_active ? "font-medium" : "text-muted-foreground line-through"}>{s.name}</span>
                    <Badge variant="outline" className="text-[9px] capitalize">{s.default_priority}</Badge>
                    {!s.is_visible_to_staff && <Badge variant="secondary" className="text-[9px]">Hidden</Badge>}
                  </div>
                  <Button size="sm" variant="ghost" className="h-5 text-[10px]" onClick={() => setEditService(s)}>Edit</Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Group dialogs */}
      <Dialog open={newGroup} onOpenChange={setNewGroup}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">New Group</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Name</Label><Input value={groupForm.name} onChange={e => setGroupForm({ ...groupForm, name: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Description</Label><Input value={groupForm.description} onChange={e => setGroupForm({ ...groupForm, description: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Colour</Label><Input type="color" value={groupForm.colour} onChange={e => setGroupForm({ ...groupForm, colour: e.target.value })} className="h-8" /></div>
            <Button size="sm" className="w-full" onClick={() => saveGroup(true)}>Create</Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={!!editGroup} onOpenChange={() => setEditGroup(null)}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">Edit Group</DialogTitle></DialogHeader>
          {editGroup && (
            <div className="space-y-3">
              <div><Label className="text-xs">Name</Label><Input value={editGroup.name} onChange={e => setEditGroup({ ...editGroup, name: e.target.value })} className="h-8 text-xs" /></div>
              <div><Label className="text-xs">Description</Label><Input value={editGroup.description ?? ""} onChange={e => setEditGroup({ ...editGroup, description: e.target.value })} className="h-8 text-xs" /></div>
              <div><Label className="text-xs">Colour</Label><Input type="color" value={editGroup.colour ?? "#1e5a96"} onChange={e => setEditGroup({ ...editGroup, colour: e.target.value })} className="h-8" /></div>
              <div className="flex items-center gap-2"><Label className="text-xs">Active</Label><Switch checked={editGroup.is_active} onCheckedChange={v => setEditGroup({ ...editGroup, is_active: v })} /></div>
              <Button size="sm" className="w-full" onClick={() => saveGroup(false)}>Save</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Service dialogs */}
      <Dialog open={!!newService} onOpenChange={() => setNewService(null)}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">New Service</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Name</Label><Input value={serviceForm.name} onChange={e => setServiceForm({ ...serviceForm, name: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Short Description</Label><Input value={serviceForm.short_description} onChange={e => setServiceForm({ ...serviceForm, short_description: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Default Priority</Label>
              <Select value={serviceForm.default_priority} onValueChange={v => setServiceForm({ ...serviceForm, default_priority: v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{["low", "medium", "high", "critical"].map(p => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button size="sm" className="w-full" onClick={() => saveService(true)}>Create</Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={!!editService} onOpenChange={() => setEditService(null)}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">Edit Service</DialogTitle></DialogHeader>
          {editService && (
            <div className="space-y-3">
              <div><Label className="text-xs">Name</Label><Input value={editService.name} onChange={e => setEditService({ ...editService, name: e.target.value })} className="h-8 text-xs" /></div>
              <div><Label className="text-xs">Short Description</Label><Input value={editService.short_description ?? ""} onChange={e => setEditService({ ...editService, short_description: e.target.value })} className="h-8 text-xs" /></div>
              <div><Label className="text-xs">Default Priority</Label>
                <Select value={editService.default_priority ?? "medium"} onValueChange={v => setEditService({ ...editService, default_priority: v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{["low", "medium", "high", "critical"].map(p => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2"><Label className="text-xs">Active</Label><Switch checked={editService.is_active ?? true} onCheckedChange={v => setEditService({ ...editService, is_active: v })} /></div>
              <div className="flex items-center gap-2"><Label className="text-xs">Visible to Staff</Label><Switch checked={editService.is_visible_to_staff ?? true} onCheckedChange={v => setEditService({ ...editService, is_visible_to_staff: v })} /></div>
              <Button size="sm" className="w-full" onClick={() => saveService(false)}>Save</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
