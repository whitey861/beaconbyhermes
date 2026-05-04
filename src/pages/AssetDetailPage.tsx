import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Save, Laptop, Settings, Wrench, DollarSign, CheckCircle2, AlertTriangle, CircleDot, Calendar as CalendarIcon } from "lucide-react";
import { format } from "date-fns";

const STATUS_OPTIONS = ["active", "inactive", "in_repair", "retired", "disposed"];

interface FieldProps {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  type?: string;
  mono?: boolean;
  readOnly?: boolean;
}
function Field({ label, value, onChange, type = "text", mono, readOnly }: FieldProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-semibold uppercase tracking-[0.04em]" style={{ color: "var(--text-3)" }}>{label}</label>
        {readOnly && <span className="text-[9px] uppercase tracking-wider" style={{ color: "var(--text-4)" }}>Read only</span>}
      </div>
      <Input
        type={type}
        value={value ?? ""}
        onChange={e => onChange?.(e.target.value)}
        readOnly={readOnly || !onChange}
        className="h-9 px-3 text-[13px] font-medium rounded-lg"
        style={{
          backgroundColor: readOnly ? "var(--surface-3)" : "#fff",
          border: "1px solid var(--border)",
          fontFamily: mono ? "var(--font-mono, 'JetBrains Mono', monospace)" : "var(--font-body, 'Plus Jakarta Sans', sans-serif)",
        }}
      />
    </div>
  );
}

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}
function SelectField({ label, value, onChange, options, placeholder }: SelectFieldProps) {
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-semibold uppercase tracking-[0.04em]" style={{ color: "var(--text-3)" }}>{label}</label>
      <Select value={value || "__none__"} onValueChange={v => onChange(v === "__none__" ? "" : v)}>
        <SelectTrigger
          className="h-9 px-3 text-[13px] font-medium rounded-lg"
          style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}
        >
          <SelectValue placeholder={placeholder ?? "Select..."} />
        </SelectTrigger>
        <SelectContent>
          {placeholder && <SelectItem value="__none__">{placeholder}</SelectItem>}
          {options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function Fieldset({ icon: Icon, title, children }: { icon: any; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[12px] overflow-hidden" style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}>
      <header className="flex items-center gap-2 px-4 py-3" style={{ backgroundColor: "var(--surface-2)", borderBottom: "1px solid var(--border)" }}>
        <Icon className="h-4 w-4" style={{ color: "var(--ws)" }} />
        <span className="text-[13px] font-semibold" style={{ color: "var(--text)" }}>{title}</span>
      </header>
      <div className="p-[18px] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {children}
      </div>
    </section>
  );
}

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
      supabase.from("assets").select("*, asset_type:asset_type_id(name), assigned_to:assigned_to_id(full_name), org_department:org_department_id(name), location:location_id(name)").eq("id", id).single(),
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
      asset_type_id: form.asset_type_id || null, make: form.make, model: form.model,
      status: form.status, assigned_to_id: form.assigned_to_id || null,
      org_department_id: form.org_department_id || null,
      location_id: form.location_id || null,
      operating_system: form.operating_system, os_version: form.os_version,
      vendor: form.vendor, purchase_date: form.purchase_date || null,
      purchase_cost: form.purchase_cost ? parseFloat(form.purchase_cost) : null,
      warranty_expiry: form.warranty_expiry || null, notes: form.notes,
      mac_address: form.mac_address,
      ip_address: form.ip_address || null,
      cpu: form.cpu || null,
      ram: form.ram || null,
      cost_centre: form.cost_centre || null,
    }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Asset saved"); loadData(); }
    setSaving(false);
  };

  const up = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }));

  if (loading || !asset) return <div className="flex items-center justify-center py-20"><p className="text-sm text-muted-foreground">Loading...</p></div>;

  const warrantyDiff = form.warranty_expiry ? new Date(form.warranty_expiry).getTime() - Date.now() : null;
  const warrantyStatus = warrantyDiff === null ? "Unknown" : warrantyDiff < 0 ? "Expired" : warrantyDiff < 90 * 86400000 ? "Expiring soon" : "Valid";

  const typeName = asset.asset_type?.name ?? "Asset";
  const assigneeName = asset.assigned_to?.full_name ?? "Unassigned";
  const deptName = asset.org_department?.name ?? "—";
  const locName = asset.location?.name ?? "—";

  // Lifecycle ribbon
  const lifecycle = [
    asset.purchase_date && { label: "Acquired", date: asset.purchase_date, color: "var(--ok)" },
    asset.assigned_to && { label: `Assigned to ${assigneeName}`, date: asset.updated_at ?? asset.created_at, color: "var(--ws)" },
    { label: "Last service", date: asset.updated_at ?? asset.created_at, color: "var(--warn)" },
    asset.warranty_expiry && { label: warrantyDiff && warrantyDiff < 0 ? "Warranty expired" : "Warranty expires", date: asset.warranty_expiry, color: "var(--text-4)" },
  ].filter(Boolean) as { label: string; date: string; color: string }[];

  return (
    <div className="space-y-4">
      {/* Top action bar */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/assets")}><ArrowLeft className="h-4 w-4" /></Button>
        <span className="text-[11px] font-mono px-2 py-0.5 rounded" style={{ backgroundColor: "var(--surface-3)", color: "var(--text-2)" }}>{form.asset_tag ?? "No Tag"}</span>
        <div className="flex-1" />
        <Button size="sm" disabled={saving} onClick={handleSave} className="ws-btn-primary"><Save className="h-4 w-4 mr-1" /> {saving ? "Saving..." : "Save"}</Button>
      </div>

      {/* HERO */}
      <div
        className="relative overflow-hidden rounded-[14px] p-[22px] text-white"
        style={{ background: "linear-gradient(135deg, var(--ws-it) 0%, var(--ws-it-dark) 100%)" }}
      >
        <div className="absolute -right-[100px] -top-[100px] h-[200px] w-[200px] rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.06)" }} />
        <div className="relative grid grid-cols-1 md:grid-cols-[88px_1fr_auto] gap-5 items-start">
          {/* Icon tile */}
          <div className="h-[88px] w-[88px] rounded-[14px] flex items-center justify-center" style={{ backgroundColor: "rgba(255,255,255,0.14)" }}>
            <Laptop className="h-10 w-10 text-white" />
          </div>

          {/* Middle */}
          <div className="space-y-2 min-w-0">
            <div className="text-[11px] uppercase tracking-[0.08em] font-semibold" style={{ color: "rgba(255,255,255,0.6)" }}>
              {typeName} · {asset.make ?? "—"} · {asset.model ?? "—"}
            </div>
            <h1 className="font-[600] text-[22px] leading-tight truncate" style={{ fontFamily: "Sora, system-ui, sans-serif", letterSpacing: "-0.01em" }}>
              {assigneeName === "Unassigned" ? `Unassigned — ${form.name ?? "Asset"}` : `Assigned to ${assigneeName}, ${deptName} · ${locName}`}
            </h1>
            <div className="flex items-stretch gap-0 mt-3 flex-wrap">
              {[
                { label: "Serial", value: form.serial_number ?? "—", mono: true },
                { label: "MAC", value: form.mac_address ?? "—", mono: true },
                { label: "Purchased", value: form.purchase_date ? format(new Date(form.purchase_date), "dd MMM yyyy") : "—" },
                { label: "Warranty", value: warrantyStatus },
              ].map((s, i) => (
                <div key={s.label} className="px-4 first:pl-0" style={{ borderLeft: i === 0 ? "none" : "1px solid rgba(255,255,255,0.15)" }}>
                  <div className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>{s.label}</div>
                  <div className="text-[13px] font-medium" style={{ fontFamily: s.mono ? "var(--font-mono, 'JetBrains Mono', monospace)" : "inherit" }}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right pill */}
          <div className="self-start">
            <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-white" style={{ backgroundColor: "rgba(255,255,255,0.18)" }}>
              {linkedRequests.length} linked request{linkedRequests.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
        <div className="space-y-4">
          <Fieldset icon={Settings} title="General">
            <Field label="Name" value={form.name} onChange={v => up("name", v)} />
            <Field label="Asset Tag" value={form.asset_tag} onChange={v => up("asset_tag", v)} mono />
            <Field label="Serial Number" value={form.serial_number} onChange={v => up("serial_number", v)} mono />
            <SelectField label="Type" value={form.asset_type_id} onChange={v => up("asset_type_id", v)} options={assetTypes.map(t => ({ value: t.id, label: t.name }))} placeholder="Select type" />
            <Field label="Make" value={form.make} onChange={v => up("make", v)} />
            <Field label="Model" value={form.model} onChange={v => up("model", v)} />
            <SelectField label="Status" value={form.status ?? "active"} onChange={v => up("status", v)} options={STATUS_OPTIONS.map(s => ({ value: s, label: s.replace(/_/g, " ") }))} />
            <Field label="Vendor" value={form.vendor} onChange={v => up("vendor", v)} />
          </Fieldset>

          <Fieldset icon={Wrench} title="Technical">
            <Field label="Operating System" value={form.operating_system} onChange={v => up("operating_system", v)} />
            <Field label="OS Version" value={form.os_version} onChange={v => up("os_version", v)} />
            <Field label="MAC Address" value={form.mac_address} onChange={v => up("mac_address", v)} mono />
            <Field label="IP Address" value={form.ip_address ?? ""} onChange={v => up("ip_address", v)} mono />
            <Field label="CPU" value={form.cpu ?? ""} onChange={v => up("cpu", v)} />
            <Field label="RAM" value={form.ram ?? ""} onChange={v => up("ram", v)} />
          </Fieldset>

          <Fieldset icon={DollarSign} title="Financial">
            <Field label="Purchase Date" value={form.purchase_date ?? ""} onChange={v => up("purchase_date", v)} type="date" />
            <Field label="Purchase Cost" value={form.purchase_cost ?? ""} onChange={v => up("purchase_cost", v)} type="number" />
            <Field label="Warranty Expiry" value={form.warranty_expiry ?? ""} onChange={v => up("warranty_expiry", v)} type="date" />
            <Field label="Vendor" value={form.vendor} onChange={v => up("vendor", v)} />
            <Field label="Cost Centre" value={form.cost_centre ?? ""} onChange={v => up("cost_centre", v)} />
          </Fieldset>

          <Fieldset icon={Settings} title="Notes">
            <div className="col-span-full">
              <Textarea value={form.notes ?? ""} onChange={e => up("notes", e.target.value)} className="text-[13px] min-h-[90px] rounded-lg" style={{ border: "1px solid var(--border)" }} />
            </div>
          </Fieldset>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Assignment */}
          <section className="rounded-[12px] overflow-hidden" style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}>
            <header className="flex items-center gap-2 px-4 py-3" style={{ backgroundColor: "var(--surface-2)", borderBottom: "1px solid var(--border)" }}>
              <CircleDot className="h-4 w-4" style={{ color: "var(--ws)" }} />
              <span className="text-[13px] font-semibold">Assignment</span>
            </header>
            <div className="p-[18px] space-y-3">
              <SelectField label="Assigned To" value={form.assigned_to_id ?? ""} onChange={v => up("assigned_to_id", v)} options={profiles.map(p => ({ value: p.id, label: p.full_name }))} placeholder="None" />
              <SelectField label="Department" value={form.org_department_id ?? ""} onChange={v => up("org_department_id", v)} options={departments.map(d => ({ value: d.id, label: d.name }))} placeholder="None" />
              <SelectField label="Location" value={form.location_id ?? ""} onChange={v => up("location_id", v)} options={locations.map(l => ({ value: l.id, label: l.name }))} placeholder="None" />
            </div>
          </section>

          {/* Lifecycle ribbon */}
          <section className="rounded-[12px] overflow-hidden" style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}>
            <header className="flex items-center gap-2 px-4 py-3" style={{ backgroundColor: "var(--surface-2)", borderBottom: "1px solid var(--border)" }}>
              <CalendarIcon className="h-4 w-4" style={{ color: "var(--ws)" }} />
              <span className="text-[13px] font-semibold">Lifecycle</span>
            </header>
            <div className="p-[18px] relative">
              <div className="absolute left-[26px] top-[24px] bottom-[24px] w-px" style={{ borderLeft: "1px dashed var(--border-strong, var(--border))" }} />
              <ul className="space-y-3 relative">
                {lifecycle.map((e, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="h-[10px] w-[10px] rounded-full mt-1.5 flex-shrink-0 ring-2 ring-white relative z-10" style={{ backgroundColor: e.color }} />
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium truncate" style={{ color: "var(--text)" }}>{e.label}</div>
                      <div className="text-[11px] tnum" style={{ color: "var(--text-3)" }}>{format(new Date(e.date), "dd MMM yyyy")}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Linked Requests */}
          <section className="rounded-[12px] overflow-hidden" style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}>
            <header className="flex items-center gap-2 px-4 py-3" style={{ backgroundColor: "var(--surface-2)", borderBottom: "1px solid var(--border)" }}>
              <AlertTriangle className="h-4 w-4" style={{ color: "var(--ws)" }} />
              <span className="text-[13px] font-semibold">Linked Requests ({linkedRequests.length})</span>
            </header>
            <div className="p-3">
              {linkedRequests.length === 0 ? (
                <p className="text-[12px] py-2 text-center" style={{ color: "var(--text-3)" }}>No linked requests</p>
              ) : linkedRequests.map(r => (
                <div key={r.id} className="flex items-center gap-2 p-2 rounded-md hover:bg-muted/50 cursor-pointer" onClick={() => navigate(`/agent/requests/${r.id}`)}>
                  <span className="text-[11px] font-mono" style={{ color: "var(--text-3)" }}>{r.request_number}</span>
                  <span className="text-[12px] truncate flex-1">{r.title}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
