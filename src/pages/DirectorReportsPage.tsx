import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { RefreshCw, Download, Printer, CalendarIcon, Save, Clock, ChevronDown } from "lucide-react";
import { format, subDays, startOfMonth, endOfMonth, subMonths, subQuarters, startOfQuarter } from "date-fns";
import { useDirectorReportData, DirectorFilters, DirectorDateRange } from "@/hooks/useDirectorReportData";
import { printReport, exportCSV } from "@/lib/reportExport";
import { supabase } from "@/integrations/supabase/client";
import DirectorOverviewTab from "@/components/director/DirectorOverviewTab";
import DirectorVolumeTab from "@/components/director/DirectorVolumeTab";
import DirectorSLATab from "@/components/director/DirectorSLATab";
import DirectorTeamTab from "@/components/director/DirectorTeamTab";
import DirectorCSATTab from "@/components/director/DirectorCSATTab";
import DirectorApprovalsBacklogTab from "@/components/director/DirectorApprovalsBacklogTab";
import DirectorSavedReportsTab from "@/components/director/DirectorSavedReportsTab";
import SaveReportModal from "@/components/director/SaveReportModal";
import ScheduleReportModal from "@/components/director/ScheduleReportModal";

const DATE_PRESETS = [
  { label: "Today", value: "today" },
  { label: "This Week", value: "this_week" },
  { label: "This Month", value: "this_month" },
  { label: "Last Month", value: "last_month" },
  { label: "This Quarter", value: "this_quarter" },
  { label: "Last Quarter", value: "last_quarter" },
  { label: "Last 3 Months", value: "3m" },
  { label: "Last 6 Months", value: "6m" },
  { label: "Last 12 Months", value: "12m" },
  { label: "FY to Date", value: "fytd" },
  { label: "Custom", value: "custom" },
];

const PRIORITIES = ["critical", "high", "medium", "low"];

function getPresetRange(preset: string): DirectorDateRange {
  const now = new Date();
  switch (preset) {
    case "today": return { from: new Date(now.getFullYear(), now.getMonth(), now.getDate()), to: now };
    case "this_week": { const d = new Date(now); d.setDate(d.getDate() - d.getDay() + 1); return { from: d, to: now }; }
    case "this_month": return { from: startOfMonth(now), to: now };
    case "last_month": { const lm = subMonths(now, 1); return { from: startOfMonth(lm), to: endOfMonth(lm) }; }
    case "this_quarter": return { from: startOfQuarter(now), to: now };
    case "last_quarter": { const lq = subQuarters(now, 1); return { from: startOfQuarter(lq), to: endOfMonth(subMonths(startOfQuarter(now), 1)) }; }
    case "3m": return { from: subMonths(now, 3), to: now };
    case "6m": return { from: subMonths(now, 6), to: now };
    case "12m": return { from: subMonths(now, 12), to: now };
    case "fytd": { const fy = now.getMonth() >= 6 ? new Date(now.getFullYear(), 6, 1) : new Date(now.getFullYear() - 1, 6, 1); return { from: fy, to: now }; }
    default: return { from: subDays(now, 30), to: now };
  }
}

export default function DirectorReportsPage() {
  const { profile, isSuperAdmin } = useAuth();
  const hasAccess = isSuperAdmin || (profile as any)?.reporting_access;

  const [preset, setPreset] = useState("30d");
  const [dateRange, setDateRange] = useState<DirectorDateRange>(() => getPresetRange("30d"));
  const [selectedWorkspaces, setSelectedWorkspaces] = useState<string[]>([]);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [comparePrior, setComparePrior] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [showSave, setShowSave] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);

  const filters: DirectorFilters = useMemo(() => ({
    dateRange, workspaceIds: selectedWorkspaces, priorities: selectedPriorities, comparePrior,
  }), [dateRange, selectedWorkspaces, selectedPriorities, comparePrior]);

  const { workspaces, requests, priorRequests, approvals, loading, lastRefreshed, refresh } = useDirectorReportData(filters);

  if (!hasAccess) return <Navigate to="/portal" replace />;

  const handlePreset = (p: string) => {
    setPreset(p);
    if (p !== "custom") setDateRange(getPresetRange(p));
  };

  const toggleWorkspace = (id: string) => {
    setSelectedWorkspaces(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const togglePriority = (p: string) => {
    setSelectedPriorities(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  };

  const filteredWorkspaces = selectedWorkspaces.length > 0
    ? workspaces.filter(w => selectedWorkspaces.includes(w.id))
    : workspaces;

  return (
    <div className="space-y-4 print:space-y-2" id="director-report-content">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 print:hidden">
        <div>
          <h1 className="text-base sm:text-lg font-semibold" style={{ color: "#D97706" }}>Division Performance Reports</h1>
          <p className="text-xs text-muted-foreground hidden sm:block">Cross-workspace visibility across IT, Finance, HR, Legal and Payroll</p>
          <div className="flex items-center gap-2 mt-0.5">
            <p className="text-[10px] text-muted-foreground">Last refreshed: {format(lastRefreshed, "dd MMM yyyy HH:mm")}</p>
            <span className="inline-flex items-center gap-1">
              <span className="live-dot inline-block h-[6px] w-[6px] rounded-full" style={{ backgroundColor: "var(--ok)" }} />
              <span className="text-[12px] font-semibold" style={{ color: "var(--ok)" }}>Live</span>
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={refresh} disabled={loading}>
            <RefreshCw className={cn("h-3 w-3 mr-1", loading && "animate-spin")} /> Refresh
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs hidden sm:flex" onClick={() => setShowSave(true)}>
            <Save className="h-3 w-3 mr-1" /> Save
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs hidden sm:flex" onClick={() => setShowSchedule(true)}>
            <Clock className="h-3 w-3 mr-1" /> Schedule
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={printReport}>
            <Printer className="h-3 w-3 mr-1" /> PDF
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs hidden sm:flex" onClick={() => {
            const rows = filteredWorkspaces.map(ws => {
              const wsReqs = requests.filter(r => r.workspace_id === ws.id);
              const resolved = wsReqs.filter(r => r.resolved_at).length;
              const open = wsReqs.filter(r => !r.workflow_statuses?.is_closed && !r.workflow_statuses?.is_resolved).length;
              const sla = wsReqs.length > 0 ? Math.round(wsReqs.filter(r => !r.sla_resolution_breached).length / wsReqs.length * 100) : 100;
              return [ws.short_name, wsReqs.length, open, resolved, sla];
            });
            exportCSV("director_overview", ["Workspace", "Total", "Open", "Resolved", "SLA%"], rows);
          }}>
            <Download className="h-3 w-3 mr-1" /> CSV
          </Button>
        </div>
      </div>

      {/* Print header */}
      <div className="hidden print:block mb-4">
        <h1 className="text-base font-bold">Beacon — Division Performance Report</h1>
        <p className="text-xs text-muted-foreground">{format(dateRange.from, "dd MMM yyyy")} — {format(dateRange.to, "dd MMM yyyy")} · Generated by {profile?.full_name} · {format(new Date(), "dd MMM yyyy HH:mm")}</p>
        <p className="text-[9px] text-muted-foreground mt-1">PMHC Internal — Not for external distribution</p>
      </div>

      {/* Filter strip */}
      <div
        className="flex flex-wrap items-center gap-2 px-[14px] py-[10px] rounded-[10px] print:hidden"
        style={{ backgroundColor: "#fff", border: "1px solid var(--border)" }}
      >
        <Select value={preset} onValueChange={handlePreset}>
          <SelectTrigger
            className="h-7 w-auto min-w-[170px] text-xs gap-1 rounded-[7px] px-[10px] py-[4px]"
            style={{ border: "1px solid var(--border)" }}
          >
            <span style={{ color: "var(--text-3)" }}>Range</span>
            <span className="mx-0.5" style={{ color: "var(--text-3)" }}>·</span>
            <span className="font-semibold" style={{ color: "var(--text)" }}><SelectValue /></span>
          </SelectTrigger>
          <SelectContent>
            {DATE_PRESETS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
          </SelectContent>
        </Select>

        {preset === "custom" && (
          <div className="flex items-center gap-1">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1">
                  <CalendarIcon className="h-3 w-3" />{format(dateRange.from, "dd MMM yyyy")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={dateRange.from} onSelect={d => d && setDateRange(prev => ({ ...prev, from: d }))} className="p-3 pointer-events-auto" />
              </PopoverContent>
            </Popover>
            <span className="text-xs text-muted-foreground">to</span>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1">
                  <CalendarIcon className="h-3 w-3" />{format(dateRange.to, "dd MMM yyyy")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={dateRange.to} onSelect={d => d && setDateRange(prev => ({ ...prev, to: d }))} className="p-3 pointer-events-auto" />
              </PopoverContent>
            </Popover>
          </div>
        )}

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 rounded-[7px] px-[10px] py-[4px]" style={{ border: "1px solid var(--border)" }}>
              <span style={{ color: "var(--text-3)" }}>Workspaces</span>
              <span style={{ color: "var(--text-3)" }}>·</span>
              <span className="font-semibold" style={{ color: "var(--text)" }}>{selectedWorkspaces.length === 0 ? "All" : selectedWorkspaces.length}</span>
              <ChevronDown className="h-3 w-3" style={{ color: "var(--text-3)" }} />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-52 p-2" align="start">
            <div className="space-y-1">
              {workspaces.map(ws => (
                <label key={ws.id} className="flex items-center gap-2 text-xs cursor-pointer p-1 rounded hover:bg-muted">
                  <Checkbox checked={selectedWorkspaces.length === 0 || selectedWorkspaces.includes(ws.id)} onCheckedChange={() => toggleWorkspace(ws.id)} />
                  <div className="h-2 w-2 rounded-full" style={{ backgroundColor: ws.colour }} />
                  {ws.short_name}
                </label>
              ))}
              {selectedWorkspaces.length > 0 && (
                <Button variant="ghost" size="sm" className="w-full h-6 text-xs mt-1" onClick={() => setSelectedWorkspaces([])}>Reset</Button>
              )}
            </div>
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 rounded-[7px] px-[10px] py-[4px]" style={{ border: "1px solid var(--border)" }}>
              <span style={{ color: "var(--text-3)" }}>Priority</span>
              <span style={{ color: "var(--text-3)" }}>·</span>
              <span className="font-semibold" style={{ color: "var(--text)" }}>{selectedPriorities.length === 0 ? "All" : selectedPriorities.length}</span>
              <ChevronDown className="h-3 w-3" style={{ color: "var(--text-3)" }} />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-40 p-2" align="start">
            <div className="space-y-1">
              {PRIORITIES.map(p => (
                <label key={p} className="flex items-center gap-2 text-xs cursor-pointer p-1 rounded hover:bg-muted capitalize">
                  <Checkbox checked={selectedPriorities.length === 0 || selectedPriorities.includes(p)} onCheckedChange={() => togglePriority(p)} />
                  {p}
                </label>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <div className="flex-1" />
        <div className="flex items-center gap-2">
          <Label className="text-xs cursor-pointer" style={{ color: "var(--text-3)" }} onClick={() => setComparePrior(!comparePrior)}>Compare prior period</Label>
          <Switch checked={comparePrior} onCheckedChange={setComparePrior} className="scale-75" />
        </div>
      </div>

      {/* Tabs (underline style) */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 print:hidden">
          <TabsList className="w-max md:w-auto h-auto p-0 bg-transparent gap-4 rounded-none border-b" style={{ borderColor: "var(--border)" }}>
            {[
              ["overview", "Overview"], ["volume", "Volume"], ["sla", "SLA"],
              ["team", "Team"], ["csat", "CSAT"], ["approvals", "Approvals"], ["saved", "Saved"],
            ].map(([v, l]) => (
              <TabsTrigger
                key={v}
                value={v}
                className="text-[13px] px-1 pb-2 pt-0 rounded-none bg-transparent shadow-none data-[state=active]:bg-transparent data-[state=active]:shadow-none border-b-2 border-transparent data-[state=active]:border-[var(--ws)] data-[state=active]:text-[var(--ws)] data-[state=active]:font-semibold"
                style={{ color: "var(--text-3)" }}
              >{l}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview">
          <DirectorOverviewTab requests={requests} priorRequests={priorRequests} workspaces={filteredWorkspaces} approvals={approvals} dateRange={dateRange} comparePrior={comparePrior} loading={loading} onNavigate={setActiveTab} />
        </TabsContent>
        <TabsContent value="volume">
          <DirectorVolumeTab requests={requests} priorRequests={priorRequests} workspaces={filteredWorkspaces} dateRange={dateRange} comparePrior={comparePrior} />
        </TabsContent>
        <TabsContent value="sla">
          <DirectorSLATab requests={requests} workspaces={filteredWorkspaces} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="team">
          <DirectorTeamTab requests={requests} workspaces={filteredWorkspaces} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="csat">
          <DirectorCSATTab requests={requests} workspaces={filteredWorkspaces} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="approvals">
          <DirectorApprovalsBacklogTab requests={requests} approvals={approvals} workspaces={filteredWorkspaces} dateRange={dateRange} />
        </TabsContent>
        <TabsContent value="saved">
          <DirectorSavedReportsTab />
        </TabsContent>
      </Tabs>

      <SaveReportModal open={showSave} onClose={() => setShowSave(false)} activeTab={activeTab} filters={filters} />
      <ScheduleReportModal open={showSchedule} onClose={() => setShowSchedule(false)} />
    </div>
  );
}
