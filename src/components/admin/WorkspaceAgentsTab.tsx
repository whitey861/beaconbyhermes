import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Props { workspaceId: string; }

export default function WorkspaceAgentsTab({ workspaceId }: Props) {
  const [agents, setAgents] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [showAddAgent, setShowAddAgent] = useState(false);
  const [showAddTeam, setShowAddTeam] = useState(false);
  const [agentSearch, setAgentSearch] = useState("");
  const [newRole, setNewRole] = useState("agent");
  const [selectedProfile, setSelectedProfile] = useState("");
  const [newTeam, setNewTeam] = useState({ name: "", lead_id: "" });
  const { toast } = useToast();

  const fetchAgents = () => {
    supabase.from("workspace_agents")
      .select("id, workspace_role, is_active, profile:profiles!workspace_agents_profile_id_fkey(id, full_name, email)")
      .eq("workspace_id", workspaceId).eq("is_active", true)
      .then(r => setAgents(r.data ?? []));
  };
  const fetchTeams = () => {
    supabase.from("workspace_teams").select("id, name, lead_id, lead:profiles!workspace_teams_lead_id_fkey(full_name)")
      .eq("workspace_id", workspaceId)
      .then(r => setTeams(r.data ?? []));
  };
  useEffect(() => {
    fetchAgents(); fetchTeams();
    supabase.from("profiles").select("id, full_name, email").eq("is_active", true).order("full_name").then(r => setProfiles(r.data ?? []));
  }, [workspaceId]);

  const addAgent = async () => {
    if (!selectedProfile) return;
    await supabase.from("workspace_agents").insert({ workspace_id: workspaceId, profile_id: selectedProfile, workspace_role: newRole, is_active: true });
    toast({ title: "Agent added" }); setShowAddAgent(false); setSelectedProfile(""); fetchAgents();
  };

  const removeAgent = async (id: string) => {
    await supabase.from("workspace_agents").update({ is_active: false }).eq("id", id);
    fetchAgents();
  };

  const changeRole = async (id: string, role: string) => {
    await supabase.from("workspace_agents").update({ workspace_role: role }).eq("id", id);
    fetchAgents();
  };

  const createTeam = async () => {
    await supabase.from("workspace_teams").insert({ workspace_id: workspaceId, name: newTeam.name, lead_id: newTeam.lead_id || null });
    toast({ title: "Team created" }); setShowAddTeam(false); setNewTeam({ name: "", lead_id: "" }); fetchTeams();
  };

  const deleteTeam = async (id: string) => {
    await supabase.from("workspace_teams").delete().eq("id", id);
    fetchTeams();
  };

  const filteredProfiles = profiles.filter(p =>
    !agentSearch || p.full_name.toLowerCase().includes(agentSearch.toLowerCase()) || p.email.toLowerCase().includes(agentSearch.toLowerCase())
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Agents ({agents.length})</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowAddAgent(true)}><Plus className="h-3 w-3 mr-1" /> Add</Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {agents.map(a => (
              <div key={a.id} className="flex items-center justify-between text-xs border-b pb-1">
                <div>
                  <span className="font-medium">{(a.profile as any)?.full_name}</span>
                  <span className="text-muted-foreground ml-1">{(a.profile as any)?.email}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Select value={a.workspace_role} onValueChange={v => changeRole(a.id, v)}>
                    <SelectTrigger className="h-6 text-[10px] w-24"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="agent">Agent</SelectItem>
                      <SelectItem value="workspace_admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button size="sm" variant="ghost" className="h-5 w-5 p-0 text-destructive" onClick={() => removeAgent(a.id)}><Trash2 className="h-3 w-3" /></Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Teams ({teams.length})</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowAddTeam(true)}><Plus className="h-3 w-3 mr-1" /> Add</Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {teams.map(t => (
              <div key={t.id} className="flex items-center justify-between text-xs border-b pb-1">
                <div>
                  <span className="font-medium">{t.name}</span>
                  {t.lead && <span className="text-muted-foreground ml-1">Lead: {(t.lead as any)?.full_name}</span>}
                </div>
                <Button size="sm" variant="ghost" className="h-5 w-5 p-0 text-destructive" onClick={() => deleteTeam(t.id)}><Trash2 className="h-3 w-3" /></Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={showAddAgent} onOpenChange={setShowAddAgent}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Add Agent</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="relative"><Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input placeholder="Search profiles..." value={agentSearch} onChange={e => setAgentSearch(e.target.value)} className="pl-8 h-8 text-xs" /></div>
            <Select value={selectedProfile} onValueChange={setSelectedProfile}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select profile" /></SelectTrigger>
              <SelectContent>{filteredProfiles.slice(0, 20).map(p => <SelectItem key={p.id} value={p.id}>{p.full_name} ({p.email})</SelectItem>)}</SelectContent>
            </Select>
            <Select value={newRole} onValueChange={setNewRole}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="agent">Agent</SelectItem><SelectItem value="workspace_admin">Admin</SelectItem></SelectContent>
            </Select>
            <Button size="sm" className="w-full" onClick={addAgent}>Add Agent</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddTeam} onOpenChange={setShowAddTeam}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Create Team</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Team Name</Label><Input value={newTeam.name} onChange={e => setNewTeam({ ...newTeam, name: e.target.value })} className="h-8 text-xs" /></div>
            <div><Label className="text-xs">Team Lead</Label>
              <Select value={newTeam.lead_id || "none"} onValueChange={v => setNewTeam({ ...newTeam, lead_id: v === "none" ? "" : v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="none">None</SelectItem>
                  {agents.filter(a => (a.profile as any)?.id).map(a => <SelectItem key={a.id} value={(a.profile as any)?.id}>{(a.profile as any)?.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" className="w-full" onClick={createTeam}>Create</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
