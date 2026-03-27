import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { calculateNextRun, substituteTokens } from "@/lib/scheduleUtils";

const CHECK_INTERVAL = 15 * 60 * 1000; // 15 minutes

export function useScheduleEngine() {
  const { isAgent, user } = useAuth();
  const { currentWorkspaceId } = useWorkspace();
  const runningRef = useRef(false);

  useEffect(() => {
    if (!isAgent || !currentWorkspaceId || !user) return;

    const checkSchedules = async () => {
      if (runningRef.current) return;
      runningRef.current = true;

      try {
        // Get overdue schedules
        const { data: schedules, error } = await supabase
          .from("scheduled_template_schedules")
          .select(`
            id, template_id, frequency, interval_value, days_of_week,
            monthly_pattern, monthly_date, monthly_weekday, run_time,
            advance_notice_days, starts_at, ends_at, skip_on_weekends,
            next_run_at, last_run_at,
            scheduled_templates!inner (
              id, workspace_id, name, generates, is_active,
              request_title, request_description, request_itil_type,
              request_priority, request_service_id, request_assigned_to_id,
              request_assigned_team_id, request_custom_fields, request_tags,
              change_title, change_description, change_type, change_risk_level,
              change_priority, change_assigned_to_id, change_implementation_plan,
              change_rollback_plan, change_test_plan, change_business_justification,
              submitter_id, total_generated
            )
          `)
          .eq("is_active", true)
          .lte("next_run_at", new Date().toISOString());

        if (error || !schedules?.length) {
          runningRef.current = false;
          return;
        }

        for (const sched of schedules) {
          const template = (sched as any).scheduled_templates;
          if (!template?.is_active) continue;

          const scheduledFor = sched.next_run_at;
          if (!scheduledFor) continue;

          // Check for duplicate
          const { data: existing } = await supabase
            .from("scheduled_generation_log")
            .select("id")
            .eq("schedule_id", sched.id)
            .eq("scheduled_for", scheduledFor)
            .eq("outcome", "success")
            .limit(1);

          if (existing?.length) {
            // Already generated, just advance next_run_at
            const nextRun = calculateNextRun(sched as any, new Date(scheduledFor));
            await supabase.from("scheduled_template_schedules")
              .update({ next_run_at: nextRun?.toISOString() || null })
              .eq("id", sched.id);
            continue;
          }

          const runNumber = (template.total_generated || 0) + 1;
          const runDate = new Date(scheduledFor);
          const nextRunAfter = calculateNextRun(sched as any, runDate);

          try {
            if (template.generates === "request") {
              await generateRequest(template, sched, runDate, runNumber, nextRunAfter);
            } else {
              await generateChange(template, sched, runDate, runNumber, nextRunAfter);
            }

            // Update template stats
            await supabase.from("scheduled_templates")
              .update({
                total_generated: runNumber,
                last_generated_at: new Date().toISOString(),
                next_run_at: nextRunAfter?.toISOString() || null,
              })
              .eq("id", template.id);

            // Update schedule
            await supabase.from("scheduled_template_schedules")
              .update({
                last_run_at: new Date().toISOString(),
                last_run_outcome: "success",
                next_run_at: nextRunAfter?.toISOString() || null,
              })
              .eq("id", sched.id);
          } catch (err: any) {
            // Log error
            await supabase.from("scheduled_generation_log").insert({
              schedule_id: sched.id,
              template_id: template.id,
              scheduled_for: scheduledFor,
              ran_at: new Date().toISOString(),
              outcome: "error",
              error_message: err.message,
            });

            await supabase.from("scheduled_template_schedules")
              .update({
                last_run_at: new Date().toISOString(),
                last_run_outcome: "error",
                last_run_message: err.message,
                next_run_at: nextRunAfter?.toISOString() || null,
              })
              .eq("id", sched.id);
          }
        }
      } catch (err) {
        console.error("Schedule engine error:", err);
      } finally {
        runningRef.current = false;
      }
    };

    checkSchedules();
    const interval = setInterval(checkSchedules, CHECK_INTERVAL);
    return () => clearInterval(interval);
  }, [isAgent, currentWorkspaceId, user]);
}

async function generateRequest(
  template: any, schedule: any, runDate: Date, runNumber: number, nextRunDate: Date | null
) {
  const title = substituteTokens(template.request_title || template.name, runDate, runNumber, nextRunDate);
  const description = substituteTokens(template.request_description || "", runDate, runNumber, nextRunDate);

  // Get workspace workflow default status
  const { data: workflows } = await supabase
    .from("request_workflows")
    .select("id")
    .eq("workspace_id", template.workspace_id)
    .eq("is_default", true)
    .limit(1);

  const workflowId = workflows?.[0]?.id;
  if (!workflowId) throw new Error("No default workflow found");

  const { data: statuses } = await supabase
    .from("workflow_statuses")
    .select("id")
    .eq("workflow_id", workflowId)
    .eq("is_initial", true)
    .limit(1);

  const statusId = statuses?.[0]?.id;
  if (!statusId) throw new Error("No initial status found");

  // Generate request number
  const { data: seqData } = await supabase.rpc("nextval_text" as any, { seq_name: "req_it_seq" });
  const reqNum = `IT-${String(seqData || Date.now()).padStart(5, "0")}`;

  const { data: request, error } = await supabase.from("requests").insert({
    workspace_id: template.workspace_id,
    request_number: reqNum,
    title,
    description,
    priority: template.request_priority || "medium",
    itil_type: template.request_itil_type || "incident",
    status_id: statusId,
    requester_id: template.submitter_id,
    assigned_to_id: template.request_assigned_to_id,
    assigned_team_id: template.request_assigned_team_id,
    service_id: template.request_service_id,
    custom_fields: template.request_custom_fields || {},
    tags: template.request_tags,
    source: "scheduled",
    is_scheduled: true,
    schedule_id: schedule.id,
    scheduled_for: runDate.toISOString(),
  }).select("id").single();

  if (error) throw error;

  // Log success
  await supabase.from("scheduled_generation_log").insert({
    schedule_id: schedule.id,
    template_id: template.id,
    scheduled_for: schedule.next_run_at,
    ran_at: new Date().toISOString(),
    outcome: "success",
    generated_request_id: request.id,
  });
}

async function generateChange(
  template: any, schedule: any, runDate: Date, runNumber: number, nextRunDate: Date | null
) {
  const title = substituteTokens(template.change_title || template.name, runDate, runNumber, nextRunDate);
  const description = substituteTokens(template.change_description || "", runDate, runNumber, nextRunDate);

  // Generate change number
  const changeNum = `CHG-${Date.now().toString().slice(-6)}`;

  const { data: change, error } = await supabase.from("itil_changes").insert({
    workspace_id: template.workspace_id,
    change_number: changeNum,
    title,
    description,
    type: template.change_type || "standard",
    risk_level: template.change_risk_level || "low",
    priority: template.change_priority || "medium",
    requester_id: template.submitter_id,
    assigned_to_id: template.change_assigned_to_id,
    implementation_plan: substituteTokens(template.change_implementation_plan || "", runDate, runNumber, nextRunDate),
    rollback_plan: substituteTokens(template.change_rollback_plan || "", runDate, runNumber, nextRunDate),
    test_plan: substituteTokens(template.change_test_plan || "", runDate, runNumber, nextRunDate),
    business_justification: substituteTokens(template.change_business_justification || "", runDate, runNumber, nextRunDate),
    status: "submitted",
    is_scheduled: true,
    schedule_id: schedule.id,
    scheduled_for: runDate.toISOString(),
  }).select("id").single();

  if (error) throw error;

  await supabase.from("scheduled_generation_log").insert({
    schedule_id: schedule.id,
    template_id: template.id,
    scheduled_for: schedule.next_run_at,
    ran_at: new Date().toISOString(),
    outcome: "success",
    generated_change_id: change.id,
  });
}
