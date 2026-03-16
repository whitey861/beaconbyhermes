import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Camera, Save, Moon, Sun } from "lucide-react";
import { useNavigate } from "react-router-dom";

const TIMEZONES = [
  "Australia/Sydney", "Australia/Melbourne", "Australia/Brisbane", "Australia/Perth",
  "Australia/Adelaide", "Australia/Hobart", "Australia/Darwin",
  "Pacific/Auckland", "UTC", "America/New_York", "America/Los_Angeles", "Europe/London",
];

export default function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [form, setForm] = useState({
    display_name: profile?.display_name ?? "",
    phone: (profile as any)?.phone ?? "",
    mobile: (profile as any)?.mobile ?? "",
    job_title: profile?.job_title ?? "",
    timezone: (profile as any)?.timezone ?? "Australia/Sydney",
  });
  const [uploading, setUploading] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [darkMode, setDarkMode] = useState(
    (profile?.preferences as any)?.theme === "dark"
  );
  const { toast } = useToast();
  const navigate = useNavigate();

  const initials = profile?.full_name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) ?? "?";

  const saveProfile = async () => {
    await supabase.from("profiles").update({
      display_name: form.display_name || null,
      phone: form.phone || null,
      mobile: form.mobile || null,
      job_title: form.job_title || null,
      timezone: form.timezone,
    }).eq("id", user!.id);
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

  const toggleTheme = async () => {
    const newTheme = darkMode ? "light" : "dark";
    setDarkMode(!darkMode);
    const prefs = { ...((profile?.preferences as any) ?? {}), theme: newTheme };
    await supabase.from("profiles").update({ preferences: prefs }).eq("id", user!.id);
    document.documentElement.classList.toggle("dark", newTheme === "dark");
    await refreshProfile();
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="text-lg font-semibold">Profile & Preferences</h1>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Avatar</CardTitle></CardHeader>
        <CardContent className="flex items-center gap-4">
          <div className="relative">
            <Avatar className="h-16 w-16">
              <AvatarImage src={profile?.avatar_url ?? undefined} />
              <AvatarFallback className="bg-primary text-primary-foreground text-lg">{initials}</AvatarFallback>
            </Avatar>
            <label className="absolute -bottom-1 -right-1 h-6 w-6 bg-primary rounded-full flex items-center justify-center cursor-pointer hover:bg-primary/90">
              <Camera className="h-3 w-3 text-primary-foreground" />
              <input type="file" accept="image/*" className="hidden" onChange={uploadAvatar} disabled={uploading} />
            </label>
          </div>
          <div>
            <p className="text-sm font-medium">{profile?.full_name}</p>
            <p className="text-xs text-muted-foreground">{profile?.email}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Personal Details</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div><Label className="text-xs">Display Name</Label>
            <Input value={form.display_name} onChange={e => setForm({ ...form, display_name: e.target.value })} className="h-8 text-xs" placeholder={profile?.full_name} /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Phone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Mobile</Label><Input value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} className="h-8 text-xs" /></div>
          </div>
          <div><Label className="text-xs">Job Title</Label>
            <Input value={form.job_title} onChange={e => setForm({ ...form, job_title: e.target.value })} className="h-8 text-xs" /></div>
          <div><Label className="text-xs">Timezone</Label>
            <Select value={form.timezone} onValueChange={v => setForm({ ...form, timezone: v })}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{TIMEZONES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button size="sm" onClick={saveProfile}><Save className="h-3 w-3 mr-1" /> Save Changes</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Change Password</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div><Label className="text-xs">New Password</Label>
            <Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="h-8 text-xs" placeholder="Min 6 characters" /></div>
          <Button size="sm" variant="outline" onClick={changePassword} disabled={!newPassword}>Update Password</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Appearance</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {darkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              <span className="text-sm">{darkMode ? "Dark Mode" : "Light Mode"}</span>
            </div>
            <Switch checked={darkMode} onCheckedChange={toggleTheme} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Notification Preferences</CardTitle></CardHeader>
        <CardContent>
          <Button size="sm" variant="outline" onClick={() => navigate("/profile/notifications")}>Manage Notifications</Button>
        </CardContent>
      </Card>
    </div>
  );
}
