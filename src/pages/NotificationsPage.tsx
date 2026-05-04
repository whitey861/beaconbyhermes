import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import {
  Bell, CheckCheck, UserCheck, MessageSquare, ShieldCheck,
  XCircle, Clock, AlertTriangle, Info,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

type IconCfg = {
  icon: typeof Bell;
  group: "request" | "approval" | "sla" | "system";
  label: string;
};

const TYPE_CONFIG: Record<string, IconCfg> = {
  assigned:          { icon: UserCheck,      group: "request",  label: "Assignment" },
  reply:             { icon: MessageSquare,  group: "request",  label: "Reply" },
  status_changed:    { icon: Clock,          group: "request",  label: "Status" },
  mention:           { icon: MessageSquare,  group: "request",  label: "Mention" },
  approval_required: { icon: ShieldCheck,    group: "approval", label: "Approval" },
  approved:          { icon: ShieldCheck,    group: "approval", label: "Approved" },
  rejected:          { icon: XCircle,        group: "approval", label: "Rejected" },
  sla_warning:       { icon: AlertTriangle,  group: "sla",      label: "SLA Warning" },
  sla_breached:      { icon: AlertTriangle,  group: "sla",      label: "SLA Breach" },
};

const GROUP_COLOUR: Record<IconCfg["group"], string> = {
  request:  "var(--ws)",
  approval: "var(--warn)",
  sla:      "var(--danger)",
  system:   "var(--text-3)",
};
const GROUP_BG: Record<IconCfg["group"], string> = {
  request:  "var(--ws-50)",
  approval: "var(--warn-bg)",
  sla:      "var(--danger-bg)",
  system:   "var(--surface-3)",
};

const TABS = [
  { key: "all",       label: "All" },
  { key: "unread",    label: "Unread" },
  { key: "request",   label: "Requests" },
  { key: "approval",  label: "Approvals" },
  { key: "sla",       label: "SLA" },
  { key: "system",    label: "System" },
];

export default function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("all");

  useEffect(() => { if (user) loadAll(); }, [user]);

  const loadAll = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("notifications").select("*")
      .eq("recipient_id", user!.id)
      .order("created_at", { ascending: false }).limit(100);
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
    loadAll();
  };

  const filtered = useMemo(() => notifications.filter(n => {
    const cfg = TYPE_CONFIG[n.type];
    const group = cfg?.group || "system";
    if (tab === "all") return true;
    if (tab === "unread") return !n.is_read;
    return group === tab;
  }), [notifications, tab]);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="max-w-4xl mx-auto px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display" style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)" }}>
          Notifications
        </h1>
        {unreadCount > 0 && (
          <Button
            variant="outline"
            onClick={markAllRead}
            style={{ height: 32, color: "var(--ws)", borderColor: "hsl(var(--border))", borderRadius: 8 }}
          >
            <CheckCheck className="h-3.5 w-3.5 mr-1.5" /> Mark all as read
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: "1px solid hsl(var(--border))" }} className="flex gap-1 overflow-x-auto">
        {TABS.map(t => {
          const active = tab === t.key;
          const count = t.key === "all"
            ? notifications.length
            : t.key === "unread"
              ? unreadCount
              : notifications.filter(n => (TYPE_CONFIG[n.type]?.group || "system") === t.key).length;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                padding: "10px 14px",
                fontSize: 13,
                fontWeight: active ? 600 : 500,
                color: active ? "var(--ws)" : "var(--text-3)",
                borderBottom: active ? "2px solid var(--ws)" : "2px solid transparent",
                marginBottom: -1,
                whiteSpace: "nowrap",
                background: "transparent",
              }}
            >
              {t.label} <span style={{ color: active ? "var(--ws)" : "var(--text-4)", fontWeight: 500 }}>({count})</span>
            </button>
          );
        })}
      </div>

      {/* List */}
      {loading ? (
        <p style={{ fontSize: 13, color: "var(--text-3)" }}>Loading…</p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Bell size={40} style={{ color: "var(--text-4)", margin: "0 auto" }} />
          <p style={{ fontSize: 14, color: "var(--text-3)", marginTop: 12 }}>You're all caught up</p>
        </div>
      ) : (
        <div style={{ background: "var(--surface)", border: "1px solid hsl(var(--border))", borderRadius: 12, overflow: "hidden" }}>
          {filtered.map((n, i) => {
            const cfg = TYPE_CONFIG[n.type] || { icon: Info, group: "system" as const, label: n.type };
            const Icon = cfg.icon;
            const colour = GROUP_COLOUR[cfg.group];
            const bg = GROUP_BG[cfg.group];
            const unread = !n.is_read;
            return (
              <button
                key={n.id}
                onClick={() => handleClick(n)}
                className="w-full text-left flex items-center gap-3 transition-colors hover:opacity-90"
                style={{
                  height: 56,
                  padding: "0 16px",
                  background: unread ? "var(--ws-tint)" : "var(--surface)",
                  borderTop: i === 0 ? "none" : "1px solid hsl(var(--border))",
                }}
              >
                {/* Unread dot */}
                <span style={{
                  width: 10, height: 10, borderRadius: 999, flexShrink: 0,
                  background: unread ? "var(--ws)" : "transparent",
                }} />
                {/* Icon circle */}
                <span style={{
                  width: 36, height: 36, borderRadius: 999,
                  background: bg, color: colour,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  flexShrink: 0,
                }}>
                  <Icon size={16} />
                </span>
                {/* Centre */}
                <div className="flex-1 min-w-0">
                  <p className="truncate" style={{
                    fontSize: 13,
                    fontWeight: unread ? 600 : 500,
                    color: unread ? "var(--text)" : "var(--text-2)",
                    lineHeight: 1.3,
                  }}>{n.title}</p>
                  {n.body && (
                    <p className="truncate" style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.3 }}>
                      {n.body}
                    </p>
                  )}
                </div>
                {/* Right */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span style={{
                    fontSize: 11, color: "var(--text-4)",
                    fontFamily: "ui-monospace, SFMono-Regular, monospace",
                  }}>
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
