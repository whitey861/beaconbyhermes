import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Edit, Wrench } from "lucide-react";
import { toast } from "sonner";

interface Action {
  id: string; name: string; slug: string; description: string | null; icon: string | null;
  is_active: boolean; integration_type: string; verification_required: string; total_uses: number;
  workspace_id: string;
}

export default function SelfServiceAdmin({ workspaceId }: { workspaceId: string }) {
  const [actions, setActions] = useState<Action[]>([]);
  const [editAction, setEditAction] = useState<Partial<Action> | null>(null);

  const fetchActions = () => {
    supabase.from("self_service_actions").select("*").eq("workspace_id", workspaceId).order("created_at")
      .then(({ data }) => { if (data) setActions(data as Action[]); });
  };

  useEffect(fetchActions, [workspaceId]);

  const toggleActive = async (action: Action) => {
    await supabase.from("self_service_actions").update({ is_active: !action.is_active } as any).eq("id", action.id);
    fetchActions();
  };

  const saveAction = async () => {
    if (!editAction?.name || !editAction?.slug) { toast.error("Name and slug required"); return; }
    const payload = {
      workspace_id: workspaceId,
      name: editAction.name,
      slug: editAction.slug,
      description: editAction.description ?? null,
      icon: editAction.icon ?? null,
      integration_type: editAction.integration_type ?? "simulation",
      verification_required: editAction.verification_required ?? "none",
      is_active: editAction.is_active ?? true,
    };
    if (editAction.id) {
      await supabase.from("self_service_actions").update(payload as any).eq("id", editAction.id);
    } else {
      await supabase.from("self_service_actions").insert(payload as any);
    }
    toast.success("Saved");
    setEditAction(null);
    fetchActions();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Self-Service Actions</h3>
        <Button size="sm" className="h-7 text-xs" onClick={() => setEditAction({ is_active: true, integration_type: "simulation", verification_required: "none" })}>
          <Plus className="h-3 w-3 mr-1" /> New Action
        </Button>
      </div>

      <div className="space-y-2">
        {actions.map(action => (
          <Card key={action.id}>
            <CardContent className="p-3 flex items-center gap-3">
              <Wrench className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">{action.name}</p>
                  <Badge variant="secondary" className="text-2xs">{action.integration_type}</Badge>
                </div>
                <p className="text-2xs text-muted-foreground">{action.total_uses ?? 0} uses</p>
              </div>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditAction(action)}>
                <Edit className="h-3 w-3" />
              </Button>
              <Switch checked={action.is_active} onCheckedChange={() => toggleActive(action)} className="scale-75" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={!!editAction} onOpenChange={v => !v && setEditAction(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editAction?.id ? "Edit" : "New"} Self-Service Action</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Name</Label>
              <Input value={editAction?.name ?? ""} onChange={e => setEditAction(p => p ? { ...p, name: e.target.value } : null)} className="h-9 text-sm" /></div>
            <div><Label className="text-xs">Slug</Label>
              <Input value={editAction?.slug ?? ""} onChange={e => setEditAction(p => p ? { ...p, slug: e.target.value } : null)} className="h-9 text-sm" /></div>
            <div><Label className="text-xs">Description</Label>
              <Textarea value={editAction?.description ?? ""} onChange={e => setEditAction(p => p ? { ...p, description: e.target.value } : null)} className="text-sm" /></div>
            <div><Label className="text-xs">Icon</Label>
              <Input value={editAction?.icon ?? ""} onChange={e => setEditAction(p => p ? { ...p, icon: e.target.value } : null)} className="h-9 text-sm" /></div>
            <div><Label className="text-xs">Integration Type</Label>
              <Select value={editAction?.integration_type ?? "simulation"} onValueChange={v => setEditAction(p => p ? { ...p, integration_type: v } : null)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="simulation">Simulation</SelectItem>
                  <SelectItem value="webhook">Webhook</SelectItem>
                  <SelectItem value="entra_id">Entra ID</SelectItem>
                  <SelectItem value="internal_api">Internal API</SelectItem>
                </SelectContent>
              </Select></div>
            <div><Label className="text-xs">Verification</Label>
              <Select value={editAction?.verification_required ?? "none"} onValueChange={v => setEditAction(p => p ? { ...p, verification_required: v } : null)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="email_otp">Email OTP</SelectItem>
                  <SelectItem value="manager_approval">Manager Approval</SelectItem>
                  <SelectItem value="security_questions">Security Questions</SelectItem>
                </SelectContent>
              </Select></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditAction(null)}>Cancel</Button>
            <Button onClick={saveAction}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
