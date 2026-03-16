import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function OrgStructureTab() {
  const [departments, setDepartments] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [editDept, setEditDept] = useState<any | null>(null);
  const [editLoc, setEditLoc] = useState<any | null>(null);
  const [showNewDept, setShowNewDept] = useState(false);
  const [showNewLoc, setShowNewLoc] = useState(false);
  const [newDept, setNewDept] = useState({ name: "", code: "", parent_id: "" });
  const [newLoc, setNewLoc] = useState({ name: "", city: "", state: "", country: "Australia", postcode: "", address: "" });
  const { toast } = useToast();

  const fetchAll = () => {
    supabase.from("org_departments").select("*").order("name").then(r => setDepartments(r.data ?? []));
    supabase.from("locations").select("*").order("name").then(r => setLocations(r.data ?? []));
  };
  useEffect(fetchAll, []);

  const saveDept = async (dept: any, isNew: boolean) => {
    if (isNew) {
      await supabase.from("org_departments").insert({ name: dept.name, code: dept.code || null, parent_id: dept.parent_id || null });
    } else {
      await supabase.from("org_departments").update({ name: dept.name, code: dept.code, parent_id: dept.parent_id || null, is_active: dept.is_active }).eq("id", dept.id);
    }
    toast({ title: isNew ? "Department created" : "Department updated" });
    setEditDept(null); setShowNewDept(false); setNewDept({ name: "", code: "", parent_id: "" }); fetchAll();
  };

  const saveLoc = async (loc: any, isNew: boolean) => {
    if (isNew) {
      await supabase.from("locations").insert({ name: loc.name, city: loc.city, state: loc.state, country: loc.country, postcode: loc.postcode, address: loc.address });
    } else {
      await supabase.from("locations").update({ name: loc.name, city: loc.city, state: loc.state, country: loc.country, postcode: loc.postcode, address: loc.address, is_active: loc.is_active }).eq("id", loc.id);
    }
    toast({ title: isNew ? "Location created" : "Location updated" });
    setEditLoc(null); setShowNewLoc(false); setNewLoc({ name: "", city: "", state: "", country: "Australia", postcode: "", address: "" }); fetchAll();
  };

  const deptForm = (d: any, set: (v: any) => void, isNew: boolean) => (
    <div className="space-y-3">
      <div><Label className="text-xs">Name</Label><Input value={d.name} onChange={e => set({ ...d, name: e.target.value })} className="h-8 text-xs" /></div>
      <div><Label className="text-xs">Code</Label><Input value={d.code ?? ""} onChange={e => set({ ...d, code: e.target.value })} className="h-8 text-xs" /></div>
      <div><Label className="text-xs">Parent Department</Label>
        <Select value={d.parent_id || "none"} onValueChange={v => set({ ...d, parent_id: v === "none" ? null : v })}>
          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="none">None (Top Level)</SelectItem>
            {departments.filter(dp => dp.id !== d.id).map(dp => <SelectItem key={dp.id} value={dp.id}>{dp.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {!isNew && <div className="flex items-center gap-2"><Label className="text-xs">Active</Label><Switch checked={d.is_active ?? true} onCheckedChange={v => set({ ...d, is_active: v })} /></div>}
      <Button size="sm" className="w-full" onClick={() => saveDept(d, isNew)}>Save</Button>
    </div>
  );

  const locForm = (l: any, set: (v: any) => void, isNew: boolean) => (
    <div className="space-y-3">
      <div><Label className="text-xs">Name</Label><Input value={l.name} onChange={e => set({ ...l, name: e.target.value })} className="h-8 text-xs" /></div>
      <div><Label className="text-xs">Address</Label><Input value={l.address ?? ""} onChange={e => set({ ...l, address: e.target.value })} className="h-8 text-xs" /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><Label className="text-xs">City</Label><Input value={l.city ?? ""} onChange={e => set({ ...l, city: e.target.value })} className="h-8 text-xs" /></div>
        <div><Label className="text-xs">State</Label><Input value={l.state ?? ""} onChange={e => set({ ...l, state: e.target.value })} className="h-8 text-xs" /></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><Label className="text-xs">Postcode</Label><Input value={l.postcode ?? ""} onChange={e => set({ ...l, postcode: e.target.value })} className="h-8 text-xs" /></div>
        <div><Label className="text-xs">Country</Label><Input value={l.country ?? ""} onChange={e => set({ ...l, country: e.target.value })} className="h-8 text-xs" /></div>
      </div>
      {!isNew && <div className="flex items-center gap-2"><Label className="text-xs">Active</Label><Switch checked={l.is_active ?? true} onCheckedChange={v => set({ ...l, is_active: v })} /></div>}
      <Button size="sm" className="w-full" onClick={() => saveLoc(l, isNew)}>Save</Button>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Departments</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowNewDept(true)}><Plus className="h-3 w-3 mr-1" /> Add</Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {departments.map(d => (
              <div key={d.id} className="flex items-center justify-between text-xs border-b pb-1">
                <div>
                  <span className={d.is_active ? "" : "text-muted-foreground line-through"}>{d.name}</span>
                  {d.code && <span className="text-muted-foreground ml-1">({d.code})</span>}
                  {d.parent_id && <span className="text-muted-foreground ml-1">→ {departments.find(p => p.id === d.parent_id)?.name}</span>}
                </div>
                <Button size="sm" variant="ghost" className="h-5 w-5 p-0" onClick={() => setEditDept(d)}><Pencil className="h-3 w-3" /></Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Locations</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowNewLoc(true)}><Plus className="h-3 w-3 mr-1" /> Add</Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {locations.map(l => (
              <div key={l.id} className="flex items-center justify-between text-xs border-b pb-1">
                <div>
                  <span className={l.is_active ? "" : "text-muted-foreground line-through"}>{l.name}</span>
                  <span className="text-muted-foreground ml-1">{[l.city, l.state].filter(Boolean).join(", ")}</span>
                </div>
                <Button size="sm" variant="ghost" className="h-5 w-5 p-0" onClick={() => setEditLoc(l)}><Pencil className="h-3 w-3" /></Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={showNewDept} onOpenChange={setShowNewDept}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">New Department</DialogTitle></DialogHeader>
          {deptForm(newDept, setNewDept, true)}
        </DialogContent>
      </Dialog>
      <Dialog open={!!editDept} onOpenChange={() => setEditDept(null)}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">Edit Department</DialogTitle></DialogHeader>
          {editDept && deptForm(editDept, setEditDept, false)}
        </DialogContent>
      </Dialog>
      <Dialog open={showNewLoc} onOpenChange={setShowNewLoc}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">New Location</DialogTitle></DialogHeader>
          {locForm(newLoc, setNewLoc, true)}
        </DialogContent>
      </Dialog>
      <Dialog open={!!editLoc} onOpenChange={() => setEditLoc(null)}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">Edit Location</DialogTitle></DialogHeader>
          {editLoc && locForm(editLoc, setEditLoc, false)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
