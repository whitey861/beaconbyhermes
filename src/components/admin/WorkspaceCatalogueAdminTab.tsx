import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, ChevronRight, Plus, GripVertical } from "lucide-react";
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
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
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
    <div className="space-y-3">
      {groups.map(g => {
        const isOpen = expanded[g.id] !== false; // open by default
        const groupServices = services.filter(s => s.group_id === g.id);
        return (
          <div
            key={g.id}
            className="rounded-[12px] border bg-white overflow-hidden"
            style={{
              borderColor: "var(--border)",
              borderLeft: isOpen ? "3px solid var(--ws)" : "1px solid var(--border)",
              background: isOpen ? "var(--ws-tint)" : "white",
            }}
          >
            <button
              type="button"
              onClick={() => setExpanded(e => ({ ...e, [g.id]: !isOpen }))}
              className="w-full flex items-center justify-between px-4 py-3.5 text-left"
            >
              <div className="flex items-center gap-2.5">
                {isOpen ? <ChevronDown className="h-4 w-4" style={{ color: "var(--text-3)" }} /> : <ChevronRight className="h-4 w-4" style={{ color: "var(--text-3)" }} />}
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: g.colour }} />
                <span className="text-[14px] font-semibold" style={{ color: "var(--text)" }}>{g.name}</span>
                <span className="text-[11px]" style={{ color: "var(--text-3)" }}>{groupServices.length} services</span>
                {!g.is_active && <Badge variant="outline" className="text-[9px]">Inactive</Badge>}
              </div>
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => setEditGroup(g)}>Edit</Button>
              </div>
            </button>

            {isOpen && (
              <div className="bg-white border-t" style={{ borderColor: "var(--border)" }}>
                {groupServices.map(s => (
                  <div
                    key={s.id}
                    className="group flex items-center gap-2 h-11 px-4 border-b last:border-b-0 cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
                    style={{ borderColor: "var(--border)" }}
                    onClick={() => setEditService(s)}
                  >
                    <GripVertical className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100" style={{ color: "var(--text-4)" }} />
                    <span className={`text-[13px] flex-1 ${s.is_active ? "font-medium" : "line-through"}`} style={{ color: s.is_active ? "var(--text)" : "var(--text-3)" }}>
                      {s.name}
                    </span>
                    <Badge variant="outline" className="text-[9px] capitalize">{s.default_priority}</Badge>
                    {!s.is_visible_to_staff && <Badge variant="secondary" className="text-[9px]">Hidden</Badge>}
                    <div onClick={(e) => e.stopPropagation()}>
                      <Switch checked={s.is_active ?? true} onCheckedChange={async (v) => {
                        await supabase.from("catalogue_services").update({ is_active: v }).eq("id", s.id); fetch();
                      }} className="scale-75" />
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setNewService(g.id)}
                  className="w-full h-9 flex items-center justify-center gap-1.5 text-[12px] font-medium border-t border-dashed transition-colors hover:bg-[var(--ws-tint)]"
                  style={{ borderColor: "var(--ws)", color: "var(--ws)" }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Service
                </button>
              </div>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => setNewGroup(true)}
        className="w-full h-9 flex items-center justify-center gap-1.5 text-[12px] font-medium rounded-[10px] border border-dashed transition-colors hover:bg-[var(--ws-tint)]"
        style={{ borderColor: "var(--ws)", color: "var(--ws)" }}
      >
        <Plus className="h-3.5 w-3.5" /> Add Group
      </button>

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
