import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  // Get IT workspace
  const { data: ws } = await supabase.from("workspaces").select("id").eq("slug", "it").single();
  if (!ws) return new Response(JSON.stringify({ error: "IT workspace not found" }), { status: 400, headers: corsHeaders });

  // Get first super admin as submitter
  const { data: admin } = await supabase.from("profiles").select("id").eq("platform_role", "super_admin").limit(1).single();
  const submitterId = admin?.id;

  // Get Service Desk team
  const { data: sdTeam } = await supabase.from("workspace_teams").select("id").eq("workspace_id", ws.id).ilike("name", "%service desk%").limit(1).single();

  const templates = [
    {
      name: "Daily Server Health Check",
      description: "Automated daily check of core server infrastructure",
      generates: "request",
      is_active: false,
      request_title: "Daily Server Health Check — {{date}}",
      request_description: "Automated daily check of core server infrastructure.\n\n**Tasks:**\n- [ ] Check Windows Server event logs for critical errors\n- [ ] Verify all services are running on primary servers\n- [ ] Check disk space on all servers (alert if >85% used)\n- [ ] Verify backup job completed successfully\n- [ ] Check UPS battery status\n- [ ] Review any overnight alerts\n\n**Run {{run_number}} | {{date}}**",
      request_itil_type: "incident",
      request_priority: "low",
      request_assigned_team_id: sdTeam?.id || null,
      schedule: { frequency: "daily", interval_value: 1, skip_on_weekends: true, run_time: "07:00", days_of_week: [0,1,2,3,4] },
    },
    {
      name: "Weekly Backup Tape Check",
      description: "Weekly physical backup tape check and rotation",
      generates: "request",
      is_active: false,
      request_title: "Weekly Backup Tape Check — {{week_range}}",
      request_description: "Weekly physical backup tape check and rotation.\n\n**Tasks:**\n- [ ] Confirm last 7 days of backups completed successfully in backup software\n- [ ] Verify correct tape is loaded for this week's rotation\n- [ ] Confirm off-site tape has been collected by courier\n- [ ] Label and store new tape per rotation schedule\n- [ ] Log tape serial numbers in the tape register\n- [ ] Check tape drive for errors or cleaning requirements\n\n**Week {{week}} | {{week_range}}**",
      request_itil_type: "incident",
      request_priority: "medium",
      request_assigned_team_id: sdTeam?.id || null,
      schedule: { frequency: "weekly", interval_value: 1, days_of_week: [0], run_time: "08:00", skip_on_weekends: false },
    },
    {
      name: "Monthly Windows Server Patching",
      description: "Monthly scheduled patching of PMHC Windows servers",
      generates: "change",
      is_active: false,
      change_title: "Monthly Windows Server Patching — {{month_year}}",
      change_description: "Monthly scheduled patching of PMHC Windows servers.\n\n**Scope:** All production Windows servers\n**Window:** {{date}}, 18:00–22:00\n**Run:** {{run_number}}",
      change_type: "standard",
      change_risk_level: "medium",
      change_priority: "medium",
      change_business_justification: "Monthly patching is required to maintain security posture and Essential Eight compliance.",
      change_implementation_plan: "1. Take VM snapshots of all servers before patching begins\n2. Apply updates via WSUS to non-critical servers first\n3. Verify services restart correctly\n4. Apply updates to remaining servers in groups\n5. Verify all servers are online and services are running\n6. Remove VM snapshots after 48-hour monitoring period",
      change_rollback_plan: "Revert to VM snapshot if any server fails to boot or critical services are unavailable after patching.",
      change_test_plan: "Post-patch: verify all monitored services are running, check event logs for errors, test key business applications.",
      schedule: { frequency: "monthly", interval_value: 1, monthly_pattern: "last_weekday", monthly_weekday: 4, run_time: "18:00", advance_notice_days: 5, skip_on_weekends: false },
    },
    {
      name: "Quarterly Firewall Rule Review",
      description: "Quarterly review and audit of Fortinet firewall rules",
      generates: "request",
      is_active: false,
      request_title: "Quarterly Firewall Rule Review — {{quarter}}",
      request_description: "Quarterly review and audit of Fortinet firewall rules.\n\n**Tasks:**\n- [ ] Export current firewall ruleset\n- [ ] Review all rules for necessity and accuracy\n- [ ] Remove or disable obsolete rules\n- [ ] Check for any rules added since last review\n- [ ] Verify rules align with current network architecture\n- [ ] Update firewall rule documentation\n- [ ] Report any findings to CIO\n\n**Quarter:** {{quarter}}",
      request_itil_type: "service_request",
      request_priority: "medium",
      request_assigned_team_id: sdTeam?.id || null,
      schedule: { frequency: "quarterly", interval_value: 1, monthly_pattern: "first_weekday", monthly_weekday: 0, run_time: "09:00", skip_on_weekends: false },
    },
    {
      name: "Annual SSL Certificate Audit",
      description: "Annual audit of all SSL/TLS certificates across PMHC systems",
      generates: "request",
      is_active: false,
      request_title: "Annual SSL Certificate Audit — {{year}}",
      request_description: "Annual audit of all SSL/TLS certificates across PMHC systems.\n\n**Tasks:**\n- [ ] Inventory all SSL certificates (domain, expiry, issuer)\n- [ ] Flag certificates expiring within 90 days\n- [ ] Verify certificates are using SHA-256 or better\n- [ ] Check wildcard certificate coverage\n- [ ] Renew any certificates expiring within 60 days\n- [ ] Update certificate register\n\n**Year:** {{year}} | Run {{run_number}}",
      request_itil_type: "service_request",
      request_priority: "high",
      request_assigned_team_id: sdTeam?.id || null,
      schedule: { frequency: "annual", interval_value: 1, monthly_pattern: "specific_date", monthly_date: 1, run_time: "09:00", skip_on_weekends: false },
    },
    {
      name: "Monthly Active Directory Account Review",
      description: "Monthly review of Active Directory accounts for access hygiene",
      generates: "request",
      is_active: false,
      request_title: "Monthly Active Directory Account Review — {{month_year}}",
      request_description: "Monthly review of Active Directory accounts for access hygiene.\n\n**Tasks:**\n- [ ] Run report of accounts not logged in for 60+ days\n- [ ] Disable any accounts for staff who have left (verify against HR)\n- [ ] Review accounts with elevated privileges\n- [ ] Check service accounts — verify they are still in use\n- [ ] Review group memberships for any anomalies\n- [ ] Document any changes made\n\n**Month:** {{month_year}} | Run {{run_number}}",
      request_itil_type: "service_request",
      request_priority: "medium",
      request_assigned_team_id: sdTeam?.id || null,
      schedule: { frequency: "monthly", interval_value: 1, monthly_pattern: "first_business_day", run_time: "09:00", skip_on_weekends: false },
    },
  ];

  let created = 0;
  for (const t of templates) {
    const { schedule, ...templateData } = t;
    const { data: tmpl, error } = await supabase.from("scheduled_templates").insert({
      ...templateData,
      workspace_id: ws.id,
      submitter_id: submitterId,
      created_by: submitterId,
    }).select("id").single();

    if (error || !tmpl) continue;

    await supabase.from("scheduled_template_schedules").insert({
      template_id: tmpl.id,
      is_active: false,
      starts_at: new Date().toISOString().split("T")[0],
      ...schedule,
    });
    created++;
  }

  return new Response(JSON.stringify({ success: true, created }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
