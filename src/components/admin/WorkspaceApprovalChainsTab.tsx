import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, ArrowDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Props { workspaceId: string; }

export default function WorkspaceApprovalChainsTab({ workspaceId }: Props) {
  const [chains, setChains] = useState<any[]>([]);
  const [steps, setSteps] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [newChain, setNewChain] = useState({ name: "", description: "", approval_mode: "sequential" });
  const [showAddStep, setShowAddStep] = useState<string | null>(null);
  const [newStep, setNewStep] = useState({ step_name: "", approver_type: "specific", approver_profile_id: "" });
  const { toast } = useToast();

  const fetch = () => {
    supabase.from("approval_chains").select("*").eq("workspace_id", workspaceId).then(r => setChains(r.data ?? []));
    supabase.from("approval_chain_steps").select("*, approver:profiles!approval_chain_steps_approver_profile_id_fkey(full_name)").order("step_number").then(r => setSteps(r.data ?? []));
  };
  useEffect(() => {
    fetch();
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name").then(r => setProfiles(r.data ?? []));
  }, [workspaceId]);

  const createChain = async () => {
    await supabase.from("approval_chains").insert({ ...newChain, workspace_id: workspaceId });
    toast({ title: "Chain created" }); setShowNew(false); setNewChain({ name: "", description: "", approval_mode: "sequential" }); fetch();
  };

  const addStep = async (chainId: string) => {
    const chainSteps = steps.filter(s => s.chain_id === chainId);
    await supabase.from("approval_chain_steps").insert({
      chain_id: chainId, step_number: chainSteps.length + 1,
      step_name: newStep.step_name, approver_type: newStep.approver_type,
      approver_profile_id: newStep.approver_profile_id || null,
    });
    toast({ title: "Step added" }); setShowAddStep(null); setNewStep({ step_name: "", approver_type: "specific", approver_profile_id: "" }); fetch();
  };

  const deleteStep = async (id: string) => {
    await supabase.from("approval_chain_steps").delete().eq("id", id);
    fetch();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" className="h-8 text-xs" onClick={() => setShowNew(true)}><Plus className="h-3 w-3 mr-1" /> New Chain</Button>
      </div>

      {chains.map(c => {
        const chainSteps = steps.filter(s => s.chain_id === c.id);
        return (
          <Card key={c.id}>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm">{c.name}</CardTitle>
                {c.description && <p className="text-xs text-muted-foreground">{c.description}</p>}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[9px] capitalize">{c.approval_mode}</Badge>
                <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => setShowAddStep(c.id)}><Plus className="h-3 w-3" /> Step</Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                {chainSteps.map((s, i) => (
                  <div key={s.id}>
                    <div className="flex items-center justify-between text-xs border rounded p-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-[9px]">Step {s.step_number}</Badge>
                        <span className="font-medium">{s.step_name || "Approval Step"}</span>
                        <span className="text-muted-foreground">{(s.approver as any)?.full_name ?? s.approver_type}</span>
                      </div>
                      <Button size="sm" variant="ghost" className="h-5 w-5 p-0 text-destructive" onClick={() => deleteStep(s.id)}><Trash2 className="h-3 w-3" /></Button>
                    </div>
                    {i < chainSteps.length - 1 && <div className="flex justify-center py-0.5"><ArrowDown className="h-3 w-3 text-muted-foreground" /></div>}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">New Approval Chain</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Name</Label><Input value={newChain.name} onChange={e => setNewChain({ ...newChain, name: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Description</Label><Input value={newChain.description} onChange={e => setNewChain({ ...newChain, description: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Mode</Label>
              <Select value={newChain.approval_mode} onValueChange={v => setNewChain({ ...newChain, approval_mode: v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="sequential">Sequential</SelectItem><SelectItem value="parallel">Parallel</SelectItem></SelectContent>
              </Select>
            </div>
            <Button size="sm" className="w-full" onClick={createChain}>Create</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!showAddStep} onOpenChange={() => setShowAddStep(null)}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">Add Approval Step</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Step Name</Label><Input value={newStep.step_name} onChange={e => setNewStep({ ...newStep, step_name: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Approver Type</Label>
              <Select value={newStep.approver_type} onValueChange={v => setNewStep({ ...newStep, approver_type: v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="specific">Specific Person</SelectItem>
                  <SelectItem value="manager">Requester's Manager</SelectItem>
                  <SelectItem value="department_head">Department Head</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {newStep.approver_type === "specific" && (
              <div><Label className="text-xs">Approver</Label>
                <Select value={newStep.approver_profile_id || "none"} onValueChange={v => setNewStep({ ...newStep, approver_profile_id: v === "none" ? "" : v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <Button size="sm" className="w-full" onClick={() => showAddStep && addStep(showAddStep)}>Add Step</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
