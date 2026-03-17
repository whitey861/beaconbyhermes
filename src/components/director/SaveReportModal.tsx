import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import type { DirectorFilters } from "@/hooks/useDirectorReportData";

interface Props {
  open: boolean;
  onClose: () => void;
  activeTab: string;
  filters: DirectorFilters;
}

export default function SaveReportModal({ open, onClose, activeTab, filters }: Props) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || !profile) return;
    setSaving(true);
    const config = {
      activeTab,
      workspaceIds: filters.workspaceIds,
      priorities: filters.priorities,
      comparePrior: filters.comparePrior,
    };
    await supabase.from("saved_reports" as any).insert({
      owner_id: profile.id,
      name: name.trim(),
      description: description.trim() || null,
      report_type: activeTab,
      config,
      is_shared: isShared,
    });
    toast({ title: "Report saved" });
    setSaving(false);
    setName("");
    setDescription("");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="text-sm">Save Report Configuration</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label className="text-xs">Name *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Monthly Division Review" className="h-8 text-xs" /></div>
          <div><Label className="text-xs">Description</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional notes" className="text-xs min-h-[60px]" /></div>
          <div className="flex items-center gap-2">
            <Switch checked={isShared} onCheckedChange={setIsShared} className="scale-75" />
            <Label className="text-xs">Share with all reporting users</Label>
          </div>
          <Button size="sm" className="w-full" onClick={handleSave} disabled={!name.trim() || saving}>
            {saving ? "Saving..." : "Save Report"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
