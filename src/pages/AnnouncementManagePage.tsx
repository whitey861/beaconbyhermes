import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Eye, Info, AlertCircle, AlertTriangle, Wrench, Megaphone } from "lucide-react";

const TYPE_ICONS: Record<string, typeof Info> = {
  info: Info, warning: AlertCircle, critical: AlertTriangle, maintenance: Wrench,
};
const TYPE_STYLES: Record<string, { bg: string; border: string }> = {
  info: { bg: "bg-blue-50", border: "border-blue-200" },
  warning: { bg: "bg-amber-50", border: "border-amber-200" },
  critical: { bg: "bg-red-50", border: "border-red-200" },
  maintenance: { bg: "bg-gray-50", border: "border-gray-200" },
};

export default function AnnouncementManagePage() {
  const { user, isSuperAdmin } = useAuth();
  const { currentWorkspaceId, currentWorkspaceShortName } = useWorkspace();

  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [showEditor, setShowEditor] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState("info");
  const [showFrom, setShowFrom] = useState("");
  const [showUntil, setShowUntil] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadAnnouncements(); }, [currentWorkspaceId]);

  const loadAnnouncements = async () => {
    let query = supabase.from("announcements").select("*").order("created_at", { ascending: false });
    if (!isSuperAdmin) {
      query = query.eq("workspace_id", currentWorkspaceId);
    }
    const { data } = await query;
    if (data) setAnnouncements(data);
  };

  const getStatus = (a: any): string => {
    const now = new Date();
    if (a.show_until && new Date(a.show_until) < now) return "expired";
    if (a.show_from && new Date(a.show_from) > now) return "scheduled";
    if (a.is_active) return "active";
    return "inactive";
  };

  const openEditor = (ann?: any) => {
    if (ann) {
      setEditId(ann.id);
      setTitle(ann.title);
      setBody(ann.body);
      setType(ann.type ?? "info");
      setShowFrom(ann.show_from ? ann.show_from.slice(0, 16) : "");
      setShowUntil(ann.show_until ? ann.show_until.slice(0, 16) : "");
    } else {
      setEditId(null);
      setTitle(""); setBody(""); setType("info");
      setShowFrom(new Date().toISOString().slice(0, 16)); setShowUntil("");
    }
    setShowEditor(true);
  };

  const handleSave = async () => {
    if (!title.trim() || !body.trim() || !user) return;
    setSaving(true);
    const payload = {
      title, body, type,
      show_from: showFrom ? new Date(showFrom).toISOString() : new Date().toISOString(),
      show_until: showUntil ? new Date(showUntil).toISOString() : null,
      is_active: true,
      workspace_id: isSuperAdmin ? null : currentWorkspaceId,
      author_id: user.id,
    };

    let error;
    if (editId) {
      ({ error } = await supabase.from("announcements").update(payload).eq("id", editId));
    } else {
      ({ error } = await supabase.from("announcements").insert(payload));
    }
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(editId ? "Announcement updated" : "Announcement created");
    setShowEditor(false);
    loadAnnouncements();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("announcements").delete().eq("id", id);
    toast.success("Announcement deleted");
    loadAnnouncements();
  };

  const STATUS_COLORS: Record<string, string> = {
    active: "bg-accent/10 text-accent",
    scheduled: "bg-primary/10 text-primary",
    expired: "bg-muted text-muted-foreground",
    inactive: "bg-warning/10 text-warning",
  };

  const AIcon = TYPE_ICONS[type] ?? Info;
  const aStyle = TYPE_STYLES[type] ?? TYPE_STYLES.info;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">
          <Megaphone className="h-5 w-5 inline mr-2" />
          {isSuperAdmin ? "Platform" : currentWorkspaceShortName} Announcements
        </h1>
        <Button size="sm" onClick={() => openEditor()}><Plus className="h-4 w-4 mr-1" /> New Announcement</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-2xs">Title</TableHead>
                <TableHead className="text-2xs w-[80px]">Type</TableHead>
                <TableHead className="text-2xs w-[80px]">Status</TableHead>
                <TableHead className="text-2xs w-[130px]">Show From</TableHead>
                <TableHead className="text-2xs w-[130px]">Show Until</TableHead>
                <TableHead className="text-2xs w-[90px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {announcements.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-sm text-muted-foreground">No announcements</TableCell></TableRow>
              ) : announcements.map(a => {
                const status = getStatus(a);
                return (
                  <TableRow key={a.id}>
                    <TableCell className="text-sm font-medium">{a.title}</TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px] capitalize">{a.type}</Badge></TableCell>
                    <TableCell><Badge variant="secondary" className={`text-[10px] ${STATUS_COLORS[status]}`}>{status}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{a.show_from ? new Date(a.show_from).toLocaleDateString("en-AU") : "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{a.show_until ? new Date(a.show_until).toLocaleDateString("en-AU") : "—"}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditor(a)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(a.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={showEditor} onOpenChange={setShowEditor}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editId ? "Edit" : "Create"} Announcement</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label className="text-xs">Title</Label><Input value={title} onChange={e => setTitle(e.target.value)} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Body</Label><Textarea value={body} onChange={e => setBody(e.target.value)} rows={3} /></div>
            <div className="space-y-1.5">
              <Label className="text-xs">Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label className="text-xs">Show From</Label><Input type="datetime-local" value={showFrom} onChange={e => setShowFrom(e.target.value)} className="text-xs" /></div>
              <div className="space-y-1.5"><Label className="text-xs">Show Until (optional)</Label><Input type="datetime-local" value={showUntil} onChange={e => setShowUntil(e.target.value)} className="text-xs" /></div>
            </div>

            {/* Preview */}
            <div>
              <Label className="text-xs mb-1.5 block">Preview</Label>
              <div className={`rounded-lg border p-3 flex items-start gap-3 ${aStyle.bg} ${aStyle.border}`}>
                <AIcon className="h-4 w-4 mt-0.5 shrink-0 text-foreground/70" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{title || "Announcement title"}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{body || "Announcement body text"}</p>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditor(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !title.trim() || !body.trim()}>{saving ? "Saving..." : editId ? "Update" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
