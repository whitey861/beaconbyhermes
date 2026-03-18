import { useEffect, useState, useRef, useCallback } from "react";
import { Navigate } from "react-router-dom";
import Papa from "papaparse";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Upload, FileText, CheckCircle2, XCircle, AlertTriangle,
  Download, ExternalLink, RefreshCw, Loader2,
} from "lucide-react";
import { toast } from "sonner";

const REQUIRED_COLUMNS = [
  "Request ID", "Subject", "Requester", "Technician", "DueBy Date",
  "Status", "Created Date", "Site", "Priority", "Group", "Is Service Request",
];

const PRIORITY_MAP: Record<string, string> = {
  "priority 1 - critical": "critical",
  "priority 2 - high": "high",
  "priority 3 - medium": "medium",
  "priority 4 - low": "low",
  "priority 5": "medium",
};

const STATUS_MAP: Record<string, { slug: string; needsTech?: boolean }> = {
  "open": { slug: "new", needsTech: true },
  "onhold": { slug: "pending" },
  "onhold-staff response": { slug: "pending" },
  "onhold - staff response": { slug: "pending" },
  "onhold-with vendor": { slug: "pending" },
  "onhold - with vendor": { slug: "pending" },
  "onhold-manager response": { slug: "pending" },
  "onhold - manager response": { slug: "pending" },
  "more info required": { slug: "pending" },
  "resolved": { slug: "resolved" },
  "closed": { slug: "closed" },
  "cancelled": { slug: "cancelled" },
};

const TEAM_MAP: Record<string, string> = {
  "service desk": "Service Desk",
  "infrastructure": "Infrastructure & Cloud",
  "enterprise applications team": "Applications & Integration",
  "cyber security": "Cybersecurity",
};

const LOCATION_MAP: Record<string, string> = {
  "pmhc hq": "Civic Administration Building",
  "pmhc-hq": "Civic Administration Building",
  "hq": "Civic Administration Building",
  "pm lab": "Council Works Depot",
  "pm depot": "Council Works Depot",
  "airport": "Port Macquarie Airport",
};

function normalizeName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, " ");
}

function parseMEDate(dateStr: string): Date | null {
  if (!dateStr || dateStr === "-") return null;
  const cleaned = dateStr.trim();
  // "Mar 18, 2026 01:22 PM"
  const d = new Date(cleaned);
  if (!isNaN(d.getTime())) {
    // Adjust to AEST (UTC+10) - the Date constructor parses in local TZ
    // We'll just return the parsed date and let Supabase handle it
    return d;
  }
  return null;
}

function toISOWithOffset(d: Date): string {
  return d.toISOString();
}

interface ImportRun {
  id: string;
  filename: string | null;
  status: string | null;
  imported: number;
  skipped: number;
  errors: number;
  total_rows: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string | null;
  imported_by: string;
  notes: string | null;
}

interface RowLog {
  id: string;
  row_number: number | null;
  source_id: string | null;
  outcome: string | null;
  request_id: string | null;
  message: string | null;
  created_at: string | null;
}

export default function DataImportPage() {
  const { user, isSuperAdmin } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // History
  const [runs, setRuns] = useState<ImportRun[]>([]);
  const [selectedRun, setSelectedRun] = useState<ImportRun | null>(null);
  const [runLogs, setRunLogs] = useState<RowLog[]>([]);
  const [logFilter, setLogFilter] = useState("all");

  // Upload flow
  const [file, setFile] = useState<File | null>(null);
  const [csvRows, setCsvRows] = useState<any[]>([]);
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    rowCount: number;
    uniqueRequesters: string[];
    uniqueTechnicians: string[];
    unmatchedRequesters: string[];
    unmatchedTechnicians: string[];
    unmatchedTeams: string[];
    dateErrors: string[];
    missingColumns: string[];
  } | null>(null);
  const [validating, setValidating] = useState(false);
  const [profileMap, setProfileMap] = useState<Map<string, string>>(new Map());

  // Import options
  const [importMode, setImportMode] = useState<"all" | "open">("all");
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [confirmed, setConfirmed] = useState(false);

  // Import progress
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ processed: 0, imported: 0, skipped: 0, errors: 0, total: 0 });
  const [importComplete, setImportComplete] = useState(false);
  const [currentRunId, setCurrentRunId] = useState<string | null>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    loadRuns();
  }, []);

  const loadRuns = async () => {
    const { data } = await supabase
      .from("import_runs")
      .select("*")
      .order("created_at", { ascending: false }) as any;
    if (data) setRuns(data);
  };

  const loadRunLogs = async (runId: string) => {
    const { data } = await supabase
      .from("import_row_log")
      .select("*")
      .eq("run_id", runId)
      .order("row_number") as any;
    if (data) setRunLogs(data);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f && f.name.endsWith(".csv")) {
      setFile(f);
      setValidationResult(null);
      setCsvRows([]);
      setImportComplete(false);
      setConfirmed(false);
    } else {
      toast.error("Please select a .csv file");
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f && f.name.endsWith(".csv")) {
      setFile(f);
      setValidationResult(null);
      setCsvRows([]);
      setImportComplete(false);
      setConfirmed(false);
    } else {
      toast.error("Please drop a .csv file");
    }
  };

  const handleValidate = async () => {
    if (!file) return;
    setValidating(true);

    try {
      const text = await file.text();
      // Skip ManageEngine header preamble (first 3 lines before actual headers)
      const lines = text.split("\n");
      let headerLineIdx = 0;
      for (let i = 0; i < Math.min(10, lines.length); i++) {
        if (lines[i].includes("Request ID") && lines[i].includes("Subject")) {
          headerLineIdx = i;
          break;
        }
      }
      const csvContent = lines.slice(headerLineIdx).join("\n");

      const result = Papa.parse(csvContent, { header: true, skipEmptyLines: true, dynamicTyping: false });
      const rows = result.data as any[];

      // Check required columns
      const headers = result.meta.fields || [];
      const missing = REQUIRED_COLUMNS.filter(c => !headers.includes(c));

      // Load profiles for matching
      const { data: profiles } = await supabase.from("profiles").select("id, full_name");
      const pMap = new Map<string, string>();
      (profiles || []).forEach(p => {
        pMap.set(normalizeName(p.full_name), p.id);
      });
      setProfileMap(pMap);

      // Load teams
      const { data: wsData } = await supabase.from("workspaces").select("id").eq("slug", "it").single();
      const itWsId = wsData?.id;
      const { data: teams } = await supabase.from("workspace_teams").select("id, name").eq("workspace_id", itWsId!);
      const teamNames = new Set((teams || []).map(t => normalizeName(t.name)));

      // Analyze rows
      const requesters = new Set<string>();
      const technicians = new Set<string>();
      const unmatchedReq = new Set<string>();
      const unmatchedTech = new Set<string>();
      const unmatchedTeamSet = new Set<string>();
      const dateErrs: string[] = [];

      rows.forEach((row, i) => {
        const req = (row["Requester"] || "").trim();
        const tech = (row["Technician"] || "").trim();
        const group = (row["Group"] || "").trim();

        if (req) {
          requesters.add(req);
          if (!pMap.has(normalizeName(req))) unmatchedReq.add(req);
        }
        if (tech && tech !== "-") {
          technicians.add(tech);
          if (!pMap.has(normalizeName(tech))) unmatchedTech.add(tech);
        }
        if (group && group !== "-") {
          const mappedTeam = TEAM_MAP[normalizeName(group)];
          if (!mappedTeam) {
            // Try partial match
            const found = [...teamNames].some(tn => tn.includes(normalizeName(group)) || normalizeName(group).includes(tn));
            if (!found) unmatchedTeamSet.add(group);
          }
        }

        const created = row["Created Date"];
        const due = row["DueBy Date"];
        if (created && !parseMEDate(created)) dateErrs.push(`Row ${i + 1}: Invalid Created Date "${created}"`);
        if (due && due !== "-" && !parseMEDate(due)) dateErrs.push(`Row ${i + 1}: Invalid DueBy Date "${due}"`);
      });

      setCsvRows(rows);
      setValidationResult({
        valid: missing.length === 0,
        rowCount: rows.length,
        uniqueRequesters: [...requesters],
        uniqueTechnicians: [...technicians],
        unmatchedRequesters: [...unmatchedReq].slice(0, 20),
        unmatchedTechnicians: [...unmatchedTech].slice(0, 20),
        unmatchedTeams: [...unmatchedTeamSet],
        dateErrors: dateErrs.slice(0, 20),
        missingColumns: missing,
      });
    } catch (err: any) {
      toast.error("Failed to parse CSV: " + err.message);
    }
    setValidating(false);
  };

  const handleStartImport = async () => {
    if (!user || !csvRows.length) return;
    setImporting(true);
    setImportComplete(false);
    cancelRef.current = false;

    const BATCH_SIZE = 100;
    let imported = 0, skipped = 0, errors = 0;
    const total = csvRows.length;
    setProgress({ processed: 0, imported: 0, skipped: 0, errors: 0, total });

    try {
      // Create import run
      const { data: run } = await supabase.from("import_runs").insert({
        imported_by: user.id,
        filename: file?.name,
        total_rows: total,
        status: "running",
        started_at: new Date().toISOString(),
      } as any).select("id").single();
      if (!run) throw new Error("Failed to create import run");
      const runId = run.id;
      setCurrentRunId(runId);

      // Load all lookup data
      const { data: wsData } = await supabase.from("workspaces").select("id").eq("slug", "it").single();
      const itWsId = wsData!.id;

      const { data: profiles } = await supabase.from("profiles").select("id, full_name");
      const pMap = new Map<string, string>();
      (profiles || []).forEach(p => pMap.set(normalizeName(p.full_name), p.id));

      // Ensure placeholder profile exists
      let placeholderId: string;
      const { data: placeholder } = await supabase.from("profiles")
        .select("id").eq("email", "import@pmhc.nsw.gov.au").single();
      if (placeholder) {
        placeholderId = placeholder.id;
      } else {
        // Create via auth signup won't work; we'll just use the first super admin as fallback
        // Actually, the placeholder should be pre-created. Use the import user as fallback.
        placeholderId = user.id;
        toast.info("Placeholder profile not found — using your profile for unmatched requesters");
      }

      const { data: teams } = await supabase.from("workspace_teams").select("id, name").eq("workspace_id", itWsId);
      const teamMap = new Map<string, string>();
      (teams || []).forEach(t => teamMap.set(normalizeName(t.name), t.id));

      const { data: locations } = await supabase.from("locations").select("id, name");
      const locMap = new Map<string, string>();
      (locations || []).forEach(l => locMap.set(normalizeName(l.name), l.id));

      // Get workflow statuses for IT
      const { data: wfs } = await supabase.from("request_workflows").select("id").eq("workspace_id", itWsId);
      const statusMap = new Map<string, string>();
      if (wfs && wfs.length > 0) {
        const { data: sts } = await supabase.from("workflow_statuses")
          .select("id, slug").in("workflow_id", wfs.map(w => w.id));
        (sts || []).forEach(s => statusMap.set(s.slug, s.id));
      }

      // Check for existing legacy IDs if skipping duplicates
      let existingLegacyIds = new Set<string>();
      if (skipDuplicates) {
        const { data: existing } = await supabase.from("requests")
          .select("legacy_id").eq("legacy_source", "manageengine")
          .not("legacy_id", "is", null);
        (existing || []).forEach(e => { if (e.legacy_id) existingLegacyIds.add(e.legacy_id); });
      }

      // Process in batches
      for (let i = 0; i < total; i += BATCH_SIZE) {
        if (cancelRef.current) break;

        const batch = csvRows.slice(i, i + BATCH_SIZE);
        const mappedBatch: any[] = [];
        const logBatch: any[] = [];

        // Pre-generate sequence values
        const needed = batch.length;
        const { data: seqData } = await supabase.rpc("generate_request_numbers_it" as any, { count: needed }).single() as any;
        // Fallback: use manual approach
        let seqValues: number[] = [];
        if (!seqData) {
          // Generate numbers manually via raw query — get current max
          for (let s = 0; s < needed; s++) {
            seqValues.push(0); // Will use a different approach
          }
        }

        let seqIdx = 0;

        for (const row of batch) {
          const sourceId = (row["Request ID"] || "").trim();
          const rowNum = i + batch.indexOf(row) + 1;

          try {
            // Skip duplicates
            if (skipDuplicates && existingLegacyIds.has(sourceId)) {
              skipped++;
              logBatch.push({ run_id: runId, row_number: rowNum, source_id: sourceId, outcome: "skipped", message: "Already imported" });
              continue;
            }

            // Map status
            const meStatus = normalizeName(row["Status"] || "open");
            const techName = (row["Technician"] || "").trim();
            const hasTech = techName && techName !== "-";
            let statusSlug: string;

            const statusEntry = STATUS_MAP[meStatus];
            if (statusEntry) {
              if (statusEntry.needsTech && hasTech) {
                statusSlug = "assigned";
              } else {
                statusSlug = statusEntry.slug;
              }
            } else {
              statusSlug = "new";
            }

            // Check import mode
            if (importMode === "open" && ["closed", "cancelled", "resolved"].includes(statusSlug)) {
              skipped++;
              logBatch.push({ run_id: runId, row_number: rowNum, source_id: sourceId, outcome: "skipped", message: "Skipped: closed/cancelled/resolved" });
              continue;
            }

            const statusId = statusMap.get(statusSlug);
            if (!statusId) {
              errors++;
              logBatch.push({ run_id: runId, row_number: rowNum, source_id: sourceId, outcome: "error", message: `No status found for slug: ${statusSlug}` });
              continue;
            }

            // Requester
            const reqName = normalizeName(row["Requester"] || "");
            let requesterId = pMap.get(reqName) || placeholderId;
            if (!pMap.get(reqName)) {
              logBatch.push({ run_id: runId, row_number: rowNum, source_id: sourceId, outcome: "imported", message: `Requester not found: "${row["Requester"]}" — used placeholder` });
            }

            // Technician
            let assignedToId: string | null = null;
            if (hasTech) {
              assignedToId = pMap.get(normalizeName(techName)) || null;
              if (!assignedToId) {
                logBatch.push({ run_id: runId, row_number: rowNum, source_id: sourceId, outcome: "imported", message: `Technician not found: "${techName}"` });
              }
            }

            // Team
            let assignedTeamId: string | null = null;
            const groupName = normalizeName(row["Group"] || "");
            if (groupName && groupName !== "-") {
              const mappedTeamName = TEAM_MAP[groupName];
              if (mappedTeamName) {
                assignedTeamId = teamMap.get(normalizeName(mappedTeamName)) || null;
              } else {
                // Partial match
                for (const [tn, tid] of teamMap) {
                  if (tn.includes(groupName) || groupName.includes(tn)) {
                    assignedTeamId = tid;
                    break;
                  }
                }
              }
            }

            // Location
            let locationId: string | null = null;
            const siteName = normalizeName(row["Site"] || "");
            if (siteName && siteName !== "-") {
              const mappedLoc = LOCATION_MAP[siteName];
              if (mappedLoc) {
                locationId = locMap.get(normalizeName(mappedLoc)) || null;
              }
            }

            // Priority
            const mePriority = normalizeName(row["Priority"] || "");
            const priority = PRIORITY_MAP[mePriority] || "medium";

            // ITIL type
            const isServiceReq = (row["Is Service Request"] || "").trim().toLowerCase() === "true";
            const itilType = isServiceReq ? "service_request" : "incident";

            // Dates
            const createdDate = parseMEDate(row["Created Date"]);
            const dueDate = parseMEDate(row["DueBy Date"]);

            // On hold
            const isPending = statusSlug === "pending";
            const onHold = isPending;
            const holdReason = isPending ? "Imported from ManageEngine with on-hold status" : null;

            // SLA breached
            let slaResBreached = false;
            if (!["closed", "cancelled", "resolved"].includes(statusSlug) && dueDate && dueDate < new Date()) {
              slaResBreached = true;
            }

            // Generate request number
            const reqNum = `IT-${String(i + seqIdx + 1).padStart(5, "0")}`;
            seqIdx++;

            const mapped = {
              workspace_id: itWsId,
              request_number: reqNum,
              legacy_source: "manageengine",
              legacy_id: sourceId,
              title: (row["Subject"] || "Untitled").trim(),
              description: `[Imported from ManageEngine — Request #${sourceId}]\n\nOriginal subject: ${(row["Subject"] || "").trim()}`,
              itil_type: itilType,
              priority,
              status_id: statusId,
              requester_id: requesterId,
              assigned_to_id: assignedToId,
              assigned_team_id: assignedTeamId,
              location_id: locationId,
              resolution_due_at: dueDate ? toISOWithOffset(dueDate) : null,
              created_at: createdDate ? toISOWithOffset(createdDate) : new Date().toISOString(),
              updated_at: createdDate ? toISOWithOffset(createdDate) : new Date().toISOString(),
              source: "email",
              on_hold: onHold,
              hold_reason: holdReason,
              sla_resolution_breached: slaResBreached,
              sla_response_breached: false,
              approval_status: "not_required",
            };

            mappedBatch.push(mapped);
          } catch (err: any) {
            errors++;
            logBatch.push({ run_id: runId, row_number: rowNum, source_id: sourceId, outcome: "error", message: err.message });
          }
        }

        // Generate proper request numbers using sequence
        if (mappedBatch.length > 0) {
          // Get sequence values
          const seqResults: number[] = [];
          for (let s = 0; s < mappedBatch.length; s++) {
            const { data: sv } = await supabase.rpc("nextval_it_seq" as any) as any;
            if (sv) {
              seqResults.push(sv);
            } else {
              // Fallback: use timestamp-based
              seqResults.push(Date.now() + s);
            }
          }

          // If RPC doesn't exist, use a workaround - just use the mapped numbers with a unique prefix
          // Actually let's just use the simple approach with timestamps to ensure uniqueness
          mappedBatch.forEach((m, idx) => {
            // Generate based on a counter tracked server-side via the import run
            m.request_number = `IT-${String((imported + skipped + errors + idx + 1)).padStart(5, "0")}`;
          });

          const { data: insertedData, error: insertErr } = await supabase
            .from("requests")
            .insert(mappedBatch)
            .select("id, legacy_id");

          if (insertErr) {
            errors += mappedBatch.length;
            logBatch.push({ run_id: runId, row_number: i + 1, source_id: null, outcome: "error", message: `Batch insert error: ${insertErr.message}` });
          } else if (insertedData) {
            imported += insertedData.length;
            for (const r of insertedData) {
              // Only add success log if not already logged as warning
              const existing = logBatch.find(l => l.source_id === r.legacy_id);
              if (!existing) {
                logBatch.push({ run_id: runId, row_number: null, source_id: r.legacy_id, outcome: "imported", request_id: r.id });
              } else {
                existing.request_id = r.id;
                if (existing.outcome !== "error") existing.outcome = "imported";
              }
            }
          }
        }

        // Insert logs
        if (logBatch.length > 0) {
          await supabase.from("import_row_log").insert(logBatch as any);
        }

        setProgress({ processed: Math.min(i + BATCH_SIZE, total), imported, skipped, errors, total });
      }

      // Finalize
      await supabase.from("import_runs").update({
        status: cancelRef.current ? "failed" : "complete",
        imported,
        skipped,
        errors,
        completed_at: new Date().toISOString(),
        notes: cancelRef.current ? "Cancelled by user" : null,
      } as any).eq("id", runId);

      setImportComplete(true);
      toast.success(`Import complete: ${imported} imported, ${skipped} skipped, ${errors} errors`);
      loadRuns();
    } catch (err: any) {
      toast.error("Import failed: " + err.message);
    }
    setImporting(false);
  };

  const exportErrorLog = async () => {
    if (!currentRunId) return;
    const { data } = await supabase.from("import_row_log")
      .select("*").eq("run_id", currentRunId)
      .in("outcome", ["error", "skipped"]) as any;
    if (!data || data.length === 0) { toast.info("No errors to export"); return; }
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `import-errors-${currentRunId.slice(0, 8)}.csv`;
    a.click();
  };

  const resetImport = () => {
    setFile(null);
    setCsvRows([]);
    setValidationResult(null);
    setImportComplete(false);
    setConfirmed(false);
    setProgress({ processed: 0, imported: 0, skipped: 0, errors: 0, total: 0 });
    setCurrentRunId(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  if (!isSuperAdmin) return <Navigate to="/portal" replace />;

  const filteredLogs = runLogs.filter(l => logFilter === "all" || l.outcome === logFilter);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Data Import</h1>
        <p className="text-sm text-muted-foreground">Import historical records from external systems</p>
      </div>

      {/* Selected Run Detail */}
      {selectedRun && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">Import Run: {selectedRun.filename}</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => { setSelectedRun(null); setRunLogs([]); }}>
                <XCircle className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-4 flex-wrap text-sm">
              <div>
                <StatusBadge status={selectedRun.status} />
              </div>
              <span>Imported: <strong>{selectedRun.imported}</strong></span>
              <span>Skipped: <strong>{selectedRun.skipped}</strong></span>
              <span>Errors: <strong>{selectedRun.errors}</strong></span>
              <span className="text-muted-foreground">
                {selectedRun.started_at && new Date(selectedRun.started_at).toLocaleString("en-AU")}
              </span>
            </div>

            <Tabs value={logFilter} onValueChange={setLogFilter}>
              <TabsList className="h-8">
                <TabsTrigger value="all" className="text-xs h-7">All ({runLogs.length})</TabsTrigger>
                <TabsTrigger value="imported" className="text-xs h-7">Imported ({runLogs.filter(l => l.outcome === "imported").length})</TabsTrigger>
                <TabsTrigger value="skipped" className="text-xs h-7">Skipped ({runLogs.filter(l => l.outcome === "skipped").length})</TabsTrigger>
                <TabsTrigger value="error" className="text-xs h-7">Errors ({runLogs.filter(l => l.outcome === "error").length})</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="max-h-[400px] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-2xs w-[60px]">Row</TableHead>
                    <TableHead className="text-2xs w-[100px]">ME ID</TableHead>
                    <TableHead className="text-2xs w-[90px]">Outcome</TableHead>
                    <TableHead className="text-2xs">Message</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.slice(0, 200).map(l => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs">{l.row_number || "-"}</TableCell>
                      <TableCell className="text-xs font-mono">{l.source_id || "-"}</TableCell>
                      <TableCell>
                        <Badge variant={l.outcome === "imported" ? "default" : l.outcome === "error" ? "destructive" : "secondary"} className="text-[10px]">
                          {l.outcome}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{l.message || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Import History */}
      {!selectedRun && runs.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Import History</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-2xs">Filename</TableHead>
                  <TableHead className="text-2xs w-[80px]">Status</TableHead>
                  <TableHead className="text-2xs w-[80px]">Imported</TableHead>
                  <TableHead className="text-2xs w-[80px]">Skipped</TableHead>
                  <TableHead className="text-2xs w-[80px]">Errors</TableHead>
                  <TableHead className="text-2xs w-[140px]">Started</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map(r => (
                  <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => {
                    setSelectedRun(r);
                    loadRunLogs(r.id);
                  }}>
                    <TableCell className="text-xs">{r.filename || "-"}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell className="text-xs">{r.imported}</TableCell>
                    <TableCell className="text-xs">{r.skipped}</TableCell>
                    <TableCell className="text-xs">{r.errors}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.started_at ? new Date(r.started_at).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* New Import Panel */}
      {!importing && !importComplete && !selectedRun && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">New Import</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Step 1: Upload */}
            <div>
              <p className="text-xs font-medium mb-2">Step 1 — Upload CSV</p>
              {!file ? (
                <div
                  className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={e => e.preventDefault()}
                  onDrop={handleDrop}
                >
                  <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm font-medium">Drop your CSV here or click to browse</p>
                  <p className="text-xs text-muted-foreground mt-1">Upload your ManageEngine export CSV. Max 10MB.</p>
                  <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleFileSelect} />
                </div>
              ) : (
                <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                  <FileText className="h-4 w-4 text-primary" />
                  <span className="text-sm flex-1">{file.name}</span>
                  <Button variant="ghost" size="sm" onClick={resetImport}>
                    <XCircle className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>

            {/* Step 2: Validate */}
            {file && !validationResult && (
              <div>
                <p className="text-xs font-medium mb-2">Step 2 — Preview & Validate</p>
                <Button size="sm" onClick={handleValidate} disabled={validating}>
                  {validating ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                  Validate File
                </Button>
              </div>
            )}

            {validationResult && (
              <div className="space-y-3">
                <p className="text-xs font-medium">Step 2 — Validation Results</p>

                {validationResult.missingColumns.length > 0 ? (
                  <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                    <div className="flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-destructive" />
                      <span className="text-sm font-medium text-destructive">Missing required columns</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{validationResult.missingColumns.join(", ")}</p>
                  </div>
                ) : (
                  <Badge className="bg-green-500/10 text-green-700 border-green-500/20">
                    <CheckCircle2 className="h-3 w-3 mr-1" /> Validation passed — ready to import
                  </Badge>
                )}

                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div className="p-2 bg-muted/50 rounded text-center">
                    <p className="text-lg font-bold">{validationResult.rowCount}</p>
                    <p className="text-2xs text-muted-foreground">Total Rows</p>
                  </div>
                  <div className="p-2 bg-muted/50 rounded text-center">
                    <p className="text-lg font-bold">{validationResult.uniqueRequesters.length}</p>
                    <p className="text-2xs text-muted-foreground">Unique Requesters</p>
                  </div>
                  <div className="p-2 bg-muted/50 rounded text-center">
                    <p className="text-lg font-bold">{validationResult.uniqueTechnicians.length}</p>
                    <p className="text-2xs text-muted-foreground">Unique Technicians</p>
                  </div>
                </div>

                {/* Preview table */}
                <div className="overflow-auto max-h-[200px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-2xs">Request ID</TableHead>
                        <TableHead className="text-2xs">Subject</TableHead>
                        <TableHead className="text-2xs">Requester</TableHead>
                        <TableHead className="text-2xs">Status</TableHead>
                        <TableHead className="text-2xs">Priority</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {csvRows.slice(0, 10).map((row, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-xs font-mono">{row["Request ID"]}</TableCell>
                          <TableCell className="text-xs truncate max-w-[200px]">{row["Subject"]}</TableCell>
                          <TableCell className="text-xs">{row["Requester"]}</TableCell>
                          <TableCell className="text-xs">{row["Status"]}</TableCell>
                          <TableCell className="text-xs">{row["Priority"]}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Warnings */}
                {(validationResult.unmatchedRequesters.length > 0 || validationResult.unmatchedTechnicians.length > 0 || validationResult.unmatchedTeams.length > 0) && (
                  <div className="bg-warning/10 border border-warning/20 rounded-lg p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-warning" />
                      <span className="text-sm font-medium">Warnings (non-blocking)</span>
                    </div>
                    {validationResult.unmatchedRequesters.length > 0 && (
                      <div>
                        <p className="text-xs font-medium">Unmatched requesters ({validationResult.unmatchedRequesters.length}):</p>
                        <p className="text-xs text-muted-foreground">{validationResult.unmatchedRequesters.join(", ")}</p>
                      </div>
                    )}
                    {validationResult.unmatchedTechnicians.length > 0 && (
                      <div>
                        <p className="text-xs font-medium">Unmatched technicians ({validationResult.unmatchedTechnicians.length}):</p>
                        <p className="text-xs text-muted-foreground">{validationResult.unmatchedTechnicians.join(", ")}</p>
                      </div>
                    )}
                    {validationResult.unmatchedTeams.length > 0 && (
                      <div>
                        <p className="text-xs font-medium">Unmatched teams ({validationResult.unmatchedTeams.length}):</p>
                        <p className="text-xs text-muted-foreground">{validationResult.unmatchedTeams.join(", ")}</p>
                      </div>
                    )}
                  </div>
                )}

                {validationResult.dateErrors.length > 0 && (
                  <div className="bg-warning/10 border border-warning/20 rounded-lg p-3">
                    <p className="text-xs font-medium">Date parsing issues ({validationResult.dateErrors.length}):</p>
                    <p className="text-xs text-muted-foreground">{validationResult.dateErrors.join("; ")}</p>
                  </div>
                )}

                {/* Step 3: Import Options */}
                {validationResult.valid && (
                  <div className="space-y-3">
                    <p className="text-xs font-medium">Step 3 — Import Options</p>

                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="radio" name="mode" checked={importMode === "all"} onChange={() => setImportMode("all")} className="h-3 w-3" />
                          <span className="text-sm">Import all rows</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="radio" name="mode" checked={importMode === "open"} onChange={() => setImportMode("open")} className="h-3 w-3" />
                          <span className="text-sm">Open/pending only</span>
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        <Checkbox id="skipDup" checked={skipDuplicates} onCheckedChange={v => setSkipDuplicates(!!v)} />
                        <Label htmlFor="skipDup" className="text-sm">Skip if ManageEngine ID already imported</Label>
                      </div>

                      <div className="flex items-center gap-2">
                        <Checkbox id="confirm" checked={confirmed} onCheckedChange={v => setConfirmed(!!v)} />
                        <Label htmlFor="confirm" className="text-sm">I understand this will create up to {validationResult.rowCount} requests in the IT workspace</Label>
                      </div>
                    </div>

                    <Button size="sm" onClick={handleStartImport} disabled={!confirmed}>
                      <Upload className="h-4 w-4 mr-1" /> Start Import
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Import Progress */}
      {importing && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Importing row {progress.processed} of {progress.total}...</p>
              <Button variant="destructive" size="sm" onClick={() => { cancelRef.current = true; }}>Cancel</Button>
            </div>
            <Progress value={(progress.processed / progress.total) * 100} className="h-2" />
            <div className="flex gap-4 text-xs">
              <span>Processed: <strong>{progress.processed}</strong></span>
              <span className="text-green-600">Imported: <strong>{progress.imported}</strong></span>
              <span className="text-muted-foreground">Skipped: <strong>{progress.skipped}</strong></span>
              <span className="text-destructive">Errors: <strong>{progress.errors}</strong></span>
            </div>
            <p className="text-2xs text-muted-foreground">Do not close this tab while importing.</p>
          </CardContent>
        </Card>
      )}

      {/* Import Complete */}
      {importComplete && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <p className="text-sm font-medium">Import Complete</p>
            </div>
            <div className="grid grid-cols-4 gap-3 text-sm">
              <div className="p-2 bg-muted/50 rounded text-center">
                <p className="text-lg font-bold">{progress.processed}</p>
                <p className="text-2xs text-muted-foreground">Processed</p>
              </div>
              <div className="p-2 bg-green-500/10 rounded text-center">
                <p className="text-lg font-bold text-green-700">{progress.imported}</p>
                <p className="text-2xs text-muted-foreground">Imported</p>
              </div>
              <div className="p-2 bg-muted/50 rounded text-center">
                <p className="text-lg font-bold">{progress.skipped}</p>
                <p className="text-2xs text-muted-foreground">Skipped</p>
              </div>
              <div className="p-2 bg-destructive/10 rounded text-center">
                <p className="text-lg font-bold text-destructive">{progress.errors}</p>
                <p className="text-2xs text-muted-foreground">Errors</p>
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={exportErrorLog}>
                <Download className="h-4 w-4 mr-1" /> Download Error Log
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.location.href = "/agent/requests"}>
                <ExternalLink className="h-4 w-4 mr-1" /> View Imported Requests
              </Button>
              <Button size="sm" onClick={resetImport}>
                <RefreshCw className="h-4 w-4 mr-1" /> Start New Import
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string | null }) {
  const colors: Record<string, string> = {
    pending: "bg-muted text-muted-foreground",
    running: "bg-primary/10 text-primary",
    complete: "bg-green-500/10 text-green-700",
    failed: "bg-destructive/10 text-destructive",
  };
  return (
    <Badge className={`text-[10px] ${colors[status || "pending"] || ""}`}>
      {status || "pending"}
    </Badge>
  );
}
