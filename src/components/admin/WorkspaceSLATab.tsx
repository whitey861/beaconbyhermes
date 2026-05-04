import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Props { workspaceId: string; }

const empty = { name: "", description: "", response_critical: 30, response_high: 60, response_medium: 240, response_low: 480, resolution_critical: 240, resolution_high: 480, resolution_medium: 1440, resolution_low: 2880, use_business_hours: true, is_default: false };

const PRIORITY_COLOUR: Record<string, string> = { critical: "#DC2626", high: "#F59E0B", medium: "#3B82F6", low: "#6B7280" };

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
        <Button onClick={() => setShowNew(true)} className="h-10 px-4 text-[13px] font-semibold text-white" style={{ background: "var(--ws)" }}>
          <Plus className="h-4 w-4 mr-1.5" /> New Policy
        </Button>
      </div>

      <div className="space-y-4">
        {policies.map(p => (
          <div key={p.id} className="rounded-[12px] border bg-white overflow-hidden" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: "var(--border)" }}>
              <div className="flex items-center gap-2.5">
                <h3 className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>{p.name}</h3>
                {p.is_default && (
                  <span className="inline-flex items-center px-3 h-[22px] text-[10px] font-semibold rounded-full" style={{ background: "var(--ws-50)", color: "var(--ws)" }}>
                    Default policy
                  </span>
                )}
              </div>
              <div className="flex gap-1">
                {!p.is_default && <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => setDefault(p.id)}>Set Default</Button>}
                <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => setEditing(p)}><Pencil className="h-3 w-3 mr-1" /> Edit</Button>
              </div>
            </div>
            <table className="w-full text-[12px]">
              <thead>
                <tr style={{ background: "var(--surface-2)" }}>
                  <th className="text-left px-4 py-2 font-semibold uppercase tracking-wide text-[11px]" style={{ color: "var(--text-3)" }}>Priority</th>
                  <th className="text-right px-4 py-2 font-semibold uppercase tracking-wide text-[11px]" style={{ color: "var(--text-3)" }}>Response</th>
                  <th className="text-right px-4 py-2 font-semibold uppercase tracking-wide text-[11px]" style={{ color: "var(--text-3)" }}>Resolution</th>
                </tr>
              </thead>
              <tbody>
                {(["critical", "high", "medium", "low"] as const).map((pr, i, arr) => (
                  <tr key={pr} className={i < arr.length - 1 ? "border-b" : ""} style={{ borderColor: "var(--border)" }}>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-2 capitalize text-[13px]" style={{ color: "var(--text)" }}>
                        <span className="h-2 w-2 rounded-full" style={{ background: PRIORITY_COLOUR[pr] }} />
                        {pr}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right" style={{ fontFamily: "var(--font-mono, ui-monospace, monospace)" }}>{p[`response_${pr}`]}m</td>
                    <td className="px-4 py-2.5 text-right" style={{ fontFamily: "var(--font-mono, ui-monospace, monospace)" }}>{p[`resolution_${pr}`]}m</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
