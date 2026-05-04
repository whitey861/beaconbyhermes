import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ArrowLeft, Plus, X, Search } from "lucide-react";
import { AgentNotesSection } from "@/components/AgentNotesSection";
import { StatusPill, toneFromStatusName } from "@/components/atoms/StatusPill";

const STATUS_FLOW: Record<string, string[]> = {
  open: ["investigating"],
  investigating: ["root_cause_identified", "resolved"],
  root_cause_identified: ["resolved"],
  resolved: ["closed"],
  closed: [],
};

const SECTIONS = [
  { key: "description", label: "Description" },
  { key: "root_cause", label: "Root Cause Analysis" },
  { key: "workaround", label: "Workaround" },
  { key: "permanent_fix", label: "Permanent Fix" },
];

export default function ProblemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentWorkspaceId } = useWorkspace();

  const [problem, setProblem] = useState<any>(null);
  const [linkedRequests, setLinkedRequests] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [searchReq, setSearchReq] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [problemNotes, setProblemNotes] = useState<any[]>([]);

  useEffect(() => { if (id) loadData(); }, [id]);

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    const { data: prob } = await supabase.from("itil_problems").select("*, assigned_to:assigned_to_id(id, full_name)").eq("id", id).single();
    if (prob) setProblem(prob);

    // Linked requests
    const { data: links } = await supabase.from("itil_problem_requests").select("request_id, requests:request_id(id, request_number, title, priority)").eq("problem_id", id);
    setLinkedRequests(links?.map((l: any) => l.requests) ?? []);

    // Internal notes
    const { data: notesData } = await supabase
      .from("itil_problem_notes" as any)
      .select("id, body, created_at, author:author_id(full_name, avatar_url)")
      .eq("problem_id", id)
      .order("created_at", { ascending: true });
    setProblemNotes((notesData as any[]) ?? []);

    if (currentWorkspaceId) {
      const { data: agentData } = await supabase.from("workspace_agents").select("profiles:profile_id(id, full_name)").eq("workspace_id", currentWorkspaceId).eq("is_active", true);
      if (agentData) setAgents(agentData.map((a: any) => a.profiles));
    }
    setLoading(false);
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!problem) return;
    const updates: any = { status: newStatus };
    if (newStatus === "resolved") updates.resolved_at = new Date().toISOString();
    await supabase.from("itil_problems").update(updates).eq("id", problem.id);
    toast.success(`Status → ${newStatus.replace(/_/g, " ")}`);
    loadData();
  };

  const handleFieldSave = async (field: string) => {
    if (!problem) return;
    await supabase.from("itil_problems").update({ [field]: editValue }).eq("id", problem.id);
    setEditing(null);
    loadData();
  };

  const handleAssign = async (agentId: string) => {
    if (!problem) return;
    await supabase.from("itil_problems").update({ assigned_to_id: agentId || null }).eq("id", problem.id);
    loadData();
  };

  const handleKnownError = async (val: boolean) => {
    if (!problem) return;
    await supabase.from("itil_problems").update({ is_known_error: val }).eq("id", problem.id);
    loadData();
  };

  const handleSearchRequests = async (q: string) => {
    setSearchReq(q);
    if (q.length < 2) { setSearchResults([]); return; }
    const { data } = await supabase.from("requests").select("id, request_number, title").eq("workspace_id", currentWorkspaceId!).or(`title.ilike.%${q}%,request_number.ilike.%${q}%`).limit(10);
    setSearchResults(data ?? []);
  };

  const handleLinkRequest = async (requestId: string) => {
    if (!problem) return;
    const { error } = await supabase.from("itil_problem_requests").insert({ problem_id: problem.id, request_id: requestId });
    if (error) { toast.error(error.message); return; }
    setSearchReq("");
    setSearchResults([]);
    loadData();
  };

  const handleUnlinkRequest = async (requestId: string) => {
    if (!problem) return;
    await supabase.from("itil_problem_requests").delete().eq("problem_id", problem.id).eq("request_id", requestId);
    loadData();
  };

  if (loading || !problem) return <div className="flex items-center justify-center py-20"><p className="text-sm text-muted-foreground">Loading...</p></div>;

  const nextStatuses = STATUS_FLOW[problem.status] ?? [];

  return (
    <div className="max-w-6xl mx-auto px-6 py-6 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="ghost" size="icon" onClick={() => navigate("/agent/problems")}><ArrowLeft className="h-4 w-4" /></Button>
        <span style={{
          fontFamily: "ui-monospace, SFMono-Regular, monospace",
          fontSize: 14, fontWeight: 600,
          color: "var(--ws)", background: "var(--ws-50)",
          padding: "4px 12px", borderRadius: 8,
        }}>{problem.problem_number}</span>
        <h1 className="font-display flex-1 min-w-0 truncate" style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text)" }}>
          {problem.title}
        </h1>
        <StatusPill label={(problem.status || "").replace(/_/g, " ")} tone={toneFromStatusName(problem.status)} />
        {problem.is_known_error && (
          <span style={{
            fontSize: 11, fontWeight: 600, color: "var(--warn)",
            background: "var(--warn-bg)", padding: "2px 10px", borderRadius: 999,
          }}>Known Error</span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
        {/* LEFT */}
        <div className="space-y-4">
          {SECTIONS.map(sec => (
            <Card key={sec.key}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  {sec.label}
                  {editing !== sec.key && <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => { setEditing(sec.key); setEditValue(problem[sec.key] ?? ""); }}>Edit</Button>}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {editing === sec.key ? (
                  <div className="space-y-2">
                    <Textarea value={editValue} onChange={e => setEditValue(e.target.value)} className="text-sm min-h-[100px]" />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleFieldSave(sec.key)}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm whitespace-pre-wrap">{problem[sec.key] || <span className="text-muted-foreground italic">Not provided</span>}</p>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Internal Notes */}
          <AgentNotesSection
            notes={problemNotes}
            entityType="problem"
            entityId={id!}
            onNoteAdded={loadData}
          />
        </div>

        {/* RIGHT */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Status</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Badge className="capitalize">{problem.status?.replace(/_/g, " ")}</Badge>
              {nextStatuses.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {nextStatuses.map(s => (
                    <Button key={s} size="sm" variant="outline" className="text-xs h-7 capitalize" onClick={() => handleStatusChange(s)}>{s.replace(/_/g, " ")}</Button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-2xs text-muted-foreground">Priority</span>
                <Select value={problem.priority} onValueChange={async v => { await supabase.from("itil_problems").update({ priority: v }).eq("id", problem.id); loadData(); }}>
                  <SelectTrigger className="h-6 w-24 text-[10px] border-0 p-0 justify-end"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="critical">Critical</SelectItem><SelectItem value="high">High</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="low">Low</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-2xs text-muted-foreground">Known Error</span>
                <Switch checked={problem.is_known_error} onCheckedChange={handleKnownError} />
              </div>
            </CardContent>
          </Card>

          {problem.is_known_error && (
            <div style={{
              background: "var(--warn-bg)",
              border: "1px solid var(--warn)",
              borderRadius: 12,
              padding: 14,
            }}>
              <div className="flex items-center gap-2" style={{ color: "var(--warn)", fontWeight: 700, fontSize: 13 }}>
                ⚠ Known Error — Workaround available
              </div>
              {problem.workaround && (
                <p style={{ fontSize: 12, color: "var(--text-2)", marginTop: 6, lineHeight: 1.5 }} className="line-clamp-3">
                  {problem.workaround}
                </p>
              )}
              {problem.kb_article_id && (
                <button
                  onClick={() => navigate(`/knowledge/article/${problem.kb_article_id}`)}
                  style={{ fontSize: 12, color: "var(--warn)", fontWeight: 600, marginTop: 8, textDecoration: "underline" }}
                >
                  View KB article →
                </button>
              )}
            </div>
          )}

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Assigned To</CardTitle></CardHeader>
            <CardContent>
              <Select value={problem.assigned_to_id ?? "__unassigned__"} onValueChange={v => handleAssign(v === "__unassigned__" ? "" : v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent><SelectItem value="__unassigned__">Unassigned</SelectItem>{agents.map(a => <SelectItem key={a.id} value={a.id}>{a.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Linked Incidents ({linkedRequests.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {linkedRequests.map(r => (
                <div key={r.id} className="flex items-center gap-2 p-2 rounded bg-muted/30">
                  <span className="text-xs font-mono text-muted-foreground cursor-pointer hover:underline" onClick={() => navigate(`/agent/requests/${r.id}`)}>{r.request_number}</span>
                  <span className="text-xs flex-1 truncate">{r.title}</span>
                  <Button size="sm" variant="ghost" className="h-5 w-5 p-0" onClick={() => handleUnlinkRequest(r.id)}><X className="h-3 w-3" /></Button>
                </div>
              ))}
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                <Input placeholder="Search requests to link..." value={searchReq} onChange={e => handleSearchRequests(e.target.value)} className="pl-7 h-7 text-xs" />
              </div>
              {searchResults.length > 0 && (
                <div className="border rounded max-h-[120px] overflow-auto">
                  {searchResults.map(r => (
                    <div key={r.id} className="flex items-center gap-2 p-2 hover:bg-muted/50 cursor-pointer text-xs" onClick={() => handleLinkRequest(r.id)}>
                      <Plus className="h-3 w-3 text-muted-foreground" />
                      <span className="font-mono text-muted-foreground">{r.request_number}</span>
                      <span className="truncate">{r.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
