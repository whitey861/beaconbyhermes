import { useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Camera, Save, Moon, Sun, User, MapPin, Sliders, Bell as BellIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";

const TIMEZONES = [
  "Australia/Sydney", "Australia/Melbourne", "Australia/Brisbane", "Australia/Perth",
  "Australia/Adelaide", "Australia/Hobart", "Australia/Darwin",
  "Pacific/Auckland", "UTC", "America/New_York", "America/Los_Angeles", "Europe/London",
];

function Field({ label, value, onChange, type = "text", placeholder }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; readOnly?: boolean; hint?: string;
}) {
  return (
    <div>
      <label style={{ fontSize: 11, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</label>
      <Input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        style={{ height: 36, marginTop: 4, borderRadius: 8 }}
      />
    </div>
  );
}

function SelectField({ label, value, onChange, options, placeholder }: {
  label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[]; placeholder?: string;
}) {
  return (
    <div>
      <label style={{ fontSize: 11, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</label>
      <Select value={value || undefined} onValueChange={onChange}>
        <SelectTrigger style={{ height: 36, marginTop: 4, borderRadius: 8 }}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function Fieldset({ icon: Icon, title, children }: { icon: any; title: string; children: React.ReactNode }) {
  return (
    <section style={{ background: "var(--surface)", border: "1px solid hsl(var(--border))", borderRadius: 12 }}>
      <header className="flex items-center gap-2" style={{ padding: "12px 16px", borderBottom: "1px solid hsl(var(--border))" }}>
        <Icon size={14} style={{ color: "var(--ws)" }} />
        <h2 style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text)" }}>{title}</h2>
      </header>
      <div style={{ padding: 16 }} className="space-y-3">{children}</div>
    </section>
  );
}

export default function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const adManaged = !!(profile as any)?.ad_object_id;
  const [form, setForm] = useState({
    display_name: profile?.display_name ?? "",
    phone: (profile as any)?.phone ?? "",
    mobile: (profile as any)?.mobile ?? "",
    job_title: profile?.job_title ?? "",
    timezone: (profile as any)?.timezone ?? "Australia/Sydney",
  });
  const [uploading, setUploading] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [darkMode, setDarkMode] = useState((profile?.preferences as any)?.theme === "dark");
  const [density, setDensity] = useState<"dense" | "comfortable">(
    ((profile?.preferences as any)?.density === "comfortable") ? "comfortable" : "dense"
  );

  const initials = useMemo(() => {
    const n = profile?.full_name || profile?.display_name || "?";
    return n.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase();
  }, [profile]);

  const memberSince = (profile as any)?.created_at ? new Date((profile as any).created_at) : null;

  const saveProfile = async () => {
    const patch: Record<string, any> = {
      display_name: form.display_name || null,
      mobile: form.mobile || null,
      timezone: form.timezone,
    };
    // AD-sourced fields are managed by the directory; never overwrite from UI.
    if (!adManaged) {
      patch.phone = form.phone || null;
      patch.job_title = form.job_title || null;
    }
    await supabase.from("profiles").update(patch).eq("id", user!.id);
    await refreshProfile();
    toast({ title: "Profile saved" });
  };

  const uploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/avatar.${ext}`;
    await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(path);
    await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("id", user.id);
    await refreshProfile();
    setUploading(false);
    toast({ title: "Avatar updated" });
  };

  const changePassword = async () => {
    if (newPassword.length < 6) { toast({ title: "Password must be at least 6 characters", variant: "destructive" }); return; }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Password updated" }); setNewPassword(""); }
  };

  const updatePref = async (patch: Record<string, any>) => {
    const prefs = { ...((profile?.preferences as any) ?? {}), ...patch };
    await supabase.from("profiles").update({ preferences: prefs }).eq("id", user!.id);
    await refreshProfile();
  };

  const toggleTheme = async (checked: boolean) => {
    setDarkMode(checked);
    const newTheme = checked ? "dark" : "light";
    document.documentElement.classList.toggle("dark", checked);
    await updatePref({ theme: newTheme });
  };

  const setDensityPref = async (val: "dense" | "comfortable") => {
    setDensity(val);
    await updatePref({ density: val });
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-6">
      <div className="grid gap-6" style={{ gridTemplateColumns: "minmax(0, 1fr) 280px" }}>
        {/* Left: form */}
        <div className="space-y-5 min-w-0">
          <Fieldset icon={User} title="Personal Details">
            {adManaged && (
              <div style={{ fontSize: 11, color: "var(--text-3)", padding: "6px 10px", background: "var(--ws-tint)", borderRadius: 8 }}>
                Job title and phone are synced from Active Directory and cannot be edited here.
              </div>
            )}
            <Field label="Display Name" value={form.display_name} onChange={v => setForm({ ...form, display_name: v })} placeholder={profile?.full_name} />
            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Job Title</label>
              <Input value={form.job_title} onChange={e => setForm({ ...form, job_title: e.target.value })} disabled={adManaged} style={{ height: 36, marginTop: 4, borderRadius: 8 }} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Phone</label>
                <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} disabled={adManaged} style={{ height: 36, marginTop: 4, borderRadius: 8 }} />
              </div>
              <Field label="Mobile" value={form.mobile} onChange={v => setForm({ ...form, mobile: v })} />
            </div>
          </Fieldset>

          <Fieldset icon={MapPin} title="Location & Department">
            <SelectField
              label="Timezone"
              value={form.timezone}
              onChange={v => setForm({ ...form, timezone: v })}
              options={TIMEZONES.map(t => ({ value: t, label: t }))}
            />
          </Fieldset>

          <Fieldset icon={Sliders} title="Preferences">
            {/* Dark mode */}
            <div className="flex items-center justify-between" style={{ padding: "10px 0" }}>
              <div className="flex items-center gap-2.5">
                {darkMode ? <Moon size={16} style={{ color: "var(--ws)" }} /> : <Sun size={16} style={{ color: "var(--ws)" }} />}
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text)" }}>Dark mode</div>
                  <div style={{ fontSize: 12, color: "var(--text-3)" }}>Use a dark colour palette across the app.</div>
                </div>
              </div>
              <Switch checked={darkMode} onCheckedChange={toggleTheme} />
            </div>

            {/* Density */}
            <div style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text)", marginBottom: 2 }}>Density</div>
              <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 8 }}>Spacing in tables and lists.</div>
              <div className="grid grid-cols-2 gap-2">
                {(["dense", "comfortable"] as const).map(opt => {
                  const active = density === opt;
                  return (
                    <button
                      key={opt}
                      onClick={() => setDensityPref(opt)}
                      style={{
                        padding: "10px 12px",
                        textAlign: "left",
                        borderRadius: 10,
                        border: active ? "2px solid var(--ws)" : "1px solid hsl(var(--border))",
                        background: active ? "var(--ws-tint)" : "var(--surface)",
                        color: "var(--text)",
                        fontSize: 13,
                        fontWeight: active ? 600 : 500,
                        textTransform: "capitalize",
                      }}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </Fieldset>

          <Fieldset icon={BellIcon} title="Notifications">
            <p style={{ fontSize: 12, color: "var(--text-3)" }}>Choose which events trigger an in-app notification or email.</p>
            <Button variant="outline" onClick={() => navigate("/profile/notifications")} style={{ height: 36, borderRadius: 8 }}>
              Manage notification preferences →
            </Button>
          </Fieldset>

          <Fieldset icon={Sliders} title="Change Password">
            <Field label="New Password" type="password" value={newPassword} onChange={setNewPassword} placeholder="Min 6 characters" />
            <Button variant="outline" onClick={changePassword} disabled={!newPassword} style={{ height: 36, borderRadius: 8 }}>
              Update Password
            </Button>
          </Fieldset>

          {/* Save button */}
          <Button
            onClick={saveProfile}
            className="w-full hover:opacity-90"
            style={{
              backgroundColor: "var(--ws)", color: "var(--ws-text)",
              height: 44, borderRadius: 10, fontFamily: "Sora, system-ui, sans-serif", fontWeight: 600,
            }}
          >
            <Save className="h-4 w-4 mr-2" /> Save Changes
          </Button>
        </div>

        {/* Right: account summary */}
        <aside>
          <div style={{
            background: "var(--surface)",
            border: "1px solid hsl(var(--border))",
            borderRadius: 12,
            padding: 24,
            position: "sticky",
            top: 80,
          }} className="text-center">
            {/* Avatar */}
            <div className="relative mx-auto" style={{ width: 72, height: 72 }}>
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={profile?.full_name || "Avatar"} style={{ width: 72, height: 72, borderRadius: 999, objectFit: "cover" }} />
              ) : (
                <div style={{
                  width: 72, height: 72, borderRadius: 999,
                  background: "var(--ws-50)", color: "var(--ws)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: "Sora, system-ui, sans-serif", fontSize: 28, fontWeight: 600,
                }}>
                  {initials}
                </div>
              )}
              <label className="absolute" style={{
                bottom: -2, right: -2,
                background: "var(--ws)", color: "var(--ws-text)",
                width: 24, height: 24, borderRadius: 999,
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer",
              }}>
                <Camera size={12} />
                <input type="file" accept="image/*" className="hidden" onChange={uploadAvatar} disabled={uploading} />
              </label>
            </div>

            {/* Change photo */}
            <label style={{ fontSize: 12, color: "var(--ws)", fontWeight: 600, marginTop: 10, display: "inline-block", cursor: "pointer" }}>
              Change photo
              <input type="file" accept="image/*" className="hidden" onChange={uploadAvatar} disabled={uploading} />
            </label>

            {/* Name */}
            <div className="font-display" style={{ fontSize: 18, fontWeight: 600, color: "var(--text)", marginTop: 12, letterSpacing: "-0.02em" }}>
              {profile?.full_name || profile?.display_name || "—"}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{profile?.email}</div>

            {/* Role / workspace badges */}
            <div className="flex items-center justify-center gap-1.5 flex-wrap" style={{ marginTop: 12 }}>
              {(profile as any)?.role && (
                <span style={{
                  fontSize: 11, fontWeight: 600,
                  padding: "2px 10px", borderRadius: 999,
                  background: "var(--ws-tint)", color: "var(--ws)",
                  textTransform: "capitalize",
                }}>
                  {String((profile as any).role).replace(/_/g, " ")}
                </span>
              )}
            </div>

            {/* Member since */}
            {memberSince && (
              <div style={{
                fontSize: 11, color: "var(--text-3)",
                fontFamily: "ui-monospace, SFMono-Regular, monospace",
                marginTop: 14,
              }}>
                Member since {memberSince.toLocaleDateString("en-AU", { month: "short", year: "numeric" })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
