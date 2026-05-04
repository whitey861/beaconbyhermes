import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, GripVertical } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Props { workspaceId: string; }

export default function WorkspaceWorkflowsTab({ workspaceId }: Props) {
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [statuses, setStatuses] = useState<any[]>([]);
  const [selectedWf, setSelectedWf] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<any | null>(null);
  const [showNewStatus, setShowNewStatus] = useState(false);
  const [newStatus, setNewStatus] = useState({ slug: "", label: "", colour: "#6B7280", is_initial: false, is_resolved: false, is_closed: false, is_cancelled: false, requires_note: false });
  const { toast } = useToast();

  const fetch = () => {
    supabase.from("request_workflows").select("*").eq("workspace_id", workspaceId).then(r => {
      setWorkflows(r.data ?? []);
      if (r.data?.length && !selectedWf) setSelectedWf(r.data[0].id);
    });
    supabase.from("workflow_statuses").select("*").order("sort_order").then(r => setStatuses(r.data ?? []));
  };
  useEffect(fetch, [workspaceId]);

  const wfStatuses = statuses.filter(s => s.workflow_id === selectedWf);

  const saveStatus = async (isNew: boolean) => {
    const data = isNew ? { ...newStatus, workflow_id: selectedWf } : editStatus;
    if (isNew) {
      await supabase.from("workflow_statuses").insert(data as any);
    } else {
      await supabase.from("workflow_statuses").update({
        label: data.label, slug: data.slug, colour: data.colour,
        is_initial: data.is_initial, is_resolved: data.is_resolved, is_closed: data.is_closed,
        is_cancelled: data.is_cancelled, requires_note: data.requires_note, sort_order: data.sort_order,
      }).eq("id", data.id);
    }
    toast({ title: isNew ? "Status created" : "Status updated" });
    setShowNewStatus(false); setEditStatus(null);
    setNewStatus({ slug: "", label: "", colour: "#6B7280", is_initial: false, is_resolved: false, is_closed: false, is_cancelled: false, requires_note: false });
    fetch();
  };

  const statusForm = (s: any, set: (v: any) => void, isNew: boolean) => (
    <div className="space-y-3">
      <div><Label className="text-xs">Label</Label><Input value={s.label ?? ""} onChange={e => set({ ...s, label: e.target.value, slug: isNew ? e.target.value.toLowerCase().replace(/\s+/g, "_") : s.slug })} className="h-8 text-xs" /></div>
      <div><Label className="text-xs">Slug</Label><Input value={s.slug} onChange={e => set({ ...s, slug: e.target.value })} className="h-8 text-xs font-mono" /></div>
      <div><Label className="text-xs">Colour</Label><Input type="color" value={s.colour} onChange={e => set({ ...s, colour: e.target.value })} className="h-8" /></div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-1"><Switch checked={s.is_initial} onCheckedChange={v => set({ ...s, is_initial: v })} className="scale-75" /><Label className="text-xs">Initial</Label></div>
        <div className="flex items-center gap-1"><Switch checked={s.is_resolved} onCheckedChange={v => set({ ...s, is_resolved: v })} className="scale-75" /><Label className="text-xs">Resolved</Label></div>
        <div className="flex items-center gap-1"><Switch checked={s.is_closed} onCheckedChange={v => set({ ...s, is_closed: v })} className="scale-75" /><Label className="text-xs">Closed</Label></div>
        <div className="flex items-center gap-1"><Switch checked={s.is_cancelled} onCheckedChange={v => set({ ...s, is_cancelled: v })} className="scale-75" /><Label className="text-xs">Cancelled</Label></div>
        <div className="flex items-center gap-1"><Switch checked={s.requires_note} onCheckedChange={v => set({ ...s, requires_note: v })} className="scale-75" /><Label className="text-xs">Requires Note</Label></div>
      </div>
      {!isNew && <div><Label className="text-xs">Sort Order</Label><Input type="number" value={s.sort_order ?? 0} onChange={e => set({ ...s, sort_order: parseInt(e.target.value) || 0 })} className="h-8 text-xs" /></div>}
      <Button size="sm" className="w-full" onClick={() => saveStatus(isNew)}>Save</Button>
    </div>
  );

  // SVG visual workflow diagram
  const BOX_W = 140;
  const BOX_H = 48;
  const GAP = 32;
  const PER_ROW = 4;
  const renderDiagram = () => {
    if (wfStatuses.length === 0) return null;
    const rows = Math.ceil(wfStatuses.length / PER_ROW);
    const width = PER_ROW * BOX_W + (PER_ROW - 1) * GAP + 8;
    const height = rows * BOX_H + (rows - 1) * GAP + 8;
    return (
      <div className="overflow-x-auto rounded-[12px] border bg-white p-4" style={{ borderColor: "var(--border)" }}>
        <svg width={width} height={height} className="block">
          <defs>
            <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="strokeWidth">
              <path d="M0,0 L8,4 L0,8" fill="none" stroke="var(--border)" strokeWidth="1.5" />
            </marker>
          </defs>
          {wfStatuses.map((s, i) => {
            const col = i % PER_ROW;
            const row = Math.floor(i / PER_ROW);
            const x = col * (BOX_W + GAP) + 4;
            const y = row * (BOX_H + GAP) + 4;
            const next = wfStatuses[i + 1];
            return (
              <g key={s.id}>
                <rect x={x} y={y} width={BOX_W} height={BOX_H} rx="12" fill="var(--ws-50)" stroke="var(--ws)" strokeWidth="1.5" />
                <text x={x + BOX_W / 2} y={y + BOX_H / 2 + 4} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ws)">
                  {s.label || s.slug}
                </text>
                {next && (col < PER_ROW - 1) && (
                  <line x1={x + BOX_W} y1={y + BOX_H / 2} x2={x + BOX_W + GAP - 2} y2={y + BOX_H / 2} stroke="var(--border)" strokeWidth="1.5" markerEnd="url(#arrow)" />
                )}
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  const FlagPill = ({ active, children }: { active: boolean; children: React.ReactNode }) => (
    <span
      className="inline-flex items-center px-2 h-[18px] text-[10px] font-medium rounded-full"
      style={{
        background: active ? "var(--ws-50)" : "var(--surface-3)",
        color: active ? "var(--ws)" : "var(--text-3)",
      }}
    >{children}</span>
  );

  return (
    <div className="space-y-4">
      {workflows.length > 1 && (
        <div className="flex gap-1 border-b" style={{ borderColor: "var(--border)" }}>
          {workflows.map(wf => (
            <button
              key={wf.id}
              onClick={() => setSelectedWf(wf.id)}
              className="relative px-3 py-2 text-[13px] font-medium"
              style={{ color: selectedWf === wf.id ? "var(--ws)" : "var(--text-3)" }}
            >
              {wf.name}
              {selectedWf === wf.id && <span className="absolute left-0 right-0 -bottom-px h-[2px]" style={{ background: "var(--ws)" }} />}
            </button>
          ))}
        </div>
      )}

      <div className="rounded-[12px] border bg-white" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--border)" }}>
          <h3 className="text-[13px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-3)" }}>Statuses</h3>
        </div>
        <div>
          {wfStatuses.map(s => (
            <div
              key={s.id}
              className="flex items-center gap-3 h-10 px-4 border-b last:border-b-0 hover:bg-[var(--surface-2)] cursor-pointer"
              style={{ borderColor: "var(--border)" }}
              onClick={() => setEditStatus(s)}
            >
              <GripVertical className="h-3.5 w-3.5" style={{ color: "var(--text-4)" }} />
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.colour }} />
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>{s.label || s.slug}</span>
              <span className="text-[11px]" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono, ui-monospace, monospace)" }}>{s.slug}</span>
              <div className="flex gap-1 ml-auto">
                <FlagPill active={!!s.is_initial}>Initial</FlagPill>
                <FlagPill active={!!s.is_resolved}>Resolved</FlagPill>
                <FlagPill active={!!s.is_closed}>Closed</FlagPill>
                <FlagPill active={!!s.is_cancelled}>Cancelled</FlagPill>
                <FlagPill active={!!s.requires_note}>Requires note</FlagPill>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setShowNewStatus(true)}
            className="w-full h-9 flex items-center justify-center gap-1.5 text-[12px] font-medium border-t border-dashed hover:bg-[var(--ws-tint)]"
            style={{ borderColor: "var(--ws)", color: "var(--ws)" }}
          >
            <Plus className="h-3.5 w-3.5" /> Add Status
          </button>
        </div>
      </div>

      {renderDiagram()}

      <Dialog open={showNewStatus} onOpenChange={setShowNewStatus}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">New Status</DialogTitle></DialogHeader>
          {statusForm(newStatus, setNewStatus, true)}
        </DialogContent>
      </Dialog>
      <Dialog open={!!editStatus} onOpenChange={() => setEditStatus(null)}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle className="text-sm">Edit Status</DialogTitle></DialogHeader>
          {editStatus && statusForm(editStatus, setEditStatus, false)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
