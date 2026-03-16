import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";

export default function ChangeCreatePage() {
  const { user } = useAuth();
  const { currentWorkspaceId } = useWorkspace();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("normal");
  const [priority, setPriority] = useState("medium");
  const [riskLevel, setRiskLevel] = useState("medium");
  const [businessJustification, setBusinessJustification] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!currentWorkspaceId || !user) return;
    if (!title.trim() || !description.trim()) { toast.error("Title and description required"); return; }
    setSubmitting(true);

    const { count } = await supabase.from("itil_changes").select("id", { count: "exact", head: true }).eq("workspace_id", currentWorkspaceId);
    const changeNumber = `CHG-${String((count ?? 0) + 1).padStart(5, "0")}`;

    const { data, error } = await supabase.from("itil_changes").insert({
      change_number: changeNumber,
      workspace_id: currentWorkspaceId,
      requester_id: user.id,
      title, description, type, priority, risk_level: riskLevel,
      business_justification: businessJustification,
      status: "draft",
    }).select("id").single();

    if (error) { toast.error(error.message); setSubmitting(false); return; }
    toast.success(`Change ${changeNumber} created`);
    navigate(`/agent/changes/${data.id}`);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/changes")}><ArrowLeft className="h-4 w-4" /></Button>
        <h1 className="text-lg font-semibold">New Change Request</h1>
      </div>
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="space-y-1.5"><Label className="text-xs">Title <span className="text-destructive">*</span></Label><Input value={title} onChange={e => setTitle(e.target.value)} className="h-9 text-sm" /></div>
          <div className="space-y-1.5"><Label className="text-xs">Description <span className="text-destructive">*</span></Label><Textarea value={description} onChange={e => setDescription(e.target.value)} className="text-sm min-h-[120px]" /></div>
          <div className="space-y-1.5"><Label className="text-xs">Business Justification</Label><Textarea value={businessJustification} onChange={e => setBusinessJustification(e.target.value)} className="text-sm min-h-[80px]" /></div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Type</Label>
              <Select value={type} onValueChange={setType}><SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="standard">Standard</SelectItem><SelectItem value="normal">Normal</SelectItem><SelectItem value="emergency">Emergency</SelectItem></SelectContent></Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Priority</Label>
              <Select value={priority} onValueChange={setPriority}><SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="critical">Critical</SelectItem><SelectItem value="high">High</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="low">Low</SelectItem></SelectContent></Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Risk Level</Label>
              <Select value={riskLevel} onValueChange={setRiskLevel}><SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="high">High</SelectItem></SelectContent></Select>
            </div>
          </div>
          <Button className="w-full" disabled={submitting} onClick={handleSubmit}>{submitting ? "Creating..." : "Create Change"}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
