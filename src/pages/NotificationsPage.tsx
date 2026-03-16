import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, UserCheck, MessageSquare, ShieldCheck, XCircle, Clock, AlertTriangle } from "lucide-react";

const TYPE_CONFIG: Record<string, { icon: typeof Bell; color: string; label: string }> = {
  assigned: { icon: UserCheck, color: "text-primary", label: "Assignment" },
  reply: { icon: MessageSquare, color: "text-accent", label: "Reply" },
  approval_required: { icon: ShieldCheck, color: "text-warning", label: "Approval" },
  approved: { icon: ShieldCheck, color: "text-accent", label: "Approved" },
  rejected: { icon: XCircle, color: "text-destructive", label: "Rejected" },
  status_changed: { icon: Clock, color: "text-primary", label: "Status" },
  sla_warning: { icon: AlertTriangle, color: "text-warning", label: "SLA Warning" },
  sla_breached: { icon: AlertTriangle, color: "text-destructive", label: "SLA Breach" },
  mention: { icon: MessageSquare, color: "text-primary", label: "Mention" },
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) loadAll();
  }, [user]);

  const loadAll = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("recipient_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (data) setNotifications(data);
    setLoading(false);
  };

  const markAllRead = async () => {
    await supabase.from("notifications").update({ is_read: true, read_at: new Date().toISOString() })
      .eq("recipient_id", user!.id).eq("is_read", false);
    loadAll();
  };

  const handleClick = async (n: any) => {
    if (!n.is_read) {
      await supabase.from("notifications").update({ is_read: true, read_at: new Date().toISOString() }).eq("id", n.id);
    }
    if (n.request_id) navigate(`/agent/requests/${n.request_id}`);
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Notifications</h1>
          <p className="text-sm text-muted-foreground">{unreadCount} unread</p>
        </div>
        {unreadCount > 0 && (
          <Button size="sm" variant="outline" onClick={markAllRead}>
            <CheckCheck className="h-3.5 w-3.5 mr-1" /> Mark all read
          </Button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : notifications.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No notifications yet.</CardContent></Card>
      ) : (
        <div className="space-y-1">
          {notifications.map(n => {
            const cfg = TYPE_CONFIG[n.type] ?? { icon: Bell, color: "text-muted-foreground", label: n.type };
            const Icon = cfg.icon;
            return (
              <Card key={n.id} className={`cursor-pointer hover:bg-muted/30 transition-colors ${!n.is_read ? "border-primary/20 bg-primary/5" : ""}`}>
                <CardContent className="p-3 flex items-start gap-3" onClick={() => handleClick(n)}>
                  <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${cfg.color}`} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm ${!n.is_read ? "font-medium" : ""}`}>{n.title}</p>
                    {n.body && <p className="text-xs text-muted-foreground mt-0.5">{n.body}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="secondary" className="text-[10px]">{cfg.label}</Badge>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(n.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                    {!n.is_read && <span className="h-2 w-2 rounded-full bg-primary" />}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
