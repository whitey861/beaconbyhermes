import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Search, Upload, Download, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Profile {
  id: string; email: string; full_name: string; platform_role: string | null;
  is_active: boolean | null; job_title: string | null; department_id: string | null;
  location_id: string | null; display_name: string | null; phone: string | null;
  mobile: string | null; employee_id: string | null; reporting_access: boolean | null;
  manager_id: string | null; ad_object_id: string | null; ad_upn: string | null;
  ad_synced_at: string | null;
}

const ROLES = ["staff", "workspace_admin", "super_admin"];

export default function UserManagementTab() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [departments, setDepartments] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [allWorkspaces, setAllWorkspaces] = useState<{ id: string; name: string; short_name: string }[]>([]);
  const [agentWorkspaces, setAgentWorkspaces] = useState<Record<string, any[]>>({});
  const [staffWsAccess, setStaffWsAccess] = useState<Record<string, string[]>>({});
  const [editWsAccess, setEditWsAccess] = useState<string[]>([]);
  const { toast } = useToast();

  const fetchUsers = async () => {
    const { data } = await supabase.from("profiles")
      .select("id, email, full_name, platform_role, is_active, job_title, department_id, location_id, display_name, phone, mobile, employee_id, reporting_access, manager_id, ad_object_id, ad_upn, ad_synced_at")
      .order("full_name");
    setUsers(data ?? []);
  };

  const fetchStaffAccess = async () => {
    const { data } = await supabase.from("staff_workspace_access").select("profile_id, workspace_id");
    const map: Record<string, string[]> = {};
    (data ?? []).forEach(r => {
      if (!map[r.profile_id]) map[r.profile_id] = [];
      map[r.profile_id].push(r.workspace_id);
    });
    setStaffWsAccess(map);
  };

  useEffect(() => {
    fetchUsers();
    fetchStaffAccess();
    supabase.from("org_departments").select("id, name").eq("is_active", true).then(r => setDepartments(r.data ?? []));
    supabase.from("locations").select("id, name").eq("is_active", true).then(r => setLocations(r.data ?? []));
    supabase.from("workspaces").select("id, name, short_name").eq("is_active", true).order("sort_order").then(r => setAllWorkspaces(r.data ?? []));
    supabase.from("workspace_agents").select("profile_id, workspace_role, workspaces!inner(name)").eq("is_active", true)
      .then(r => {
        const map: Record<string, any[]> = {};
        (r.data ?? []).forEach((a: any) => {
          if (!map[a.profile_id]) map[a.profile_id] = [];
          map[a.profile_id].push({ role: a.workspace_role, name: (a.workspaces as any)?.name });
        });
        setAgentWorkspaces(map);
      });
  }, []);

  const filtered = users.filter(u => {
    if (search && !u.full_name.toLowerCase().includes(search.toLowerCase()) && !u.email.toLowerCase().includes(search.toLowerCase())) return false;
    if (roleFilter !== "all" && u.platform_role !== roleFilter) return false;
    if (activeFilter === "active" && !u.is_active) return false;
    if (activeFilter === "inactive" && u.is_active) return false;
    return true;
  });

  const toggleActive = async (user: Profile) => {
    await supabase.from("profiles").update({ is_active: !user.is_active }).eq("id", user.id);
    fetchUsers();
  };

  const updateUser = async (user: Profile) => {
    await supabase.from("profiles").update({
      full_name: user.full_name, display_name: user.display_name, platform_role: user.platform_role,
      job_title: user.job_title, department_id: user.department_id, location_id: user.location_id,
      phone: user.phone, mobile: user.mobile, employee_id: user.employee_id,
      reporting_access: user.reporting_access ?? false,
    }).eq("id", user.id);

    // Update workspace access
    const currentAccess = staffWsAccess[user.id] ?? [];
    const toAdd = editWsAccess.filter(id => !currentAccess.includes(id));
    const toRemove = currentAccess.filter(id => !editWsAccess.includes(id));
    if (toRemove.length > 0) {
      await supabase.from("staff_workspace_access").delete().eq("profile_id", user.id).in("workspace_id", toRemove);
    }
    if (toAdd.length > 0) {
      await supabase.from("staff_workspace_access").insert(
        toAdd.map(wsId => ({ profile_id: user.id, workspace_id: wsId }))
      );
    }

    toast({ title: "User updated" });
    setEditUser(null);
    fetchUsers();
    fetchStaffAccess();
  };

  const toggleReportingAccess = async (user: Profile) => {
    await supabase.from("profiles").update({ reporting_access: !(user.reporting_access ?? false) }).eq("id", user.id);
    fetchUsers();
  };

  const sendMagicLink = async (email: string) => {
    await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    toast({ title: "Magic link sent", description: `Sent to ${email}` });
  };

  const downloadTemplate = () => {
    const csv = "full_name,email,platform_role,job_title,department,location\nJohn Smith,john@example.com,staff,Developer,IT,Head Office";
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "user_import_template.csv";
    a.click();
  };

  const rolePermissions = [
    { role: "Staff", portal: "✓", myRequests: "✓", kb: "✓", agentQueue: "—", admin: "—", platformAdmin: "—" },
    { role: "Workspace Admin", portal: "✓", myRequests: "✓", kb: "✓", agentQueue: "✓", admin: "✓", platformAdmin: "—" },
    { role: "Super Admin", portal: "✓", myRequests: "✓", kb: "✓", agentQueue: "✓", admin: "✓", platformAdmin: "✓" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-xs" />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {ROLES.map(r => <SelectItem key={r} value={r} className="capitalize">{r.replace("_", " ")}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={activeFilter} onValueChange={setActiveFilter}>
          <SelectTrigger className="w-28 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={downloadTemplate}>
          <Download className="h-3 w-3 mr-1" /> CSV Template
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full table-dense">
              <thead><tr className="border-b">
                <th className="text-left text-xs font-medium text-muted-foreground">Name</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Email</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Role</th>
                <th className="text-left text-xs font-medium text-muted-foreground">Workspaces</th>
                <th className="text-center text-xs font-medium text-muted-foreground">Reporting</th>
                <th className="text-center text-xs font-medium text-muted-foreground">Active</th>
                <th className="text-right text-xs font-medium text-muted-foreground">Actions</th>
              </tr></thead>
              <tbody>
                {filtered.slice(0, 50).map(u => (
                  <tr key={u.id} className="border-b hover:bg-muted/30">
                    <td className="text-xs font-medium">{u.full_name}</td>
                    <td className="text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <span>{u.email}</span>
                        {u.ad_object_id && (
                          <Badge variant="outline" className="text-[8px] px-1 py-0 h-4" title={u.ad_synced_at ? `AD synced ${new Date(u.ad_synced_at).toLocaleString()}` : "AD provisioned"}>AD</Badge>
                        )}
                      </div>
                    </td>
                    <td><Badge variant="outline" className="text-[10px] capitalize">{(u.platform_role ?? "staff").replace("_", " ")}</Badge></td>
                    <td className="text-xs">
                      {(agentWorkspaces[u.id] ?? []).map((w, i) => (
                        <Badge key={i} variant="secondary" className="text-[9px] mr-0.5">{w.name}</Badge>
                      ))}
                    </td>
                    <td className="text-center">
                      <Switch checked={u.reporting_access ?? false} onCheckedChange={() => toggleReportingAccess(u)} className="scale-75" />
                      {u.reporting_access && <Badge variant="outline" className="text-[8px] ml-0.5" style={{ color: "#D97706", borderColor: "#D97706" }}>Reporting</Badge>}
                    </td>
                    <td className="text-center">
                      <Switch checked={u.is_active ?? true} onCheckedChange={() => toggleActive(u)} className="scale-75" />
                    </td>
                    <td className="text-right">
                      <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2" onClick={() => { setEditUser(u); setEditWsAccess(staffWsAccess[u.id] ?? []); }}>Edit</Button>
                      <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2" onClick={() => sendMagicLink(u.email)}><Send className="h-3 w-3" /></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Role permissions reference */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Role Permissions Matrix</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full table-dense">
            <thead><tr className="border-b">
              <th className="text-left text-xs font-medium text-muted-foreground">Role</th>
              <th className="text-center text-xs font-medium text-muted-foreground">Portal</th>
              <th className="text-center text-xs font-medium text-muted-foreground">My Requests</th>
              <th className="text-center text-xs font-medium text-muted-foreground">KB</th>
              <th className="text-center text-xs font-medium text-muted-foreground">Agent Queue</th>
              <th className="text-center text-xs font-medium text-muted-foreground">WS Admin</th>
              <th className="text-center text-xs font-medium text-muted-foreground">Platform Admin</th>
            </tr></thead>
            <tbody>
              {rolePermissions.map(rp => (
                <tr key={rp.role} className="border-b">
                  <td className="text-xs font-medium">{rp.role}</td>
                  <td className="text-xs text-center">{rp.portal}</td>
                  <td className="text-xs text-center">{rp.myRequests}</td>
                  <td className="text-xs text-center">{rp.kb}</td>
                  <td className="text-xs text-center">{rp.agentQueue}</td>
                  <td className="text-xs text-center">{rp.admin}</td>
                  <td className="text-xs text-center">{rp.platformAdmin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Edit user dialog */}
      <Dialog open={!!editUser} onOpenChange={() => setEditUser(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-sm">Edit User</DialogTitle></DialogHeader>
          {editUser && (
            <div className="space-y-3">
              <div><Label className="text-xs">Full Name</Label>
                <Input value={editUser.full_name} onChange={e => setEditUser({ ...editUser, full_name: e.target.value })} className="h-8 text-xs" /></div>
              <div><Label className="text-xs">Display Name</Label>
                <Input value={editUser.display_name ?? ""} onChange={e => setEditUser({ ...editUser, display_name: e.target.value })} className="h-8 text-xs" /></div>
              <div><Label className="text-xs">Platform Role</Label>
                <Select value={editUser.platform_role ?? "staff"} onValueChange={v => setEditUser({ ...editUser, platform_role: v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r} className="capitalize">{r.replace("_", " ")}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Job Title</Label>
                <Input value={editUser.job_title ?? ""} onChange={e => setEditUser({ ...editUser, job_title: e.target.value })} className="h-8 text-xs" /></div>
              <div><Label className="text-xs">Department</Label>
                <Select value={editUser.department_id ?? "none"} onValueChange={v => setEditUser({ ...editUser, department_id: v === "none" ? null : v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="none">None</SelectItem>{departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Location</Label>
                <Select value={editUser.location_id ?? "none"} onValueChange={v => setEditUser({ ...editUser, location_id: v === "none" ? null : v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="none">None</SelectItem>{locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
                </Select></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label className="text-xs">Phone</Label><Input value={editUser.phone ?? ""} onChange={e => setEditUser({ ...editUser, phone: e.target.value })} className="h-8 text-xs" /></div>
                <div><Label className="text-xs">Mobile</Label><Input value={editUser.mobile ?? ""} onChange={e => setEditUser({ ...editUser, mobile: e.target.value })} className="h-8 text-xs" /></div>
              </div>
              <Button size="sm" className="w-full" onClick={() => updateUser(editUser)}>Save Changes</Button>
              {/* Workspace Access */}
              <div className="border-t pt-3 mt-1">
                <Label className="text-xs font-medium">Portal Workspace Access</Label>
                <p className="text-[10px] text-muted-foreground mb-2">Select which workspaces this user can see on the portal. Leave all unchecked for unrestricted access.</p>
                <div className="space-y-1.5">
                  {allWorkspaces.map(ws => (
                    <label key={ws.id} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={editWsAccess.includes(ws.id)}
                        onCheckedChange={(checked) => {
                          setEditWsAccess(prev =>
                            checked ? [...prev, ws.id] : prev.filter(id => id !== ws.id)
                          );
                        }}
                        className="scale-90"
                      />
                      <span className="text-xs">{ws.name}</span>
                    </label>
                  ))}
                </div>
                {editWsAccess.length === 0 && (
                  <p className="text-[10px] text-muted-foreground mt-1 italic">All workspaces visible (no restriction)</p>
                )}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Switch checked={editUser.reporting_access ?? false} onCheckedChange={v => setEditUser({ ...editUser, reporting_access: v })} className="scale-75" />
                <div>
                  <Label className="text-xs">Reporting Access</Label>
                  <p className="text-[10px] text-muted-foreground">Grants access to the Director Reporting area across all workspaces. Does not grant agent access.</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
