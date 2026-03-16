import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";

export default function AssetCreatePage() {
  const navigate = useNavigate();
  const [assetTypes, setAssetTypes] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [assetTag, setAssetTag] = useState("");
  const [assetTypeId, setAssetTypeId] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    supabase.from("asset_types").select("id, name").eq("is_active", true).order("name").then(({ data }) => { if (data) setAssetTypes(data); });
  }, []);

  const handleSubmit = async () => {
    if (!name.trim()) { toast.error("Name is required"); return; }
    setSubmitting(true);
    const { data, error } = await supabase.from("assets").insert({
      name, asset_tag: assetTag || null, asset_type_id: assetTypeId || null,
      make: make || null, model: model || null, serial_number: serialNumber || null,
      status: "active",
    }).select("id").single();
    if (error) { toast.error(error.message); setSubmitting(false); return; }
    toast.success("Asset created");
    navigate(`/agent/assets/${data.id}`);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/assets")}><ArrowLeft className="h-4 w-4" /></Button>
        <h1 className="text-lg font-semibold">New Asset</h1>
      </div>
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5"><Label className="text-xs">Name <span className="text-destructive">*</span></Label><Input value={name} onChange={e => setName(e.target.value)} className="h-9 text-sm" /></div>
            <div className="space-y-1.5"><Label className="text-xs">Asset Tag</Label><Input value={assetTag} onChange={e => setAssetTag(e.target.value)} className="h-9 text-sm" /></div>
            <div className="space-y-1.5">
              <Label className="text-xs">Type</Label>
              <Select value={assetTypeId} onValueChange={setAssetTypeId}><SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select..." /></SelectTrigger><SelectContent>{assetTypes.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-1.5"><Label className="text-xs">Serial Number</Label><Input value={serialNumber} onChange={e => setSerialNumber(e.target.value)} className="h-9 text-sm" /></div>
            <div className="space-y-1.5"><Label className="text-xs">Make</Label><Input value={make} onChange={e => setMake(e.target.value)} className="h-9 text-sm" /></div>
            <div className="space-y-1.5"><Label className="text-xs">Model</Label><Input value={model} onChange={e => setModel(e.target.value)} className="h-9 text-sm" /></div>
          </div>
          <Button className="w-full" disabled={submitting} onClick={handleSubmit}>{submitting ? "Creating..." : "Create Asset"}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
