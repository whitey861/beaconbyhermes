import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Copy, Mail, ShieldX, ExternalLink, Clock } from "lucide-react";

const ACCESS_TYPE_LABELS: Record<string, string> = {
  legal_officer: "Legal Officer",
  department: "Requesting Department",
  executive: "Senior Management",
  external: "External",
};

interface AccessEntry {
  id: string;
  matter_id: string;
  profile_id: string | null;
  access_type: string;
  can_view_documents: boolean | null;
  can_add_notes: boolean | null;
  can_view_privileged: boolean | null;
  external_name: string | null;
  external_email: string | null;
  external_token: string | null;
  external_token_expires_at: string | null;
  granted_by: string | null;
  profile?: { full_name: string; email: string; avatar_url: string | null } | null;
}

interface Props {
  matterId: string;
  matterNumber: string;
  accessList: AccessEntry[];
  onRefresh: () => void;
}

export function AccessManagementPanel({ matterId, matterNumber, accessList, onRefresh }: Props) {
  const { user } = useAuth();
  const [showAdd, setShowAdd] = useState(false);
  const [editEntry, setEditEntry] = useState<AccessEntry | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  // Form state
  const [isExternal, setIsExternal] = useState(false);
  const [accessType, setAccessType] = useState("department");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<any>(null);
  const [extName, setExtName] = useState("");
  const [extEmail, setExtEmail] = useState("");
  const [canViewDocs, setCanViewDocs] = useState(true);
  const [canAddNotes, setCanAddNotes] = useState(true);
  const [canViewPrivileged, setCanViewPrivileged] = useState(false);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setIsExternal(false);
    setAccessType("department");
    setSearchQuery("");
    setSearchResults([]);
    setSelectedProfile(null);
    setExtName("");
    setExtEmail("");
    setCanViewDocs(true);
    setCanAddNotes(true);
    setCanViewPrivileged(false);
    setGeneratedLink(null);
    setEditEntry(null);
  };

  const openAdd = () => {
    resetForm();
    setShowAdd(true);
  };

  const openEdit = (entry: AccessEntry) => {
    setEditEntry(entry);
    setIsExternal(entry.access_type === "external");
    setAccessType(entry.access_type);
    setCanViewDocs(entry.can_view_documents ?? true);
    setCanAddNotes(entry.can_add_notes ?? true);
    setCanViewPrivileged(entry.can_view_privileged ?? false);
    setExtName(entry.external_name || "");
    setExtEmail(entry.external_email || "");
    setSelectedProfile(entry.profile ? { id: entry.profile_id, full_name: entry.profile.full_name, email: entry.profile.email } : null);
    setGeneratedLink(null);
    setShowAdd(true);
  };

  const handleSearch = async (q: string) => {
    setSearchQuery(q);
    if (q.length < 2) { setSearchResults([]); return; }
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url")
      .or(`full_name.ilike.%${q}%,email.ilike.%${q}%`)
      .limit(8);
    setSearchResults(data || []);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    try {
      if (isExternal && (!extName.trim() || !extEmail.trim())) {
        toast.error("External name and email are required");
        setSaving(false);
        return;
      }
      if (!isExternal && !selectedProfile && !editEntry) {
        toast.error("Please select a user");
        setSaving(false);
        return;
      }

      const token = isExternal ? crypto.randomUUID() : null;
      const expiresAt = isExternal
        ? new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const payload: any = {
        matter_id: matterId,
        access_type: isExternal ? "external" : accessType,
        can_view_documents: canViewDocs,
        can_add_notes: canAddNotes,
        can_view_privileged: canViewPrivileged,
        granted_by: user.id,
      };

      if (isExternal) {
        payload.external_name = extName.trim();
        payload.external_email = extEmail.trim();
        if (!editEntry || !editEntry.external_token) {
          payload.external_token = token;
          payload.external_token_expires_at = expiresAt;
        }
        payload.profile_id = null;
      } else {
        payload.profile_id = selectedProfile?.id || editEntry?.profile_id;
        payload.external_name = null;
        payload.external_email = null;
        payload.external_token = null;
        payload.external_token_expires_at = null;
      }

      if (editEntry) {
        await supabase.from("legal_matter_access").update(payload as any).eq("id", editEntry.id);
        await logSystemNote(`Access updated for ${isExternal ? extName.trim() : selectedProfile?.full_name || editEntry.profile?.full_name}`);
        toast.success("Access updated");
      } else {
        const { data: inserted } = await supabase.from("legal_matter_access").insert(payload as any).select("id, external_token").single();
        await logSystemNote(`Access granted to ${isExternal ? extName.trim() : selectedProfile?.full_name} (${ACCESS_TYPE_LABELS[payload.access_type]})`);
        toast.success("Access granted");

        if (isExternal && inserted?.external_token) {
          const link = `${window.location.origin}/external/matter/${inserted.external_token}`;
          setGeneratedLink(link);
          setSaving(false);
          onRefresh();
          return; // Don't close dialog — show link
        }
      }

      setShowAdd(false);
      resetForm();
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to save access");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (entry: AccessEntry) => {
    if (!user) return;
    const name = entry.profile?.full_name || entry.external_name || "Unknown";
    await supabase.from("legal_matter_access").delete().eq("id", entry.id);
    await logSystemNote(`Access revoked for ${name}`);
    toast.success(`Access removed for ${name}`);
    onRefresh();
  };

  const handleRevoke = async (entry: AccessEntry) => {
    if (!user) return;
    await supabase.from("legal_matter_access").update({
      external_token: null,
      external_token_expires_at: null,
    } as any).eq("id", entry.id);
    await logSystemNote(`External access link revoked for ${entry.external_name}`);
    toast.success("External link revoked");
    onRefresh();
  };

  const logSystemNote = async (body: string) => {
    if (!user) return;
    await supabase.from("legal_matter_notes").insert({
      matter_id: matterId,
      author_id: user.id,
      body,
      note_type: "system",
      is_internal: true,
    } as any);
  };

  const getTokenStatus = (entry: AccessEntry) => {
    if (!entry.external_token) return null;
    if (!entry.external_token_expires_at) return null;
    const expires = new Date(entry.external_token_expires_at);
    const now = new Date();
    const daysLeft = Math.ceil((expires.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 0) return { label: "Expired", color: "text-destructive" };
    if (daysLeft <= 7) return { label: `Expires ${expires.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}`, color: "text-amber-600" };
    return { label: `Expires ${expires.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}`, color: "text-muted-foreground" };
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Access</CardTitle>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={openAdd}>
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {accessList.map(a => {
            const tokenStatus = getTokenStatus(a);
            return (
              <div key={a.id} className="group flex items-center gap-2">
                <Avatar className="h-6 w-6">
                  <AvatarFallback className="text-2xs">
                    {(a.profile?.full_name || a.external_name || "?").charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <span className="text-xs truncate block">{a.profile?.full_name || a.external_name || a.external_email}</span>
                  {tokenStatus && (
                    <span className={`text-[10px] flex items-center gap-1 ${tokenStatus.color}`}>
                      <Clock className="h-2.5 w-2.5" />{tokenStatus.label}
                    </span>
                  )}
                </div>
                <Badge variant="outline" className="text-2xs capitalize flex-shrink-0">
                  {a.access_type.replace("_", " ")}
                </Badge>
                <div className="hidden group-hover:flex gap-0.5 flex-shrink-0">
                  {a.access_type === "external" && a.external_token && (
                    <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => handleRevoke(a)} title="Revoke link">
                      <ShieldX className="h-3 w-3 text-destructive" />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => openEdit(a)}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => handleRemove(a)}>
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              </div>
            );
          })}
          {accessList.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-2">No access entries.</p>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={showAdd} onOpenChange={(open) => { if (!open) { setShowAdd(false); resetForm(); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editEntry ? "Edit Access" : "Add Access"}</DialogTitle>
          </DialogHeader>

          {generatedLink ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                External access link generated. Send this to <strong>{extName}</strong>:
              </p>
              <div className="flex gap-2">
                <Input value={generatedLink} readOnly className="text-xs" />
                <Button variant="outline" size="icon" onClick={() => { navigator.clipboard.writeText(generatedLink); toast.success("Link copied"); }}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => {
                  window.open(`mailto:${extEmail}?subject=${encodeURIComponent(`Access to Legal Matter ${matterNumber}`)}&body=${encodeURIComponent(`You have been granted access to view a legal matter.\n\nClick the link below to access:\n${generatedLink}\n\nThis link expires in 90 days.\n\nBeacon Legal Services — Port Macquarie-Hastings Council`)}`);
                }}>
                  <Mail className="h-4 w-4 mr-1.5" /> Send by Email
                </Button>
              </div>
              <DialogFooter>
                <Button onClick={() => { setShowAdd(false); resetForm(); }}>Done</Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              {!editEntry && (
                <div className="flex items-center gap-2 pb-2 border-b">
                  <Switch checked={isExternal} onCheckedChange={(v) => { setIsExternal(v); if (v) setAccessType("external"); else setAccessType("department"); }} id="ext-toggle" />
                  <Label htmlFor="ext-toggle" className="text-sm">External access (non-Beacon user)</Label>
                </div>
              )}

              {isExternal ? (
                <>
                  <div>
                    <Label>External Name <span className="text-destructive">*</span></Label>
                    <Input value={extName} onChange={e => setExtName(e.target.value)} placeholder="e.g. Margaret Chen" />
                  </div>
                  <div>
                    <Label>External Email <span className="text-destructive">*</span></Label>
                    <Input value={extEmail} onChange={e => setExtEmail(e.target.value)} placeholder="e.g. m.chen@firm.com.au" type="email" />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    A secure access link will be generated when you save. Send this link to the external party.
                  </p>
                </>
              ) : (
                <>
                  {!editEntry && (
                    <div>
                      <Label>Search User</Label>
                      <Input value={searchQuery} onChange={e => handleSearch(e.target.value)} placeholder="Search by name or email..." />
                      {searchResults.length > 0 && (
                        <div className="border rounded-md mt-1 max-h-40 overflow-auto">
                          {searchResults.map(p => (
                            <button
                              key={p.id}
                              className={`w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center gap-2 ${selectedProfile?.id === p.id ? "bg-muted" : ""}`}
                              onClick={() => { setSelectedProfile(p); setSearchResults([]); setSearchQuery(p.full_name); }}
                            >
                              <Avatar className="h-5 w-5"><AvatarFallback className="text-2xs">{p.full_name.charAt(0)}</AvatarFallback></Avatar>
                              <div>
                                <p className="text-sm font-medium">{p.full_name}</p>
                                <p className="text-xs text-muted-foreground">{p.email}</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                      {selectedProfile && (
                        <div className="flex items-center gap-2 mt-2 p-2 bg-muted rounded">
                          <Avatar className="h-6 w-6"><AvatarFallback className="text-2xs">{selectedProfile.full_name.charAt(0)}</AvatarFallback></Avatar>
                          <span className="text-sm">{selectedProfile.full_name}</span>
                          <Button variant="ghost" size="icon" className="h-5 w-5 ml-auto" onClick={() => { setSelectedProfile(null); setSearchQuery(""); }}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                  <div>
                    <Label>Access Type</Label>
                    <Select value={accessType} onValueChange={setAccessType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="legal_officer">Legal Officer</SelectItem>
                        <SelectItem value="department">Requesting Department</SelectItem>
                        <SelectItem value="executive">Senior Management</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              <div className="space-y-3 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Can view documents</Label>
                  <Switch checked={canViewDocs} onCheckedChange={setCanViewDocs} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Can add notes</Label>
                  <Switch checked={canAddNotes} onCheckedChange={setCanAddNotes} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Can view privileged</Label>
                  <Switch checked={canViewPrivileged} onCheckedChange={setCanViewPrivileged} />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => { setShowAdd(false); resetForm(); }}>Cancel</Button>
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? "Saving..." : editEntry ? "Update" : "Grant Access"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
