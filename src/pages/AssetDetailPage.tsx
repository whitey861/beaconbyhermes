import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Save } from "lucide-react";

const STATUS_OPTIONS = ["active", "inactive", "in_repair", "retired", "disposed"];

export default function AssetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [asset, setAsset] = useState<any>(null);
  const [assetTypes, setAssetTypes] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [linkedRequests, setLinkedRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (id) loadData(); }, [id]);

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    const [assetRes, typesRes, profRes, deptRes, locRes, reqRes] = await Promise.all([
      supabase.from("assets").select("*").eq("id", id).single(),
      supabase.from("asset_types").select("id, name").eq("is_active", true),
      supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
      supabase.from("org_departments").select("id, name").eq("is_active", true).order("name"),
      supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
      supabase.from("request_assets").select("requests:request_id(id, request_number, title, priority)").eq("asset_id", id),
    ]);
    if (assetRes.data) { setAsset(assetRes.data); setForm(assetRes.data); }
    if (typesRes.data) setAssetTypes(typesRes.data);
    if (profRes.data) setProfiles(profRes.data);
    if (deptRes.data) setDepartments(deptRes.data);
    if (locRes.data) setLocations(locRes.data);
    setLinkedRequests(reqRes.data?.map((r: any) => r.requests) ?? []);
    setLoading(false);
  };

  const handleSave = async () => {
    if (!id) return;
    setSaving(true);
    const { error } = await supabase.from("assets").update({
      name: form.name, asset_tag: form.asset_tag, serial_number: form.serial_number,
      asset_type_id: form.asset_type_id, make: form.make, model: form.model,
      status: form.status, assigned_to_id: (form.assigned_to_id && form.assigned_to_id !== "__none__") ? form.assigned_to_id : null,
      org_department_id: (form.org_department_id && form.org_department_id !== "__none__") ? form.org_department_id : null,
      location_id: (form.location_id && form.location_id !== "__none__") ? form.location_id : null,
      operating_system: form.operating_system, os_version: form.os_version,
      vendor: form.vendor, purchase_date: form.purchase_date || null,
      purchase_cost: form.purchase_cost ? parseFloat(form.purchase_cost) : null,
      warranty_expiry: form.warranty_expiry || null, notes: form.notes,
      mac_address: form.mac_address,
    }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Asset saved"); loadData(); }
    setSaving(false);
  };

  const up = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }));

  if (loading || !asset) return <div className="flex items-center justify-center py-20"><p className="text-sm text-muted-foreground">Loading...</p></div>;

  const warrantyDiff = form.warranty_expiry ? new Date(form.warranty_expiry).getTime() - Date.now() : null;
  const warrantyStatus = warrantyDiff === null ? "unknown" : warrantyDiff < 0 ? "expired" : warrantyDiff < 90 * 86400000 ? "expiring" : "valid";

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/assets")}><ArrowLeft className="h-4 w-4" /></Button>
        <Badge variant="secondary" className="text-xs font-mono">{form.asset_tag ?? "No Tag"}</Badge>
        <h1 className="text-lg font-semibold flex-1 truncate">{form.name}</h1>
        <Button size="sm" disabled={saving} onClick={handleSave}><Save className="h-4 w-4 mr-1" /> {saving ? "Saving..." : "Save"}</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
        {/* LEFT - All fields */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">General</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label className="text-xs">Name</Label><Input value={form.name ?? ""} onChange={e => up("name", e.target.value)} className="h-9 text-sm" /></div>
              <div className="space-y-1.5"><Label className="text-xs">Asset Tag</Label><Input value={form.asset_tag ?? ""} onChange={e => up("asset_tag", e.target.value)} className="h-9 text-sm" /></div>
              <div className="space-y-1.5"><Label className="text-xs">Serial Number</Label><Input value={form.serial_number ?? ""} onChange={e => up("serial_number", e.target.value)} className="h-9 text-sm" /></div>
              <div className="space-y-1.5">
                <Label className="text-xs">Type</Label>
                <Select value={form.asset_type_id ?? ""} onValueChange={v => up("asset_type_id", v)}><SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select..." /></SelectTrigger><SelectContent>{assetTypes.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-1.5"><Label className="text-xs">Make</Label><Input value={form.make ?? ""} onChange={e => up("make", e.target.value)} className="h-9 text-sm" /></div>
              <div className="space-y-1.5"><Label className="text-xs">Model</Label><Input value={form.model ?? ""} onChange={e => up("model", e.target.value)} className="h-9 text-sm" /></div>
              <div className="space-y-1.5">
                <Label className="text-xs">Status</Label>
                <Select value={form.status ?? "active"} onValueChange={v => up("status", v)}><SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger><SelectContent>{STATUS_OPTIONS.map(s => <SelectItem key={s} value={s} className="capitalize">{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-1.5"><Label className="text-xs">Vendor</Label><Input value={form.vendor ?? ""} onChange={e => up("vendor", e.target.value)} className="h-9 text-sm" /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Technical</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label className="text-xs">OS</Label><Input value={form.operating_system ?? ""} onChange={e => up("operating_system", e.target.value)} className="h-9 text-sm" /></div>
              <div className="space-y-1.5"><Label className="text-xs">OS Version</Label><Input value={form.os_version ?? ""} onChange={e => up("os_version", e.target.value)} className="h-9 text-sm" /></div>
              <div className="space-y-1.5"><Label className="text-xs">MAC Address</Label><Input value={form.mac_address ?? ""} onChange={e => up("mac_address", e.target.value)} className="h-9 text-sm" /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Financial</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label className="text-xs">Purchase Date</Label><Input type="date" value={form.purchase_date ?? ""} onChange={e => up("purchase_date", e.target.value)} className="h-9 text-sm" /></div>
              <div className="space-y-1.5"><Label className="text-xs">Purchase Cost</Label><Input type="number" value={form.purchase_cost ?? ""} onChange={e => up("purchase_cost", e.target.value)} className="h-9 text-sm" /></div>
              <div className="space-y-1.5"><Label className="text-xs">Warranty Expiry</Label><Input type="date" value={form.warranty_expiry ?? ""} onChange={e => up("warranty_expiry", e.target.value)} className="h-9 text-sm" /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Notes</CardTitle></CardHeader>
            <CardContent>
              <Textarea value={form.notes ?? ""} onChange={e => up("notes", e.target.value)} className="text-sm min-h-[80px]" />
            </CardContent>
          </Card>
        </div>

        {/* RIGHT */}
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-2xs text-muted-foreground">Status</span>
                <Badge variant="secondary" className="capitalize text-[10px]">{form.status}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-2xs text-muted-foreground">Warranty</span>
                <Badge variant="secondary" className={`text-[10px] capitalize ${warrantyStatus === "expired" ? "bg-destructive/10 text-destructive" : warrantyStatus === "expiring" ? "bg-warning/10 text-warning" : "bg-accent/10 text-accent"}`}>
                  {warrantyStatus}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Assignment</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Assigned To</Label>
                <Select value={form.assigned_to_id ?? "__none__"} onValueChange={v => up("assigned_to_id", v === "__none__" ? null : v)}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder="None" /></SelectTrigger><SelectContent><SelectItem value="__none__">None</SelectItem>{profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Department</Label>
                <Select value={form.org_department_id ?? "__none__"} onValueChange={v => up("org_department_id", v === "__none__" ? null : v)}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder="None" /></SelectTrigger><SelectContent><SelectItem value="__none__">None</SelectItem>{departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Location</Label>
                <Select value={form.location_id ?? "__none__"} onValueChange={v => up("location_id", v === "__none__" ? null : v)}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder="None" /></SelectTrigger><SelectContent><SelectItem value="__none__">None</SelectItem>{locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Linked Requests ({linkedRequests.length})</CardTitle></CardHeader>
            <CardContent>
              {linkedRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground">No linked requests</p>
              ) : linkedRequests.map(r => (
                <div key={r.id} className="flex items-center gap-2 p-2 rounded hover:bg-muted/50 cursor-pointer" onClick={() => navigate(`/agent/requests/${r.id}`)}>
                  <span className="text-xs font-mono text-muted-foreground">{r.request_number}</span>
                  <span className="text-xs truncate flex-1">{r.title}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
