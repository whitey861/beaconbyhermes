import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Pencil, Star } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Props { workspaceId: string; }

const empty = { name: "", description: "", response_critical: 30, response_high: 60, response_medium: 240, response_low: 480, resolution_critical: 240, resolution_high: 480, resolution_medium: 1440, resolution_low: 2880, use_business_hours: true, is_default: false };

export default function WorkspaceSLATab({ workspaceId }: Props) {
  const [policies, setPolicies] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(empty);
  const { toast } = useToast();

  const fetch = () => { supabase.from("sla_policies").select("*").eq("workspace_id", workspaceId).order("name").then(r => setPolicies(r.data ?? [])); };
  useEffect(fetch, [workspaceId]);

  const save = async (isNew: boolean) => {
    const data = isNew ? form : editing;
    if (isNew) {
      await supabase.from("sla_policies").insert({ ...data, workspace_id: workspaceId });
    } else {
      await supabase.from("sla_policies").update(data).eq("id", data.id);
    }
    toast({ title: isNew ? "SLA policy created" : "SLA policy updated" });
    setShowNew(false); setEditing(null); setForm(empty); fetch();
  };

  const setDefault = async (id: string) => {
    await supabase.from("sla_policies").update({ is_default: false }).eq("workspace_id", workspaceId);
    await supabase.from("sla_policies").update({ is_default: true }).eq("id", id);
    fetch();
  };

  const slaForm = (d: any, set: (v: any) => void, isNew: boolean) => (
    <div className="space-y-3">
      <div><Label className="text-xs">Name</Label><Input value={d.name} onChange={e => set({ ...d, name: e.target.value })} className="h-8 text-xs" /></div>
      <div><Label className="text-xs">Description</Label><Input value={d.description ?? ""} onChange={e => set({ ...d, description: e.target.value })} className="h-8 text-xs" /></div>
      <p className="text-xs font-medium text-muted-foreground">Response Time (minutes)</p>
      <div className="grid grid-cols-4 gap-2">
        {["critical", "high", "medium", "low"].map(p => (
          <div key={p}><Label className="text-[10px] capitalize">{p}</Label>
            <Input type="number" value={d[`response_${p}`]} onChange={e => set({ ...d, [`response_${p}`]: parseInt(e.target.value) || 0 })} className="h-7 text-xs" /></div>
        ))}
      </div>
      <p className="text-xs font-medium text-muted-foreground">Resolution Time (minutes)</p>
      <div className="grid grid-cols-4 gap-2">
        {["critical", "high", "medium", "low"].map(p => (
          <div key={p}><Label className="text-[10px] capitalize">{p}</Label>
            <Input type="number" value={d[`resolution_${p}`]} onChange={e => set({ ...d, [`resolution_${p}`]: parseInt(e.target.value) || 0 })} className="h-7 text-xs" /></div>
        ))}
      </div>
      <div className="flex items-center gap-2"><Switch checked={d.use_business_hours} onCheckedChange={v => set({ ...d, use_business_hours: v })} /><Label className="text-xs">Business Hours Only</Label></div>
      <Button size="sm" className="w-full" onClick={() => save(isNew)}>Save</Button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" className="h-8 text-xs" onClick={() => setShowNew(true)}><Plus className="h-3 w-3 mr-1" /> New Policy</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {policies.map(p => (
          <Card key={p.id}>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <CardTitle className="text-sm">{p.name}</CardTitle>
                {p.is_default && <Badge className="text-[9px]"><Star className="h-2.5 w-2.5 mr-0.5" /> Default</Badge>}
              </div>
              <div className="flex gap-1">
                {!p.is_default && <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => setDefault(p.id)}>Set Default</Button>}
                <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => setEditing(p)}>Edit</Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-1 text-[10px]">
                <div /><div className="text-center font-medium">Critical</div><div className="text-center font-medium">High</div><div className="text-center font-medium">Med</div>
                <div className="font-medium">Response</div>
                <div className="text-center">{p.response_critical}m</div><div className="text-center">{p.response_high}m</div><div className="text-center">{p.response_medium}m</div>
                <div className="font-medium">Resolution</div>
                <div className="text-center">{p.resolution_critical}m</div><div className="text-center">{p.resolution_high}m</div><div className="text-center">{p.resolution_medium}m</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="max-w-md"><DialogHeader><DialogTitle className="text-sm">New SLA Policy</DialogTitle></DialogHeader>
          {slaForm(form, setForm, true)}
        </DialogContent>
      </Dialog>
      <Dialog open={!!editing} onOpenChange={() => setEditing(null)}>
        <DialogContent className="max-w-md"><DialogHeader><DialogTitle className="text-sm">Edit SLA Policy</DialogTitle></DialogHeader>
          {editing && slaForm(editing, setEditing, false)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
