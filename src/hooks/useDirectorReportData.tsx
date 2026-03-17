import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface DirectorDateRange {
  from: Date;
  to: Date;
}

export interface DirectorFilters {
  dateRange: DirectorDateRange;
  workspaceIds: string[];
  priorities: string[];
  comparePrior: boolean;
}

export interface WorkspaceInfo {
  id: string;
  name: string;
  short_name: string;
  colour: string;
  icon: string | null;
  slug: string;
}

export function useDirectorReportData(filters: DirectorFilters) {
  const [workspaces, setWorkspaces] = useState<WorkspaceInfo[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [priorRequests, setPriorRequests] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { from, to } = filters.dateRange;

    // Calculate prior period
    const periodMs = to.getTime() - from.getTime();
    const priorFrom = new Date(from.getTime() - periodMs);
    const priorTo = new Date(from.getTime() - 1);

    const [wsRes, reqRes, priorReqRes, appRes] = await Promise.all([
      supabase.from("workspaces").select("id, name, short_name, colour, icon, slug").eq("is_active", true).order("sort_order"),
      supabase.from("requests")
        .select(`id, request_number, title, workspace_id, priority, source, created_at, resolved_at, closed_at, first_responded_at,
          sla_response_breached, sla_resolution_breached, response_due_at, resolution_due_at,
          csat_rating, csat_comment, csat_submitted_at, on_hold, approval_status,
          status_id, service_id, assigned_to_id, assigned_team_id, requester_id,
          workflow_statuses:status_id(name, is_closed, is_resolved),
          assigned_to:profiles!requests_assigned_to_id_fkey(full_name),
          requester:profiles!requests_requester_id_fkey(full_name),
          service:service_id(name, catalogue_groups:group_id(name)),
          assigned_team:workspace_teams!requests_assigned_team_id_fkey(name)`)
        .gte("created_at", from.toISOString())
        .lte("created_at", to.toISOString()),
      filters.comparePrior
        ? supabase.from("requests")
            .select(`id, workspace_id, priority, created_at, resolved_at, closed_at, sla_resolution_breached, csat_rating,
              workflow_statuses:status_id(is_closed, is_resolved)`)
            .gte("created_at", priorFrom.toISOString())
            .lte("created_at", priorTo.toISOString())
        : Promise.resolve({ data: [] }),
      supabase.from("approval_instances")
        .select(`id, request_id, approver_id, status, step_name, created_at, decided_at, comments,
          approver:profiles!approval_instances_approver_id_fkey(full_name),
          request:requests!inner(id, request_number, title, workspace_id, service_id, requester_id,
            requester:profiles!requests_requester_id_fkey(full_name),
            service:service_id(name))`)
        .gte("created_at", from.toISOString())
        .lte("created_at", to.toISOString()),
    ]);

    setWorkspaces(wsRes.data ?? []);

    let reqs = reqRes.data ?? [];
    if (filters.workspaceIds.length > 0) {
      reqs = reqs.filter(r => filters.workspaceIds.includes(r.workspace_id));
    }
    if (filters.priorities.length > 0 && filters.priorities.length < 4) {
      reqs = reqs.filter(r => filters.priorities.includes(r.priority));
    }
    setRequests(reqs);
    setPriorRequests((priorReqRes as any).data ?? []);
    setApprovals(appRes.data ?? []);
    setLastRefreshed(new Date());
    setLoading(false);
  }, [filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  return { workspaces, requests, priorRequests, approvals, loading, lastRefreshed, refresh: fetchData };
}
