import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

const NOTIFICATION_TYPES = [
  { key: "assigned", label: "Request assigned to me" },
  { key: "reply", label: "New reply on my request" },
  { key: "reply_agent", label: "New reply on my assigned request" },
  { key: "approval_required", label: "Approval required from me" },
  { key: "approved", label: "Request approved" },
  { key: "rejected", label: "Request rejected" },
  { key: "status_changed", label: "Status changed on my request" },
  { key: "sla_warning", label: "SLA breach warning" },
  { key: "sla_breached", label: "SLA breached" },
  { key: "mention", label: "Mentioned in a note" },
];

interface Prefs {
  [key: string]: { in_app: boolean; email: boolean };
}

export default function NotificationPreferencesPage() {
  const { user, profile } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile?.preferences && typeof profile.preferences === "object" && (profile.preferences as any).notifications) {
      setPrefs((profile.preferences as any).notifications);
    } else {
      const defaults: Prefs = {};
      NOTIFICATION_TYPES.forEach(t => { defaults[t.key] = { in_app: true, email: true }; });
      setPrefs(defaults);
    }
  }, [profile]);

  const toggle = async (key: string, channel: "in_app" | "email") => {
    const updated = {
      ...prefs,
      [key]: {
        in_app: prefs[key]?.in_app ?? true,
        email: prefs[key]?.email ?? true,
        [channel]: !(prefs[key]?.[channel] ?? true),
      },
    };
    setPrefs(updated);
    setSaving(true);

    const currentPrefs = (profile?.preferences && typeof profile.preferences === "object") ? profile.preferences : {};
    const { error } = await supabase
      .from("profiles")
      .update({ preferences: { ...currentPrefs as any, notifications: updated } })
      .eq("id", user!.id);

    if (error) toast.error(error.message);
    else toast.success("Preferences saved");
    setSaving(false);
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-lg font-semibold">Notification Preferences</h1>
        <p className="text-sm text-muted-foreground">Choose which notifications you receive</p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Notification Channels</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-[1fr_80px_80px] gap-y-3 gap-x-2 items-center">
            <span className="text-xs font-medium text-muted-foreground">Type</span>
            <span className="text-xs font-medium text-muted-foreground text-center">In-App</span>
            <span className="text-xs font-medium text-muted-foreground text-center">Email</span>
            {NOTIFICATION_TYPES.map(t => (
              <>
                <span key={`label-${t.key}`} className="text-sm">{t.label}</span>
                <div key={`inapp-${t.key}`} className="flex justify-center">
                  <Switch
                    checked={prefs[t.key]?.in_app ?? true}
                    onCheckedChange={() => toggle(t.key, "in_app")}
                    disabled={saving}
                  />
                </div>
                <div key={`email-${t.key}`} className="flex justify-center">
                  <Switch
                    checked={prefs[t.key]?.email ?? true}
                    onCheckedChange={() => toggle(t.key, "email")}
                    disabled={saving}
                  />
                </div>
              </>
            ))}
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Email notifications will be sent when configured. In-app notifications appear in the bell icon.
      </p>
    </div>
  );
}
