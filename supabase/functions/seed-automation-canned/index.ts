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

  // Get workspace IDs
  const { data: workspaces } = await supabase.from("workspaces").select("id, slug");
  if (!workspaces) return new Response(JSON.stringify({ error: "No workspaces" }), { status: 500, headers: corsHeaders });

  const ws = (slug: string) => workspaces.find(w => w.slug === slug)?.id;

  // ── Automation Rules ──
  const rules = [
    // IT
    { workspace_id: ws("it"), name: "Auto-assign password resets", trigger_event: "request_created", conditions: [{ field: "service", operator: "is", value: "Password Reset" }], actions: [{ type: "assign_team", config: "Service Desk" }, { type: "set_priority", config: "low" }], sort_order: 1 },
    { workspace_id: ws("it"), name: "Escalate critical incidents", trigger_event: "request_created", conditions: [{ field: "priority", operator: "is", value: "critical" }], actions: [{ type: "assign_team", config: "Infrastructure" }, { type: "add_internal_note", config: "⚠ Critical incident — respond within 30 minutes" }], sort_order: 2 },
    { workspace_id: ws("it"), name: "SLA response breach alert", trigger_event: "sla_response_breached", conditions: [], actions: [{ type: "send_notification", config: "assigned_agent,team_lead" }], sort_order: 3 },
    // HR
    { workspace_id: ws("hr"), name: "Route onboarding to HR Operations", trigger_event: "request_created", conditions: [{ field: "service", operator: "is", value: "New Starter Onboarding Setup" }], actions: [{ type: "assign_team", config: "HR Operations" }], sort_order: 1 },
    { workspace_id: ws("hr"), name: "Acknowledge grievance lodgement", trigger_event: "request_created", conditions: [{ field: "service", operator: "is", value: "Grievance Lodgement" }], actions: [{ type: "add_internal_note", config: "Sensitive matter received — acknowledge within 24 hours per policy" }], sort_order: 2 },
    // Finance
    { workspace_id: ws("finance"), name: "High value POs require approval", trigger_event: "request_created", conditions: [{ field: "service", operator: "is", value: "Purchase Order Request" }], actions: [{ type: "request_approval", config: "Manager Approval" }], sort_order: 1 },
  ];

  for (const rule of rules) {
    if (!rule.workspace_id) continue;
    const { data: existing } = await supabase.from("automation_rules").select("id").eq("workspace_id", rule.workspace_id).eq("name", rule.name).maybeSingle();
    if (!existing) {
      await supabase.from("automation_rules").insert(rule);
    }
  }

  // ── Canned Responses ──
  const responses: { workspace_slug: string; name: string; body: string }[] = [
    // IT
    { workspace_slug: "it", name: "Acknowledgement", body: "<p>Hi {{requester_first_name}},</p><p>Thank you for contacting IT Services. Your request <strong>{{request_number}}</strong> has been received and will be reviewed shortly.</p><p>Regards,<br/>{{agent_name}}</p>" },
    { workspace_slug: "it", name: "Pending Information Needed", body: "<p>Hi {{requester_first_name}},</p><p>We need some additional information to proceed with your request {{request_number}}. Could you please provide the following details?</p><p>[Details needed]</p><p>Regards,<br/>{{agent_name}}</p>" },
    { workspace_slug: "it", name: "Resolution Confirmed", body: "<p>Hi {{requester_first_name}},</p><p>Your request {{request_number}} has been resolved. Please verify that the issue is fixed and let us know if you need further assistance.</p><p>Regards,<br/>{{agent_name}}</p>" },
    { workspace_slug: "it", name: "Scheduled Maintenance Advisory", body: "<p>Hi {{requester_first_name}},</p><p>Please be advised that scheduled maintenance is planned that may affect the service related to your request {{request_number}}. We will update you once the maintenance is complete.</p><p>Regards,<br/>{{agent_name}}</p>" },
    // HR
    { workspace_slug: "hr", name: "Acknowledgement - HR Enquiry", body: "<p>Hi {{requester_first_name}},</p><p>Thank you for your HR enquiry ({{request_number}}). Our team will review and respond within the applicable timeframe.</p><p>Regards,<br/>{{agent_name}}<br/>Human Resources</p>" },
    { workspace_slug: "hr", name: "Additional Information Required", body: "<p>Hi {{requester_first_name}},</p><p>We require additional information regarding your request {{request_number}}. Please provide the following:</p><p>[Details needed]</p><p>Regards,<br/>{{agent_name}}</p>" },
    { workspace_slug: "hr", name: "Matter Under Review", body: "<p>Hi {{requester_first_name}},</p><p>Your matter ({{request_number}}) is currently under review. We will be in touch with an update as soon as possible.</p><p>Regards,<br/>{{agent_name}}</p>" },
    { workspace_slug: "hr", name: "Matter Resolved", body: "<p>Hi {{requester_first_name}},</p><p>Your HR matter ({{request_number}}) has been resolved. If you have any further questions, please don't hesitate to reach out.</p><p>Regards,<br/>{{agent_name}}</p>" },
    // Legal
    { workspace_slug: "legal", name: "Acknowledgement - Legal Request", body: "<p>Hi {{requester_first_name}},</p><p>Your legal request ({{request_number}}) has been received by the Legal team. We will review and assign priority accordingly.</p><p>Regards,<br/>{{agent_name}}<br/>Legal Services</p>" },
    { workspace_slug: "legal", name: "Additional Information Required", body: "<p>Hi {{requester_first_name}},</p><p>We need further information to progress your legal matter ({{request_number}}). Please provide:</p><p>[Details needed]</p><p>Regards,<br/>{{agent_name}}</p>" },
    { workspace_slug: "legal", name: "Matter in Progress", body: "<p>Hi {{requester_first_name}},</p><p>Your legal matter ({{request_number}}) is being actively reviewed. We will update you on progress as appropriate.</p><p>Regards,<br/>{{agent_name}}</p>" },
    // Finance
    { workspace_slug: "finance", name: "Acknowledgement - Finance Enquiry", body: "<p>Hi {{requester_first_name}},</p><p>Your finance enquiry ({{request_number}}) has been received and will be processed by our team.</p><p>Regards,<br/>{{agent_name}}<br/>Finance</p>" },
    { workspace_slug: "finance", name: "Awaiting Approval", body: "<p>Hi {{requester_first_name}},</p><p>Your request {{request_number}} is currently awaiting approval. We will notify you once a decision has been made.</p><p>Regards,<br/>{{agent_name}}</p>" },
    { workspace_slug: "finance", name: "Payment Processed", body: "<p>Hi {{requester_first_name}},</p><p>The payment related to your request {{request_number}} has been processed. Please allow standard processing times for the funds to clear.</p><p>Regards,<br/>{{agent_name}}</p>" },
    // Payroll
    { workspace_slug: "payroll", name: "Acknowledgement - Payroll Enquiry", body: "<p>Hi {{requester_first_name}},</p><p>Your payroll enquiry ({{request_number}}) has been received. Our team will investigate and respond within the current pay period where possible.</p><p>Regards,<br/>{{agent_name}}<br/>Payroll</p>" },
    { workspace_slug: "payroll", name: "Processing This Pay Period", body: "<p>Hi {{requester_first_name}},</p><p>Your request {{request_number}} will be processed in the current pay period. Please check your next pay for the changes.</p><p>Regards,<br/>{{agent_name}}</p>" },
    { workspace_slug: "payroll", name: "Resolved - Please Verify", body: "<p>Hi {{requester_first_name}},</p><p>Your payroll matter ({{request_number}}) has been resolved. Please verify on your next payslip and let us know if there are any further issues.</p><p>Regards,<br/>{{agent_name}}</p>" },
  ];

  for (const r of responses) {
    const wid = ws(r.workspace_slug);
    if (!wid) continue;
    const { data: existing } = await supabase.from("canned_responses").select("id").eq("workspace_id", wid).eq("name", r.name).maybeSingle();
    if (!existing) {
      await supabase.from("canned_responses").insert({ workspace_id: wid, name: r.name, body: r.body });
    }
  }

  return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
