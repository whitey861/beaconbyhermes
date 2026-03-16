import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Props { workspaceId: string; }

export default function WorkspaceWorkflowsTab({ workspaceId }: Props) {
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [statuses, setStatuses] = useState<any[]>([]);
  const [selectedWf, setSelectedWf] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<any | null>(null);
  const [showNewStatus, setShowNewStatus] = useState(false);
  const [newStatus, setNewStatus] = useState({ slug: "", label: "", colour: "#6B7280", is_initial: false, is_resolved: false, is_closed: false, is_cancelled: false, requires_note: false });
  const { toast } = useToast();

  const fetch = () => {
    supabase.from("request_workflows").select("*").eq("workspace_id", workspaceId).then(r => {
      setWorkflows(r.data ?? []);
      if (r.data?.length && !selectedWf) setSelectedWf(r.data[0].id);
    });
    supabase.from("workflow_statuses").select("*").order("sort_order").then(r => setStatuses(r.data ?? []));
  };
  useEffect(fetch, [workspaceId]);

  const wfStatuses = statuses.filter(s => s.workflow_id === selectedWf);

  const saveStatus = async (isNew: boolean) => {
    const data = isNew ? { ...newStatus, workflow_id: selectedWf } : editStatus;
    if (isNew) {
      await supabase.from("workflow_statuses").insert(data as any);
    } else {
      await supabase.from("workflow_statuses").update({
        label: data.label, slug: data.slug, colour: data.colour,
        is_initial: data.is_initial, is_resolved: data.is_resolved, is_closed: data.is_closed,
        is_cancelled: data.is_cancelled, requires_note: data.requires_note, sort_order: data.sort_order,
      }).eq("id", data.id);
    }
    toast({ title: isNew ? "Status created" : "Status updated" });
    setShowNewStatus(false); setEditStatus(null);
    setNewStatus({ slug: "", label: "", colour: "#6B7280", is_initial: false, is_resolved: false, is_closed: false, is_cancelled: false, requires_note: false });
    fetch();
  };

  const statusForm = (s: any, set: (v: any) => void, isNew: boolean) => (
    <div className="space-y-3">
      <div><Label className="text-xs">Label</Label><Input value={s.label ?? ""} onChange={e => set({ ...s, label: e.target.value, slug: isNew ? e.target.value.toLowerCase().replace(/\s+/g, "_") : s.slug })} className="h-8 text-xs" /></div>
      <div><Label className="text-xs">Slug</Label><Input value={s.slug} onChange={e => set({ ...s, slug: e.target.value })} className="h-8 text-xs font-mono" /></div>
      <div><Label className="text-xs">Colour</Label><Input type="color" value={s.colour} onChange={e => set({ ...s, colour: e.target.value })} className="h-8" /></div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-1"><Switch checked={s.is_initial} onCheckedChange={v => set({ ...s, is_initial: v })} className="scale-75" /><Label className="text-xs">Initial</Label></div>
        <div className="flex items-center gap-1"><Switch checked={s.is_resolved} onCheckedChange={v => set({ ...s, is_resolved: v })} className="scale-75" /><Label className="text-xs">Resolved</Label></div>
        <div className="flex items-center gap-1"><Switch checked={s.is_closed} onCheckedChange={v => set({ ...s, is_closed: v })} className="scale-75" /><Label className="text-xs">Closed</Label></div>
        <div className="flex items-center gap-1"><Switch checked={s.is_cancelled} onCheckedChange={v => set({ ...s, is_cancelled: v })} className="scale-75" /><Label className="text-xs">Cancelled</Label></div>
        <div className="flex items-center gap-1"><Switch checked={s.requires_note} onCheckedChange={v => set({ ...s, requires_note: v })} className="scale-75" /><Label className="text-xs">Requires Note</Label></div>
      </div>
      {!isNew && <div><Label className="text-xs">Sort Order</Label><Input type="number" value={s.sort_order ?? 0} onChange={e => set({ ...s, sort_order: parseInt(e.target.value) || 0 })} className="h-8 text-xs" /></div>}
      <Button size="sm" className="w-full" onClick={() => saveStatus(isNew)}>Save</Button>
    </div>
  );

  // Visual diagram
  const diagram = wfStatuses.length > 0 && (
    <div className="flex flex-wrap gap-2 mt-3">
      {wfStatuses.map(s => (
        <div key={s.id} className="border rounded px-3 py-1.5 text-xs font-medium flex items-center gap-1.5" style={{ borderColor: s.colour }}>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.colour }} />
          {s.label || s.slug}
          {s.is_initial && <Badge variant="outline" className="text-[8px] px-1">Start</Badge>}
          {s.is_resolved && <Badge variant="outline" className="text-[8px] px-1">Resolved</Badge>}
          {s.is_closed && <Badge variant="outline" className="text-[8px] px-1">Closed</Badge>}
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      {workflows.length > 1 && (
        <div className="flex gap-2">
          {workflows.map(wf => (
            <Button key={wf.id} size="sm" variant={selectedWf === wf.id ? "default" : "outline"} className="h-7 text-xs" onClick={() => setSelectedWf(wf.id)}>
              {wf.name}
            </Button>
          ))}
        </div>
      )}

      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Statuses</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowNewStatus(true)}><Plus className="h-3 w-3 mr-1" /> Add Status</Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {wfStatuses.map(s => (
              <div key={s.id} className="flex items-center justify-between text-xs border-b pb-1">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.colour }} />
                  <span className="font-medium">{s.label || s.slug}</span>
                  <span className="text-muted-foreground font-mono">{s.slug}</span>
                  {s.is_initial && <Badge className="text-[8px] px-1">Initial</Badge>}
                  {s.is_resolved && <Badge variant="secondary" className="text-[8px] px-1">Resolved</Badge>}
                  {s.is_closed && <Badge variant="outline" className="text-[8px] px-1">Closed</Badge>}
                </div>
                <Button size="sm" variant="ghost" className="h-5 text-[10px]" onClick={() => setEditStatus(s)}>Edit</Button>
              </div>
            ))}
          </div>
          {diagram}
        </CardContent>
      </Card>

      <Dialog open={showNewStatus} onOpenChange={setShowNewStatus}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">New Status</DialogTitle></DialogHeader>
          {statusForm(newStatus, setNewStatus, true)}
        </DialogContent>
      </Dialog>
      <Dialog open={!!editStatus} onOpenChange={() => setEditStatus(null)}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">Edit Status</DialogTitle></DialogHeader>
          {editStatus && statusForm(editStatus, setEditStatus, false)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
