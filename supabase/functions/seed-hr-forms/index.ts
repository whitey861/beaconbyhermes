import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // Find HR workspace
  const { data: hrWs } = await supabase.from("workspaces").select("id").eq("slug", "hr").single();
  if (!hrWs) return new Response(JSON.stringify({ error: "HR workspace not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  const wsId = hrWs.id;

  // Helper to create schema + fields + service
  async function createFormService(
    groupId: string,
    serviceName: string,
    serviceDesc: string,
    schemaName: string,
    fields: Array<{
      label: string; field_key: string; field_type: string; sort_order: number;
      is_required?: boolean; placeholder?: string; help_text?: string;
      options?: any[]; conditional_logic?: any;
    }>,
    extraServiceFields?: Record<string, any>
  ) {
    // Create schema
    const { data: schema } = await supabase.from("form_schemas").insert({
      name: schemaName, workspace_id: wsId, description: `Form for ${serviceName}`,
    }).select("id").single();
    if (!schema) return;

    // Create fields
    for (const f of fields) {
      await supabase.from("form_fields").insert({
        schema_id: schema.id,
        label: f.label,
        field_key: f.field_key,
        field_type: f.field_type,
        sort_order: f.sort_order,
        is_required: f.is_required ?? false,
        placeholder: f.placeholder ?? null,
        help_text: f.help_text ?? null,
        options: f.options ?? [],
        conditional_logic: f.conditional_logic ?? {},
      });
    }

    // Update or create catalogue service with form_schema_id
    const { data: existing } = await supabase.from("catalogue_services")
      .select("id").eq("workspace_id", wsId).eq("group_id", groupId).eq("name", serviceName).maybeSingle();

    if (existing) {
      await supabase.from("catalogue_services").update({ form_schema_id: schema.id, ...extraServiceFields }).eq("id", existing.id);
    } else {
      await supabase.from("catalogue_services").insert({
        workspace_id: wsId, group_id: groupId, name: serviceName,
        short_description: serviceDesc, form_schema_id: schema.id,
        is_active: true, is_visible_to_staff: true, ...extraServiceFields,
      });
    }
  }

  // Get or create catalogue groups
  async function getOrCreateGroup(name: string, icon: string, colour: string, sortOrder: number) {
    const { data: existing } = await supabase.from("catalogue_groups")
      .select("id").eq("workspace_id", wsId).eq("name", name).maybeSingle();
    if (existing) return existing.id;
    const { data } = await supabase.from("catalogue_groups").insert({
      workspace_id: wsId, name, icon, colour, sort_order: sortOrder, is_active: true,
    }).select("id").single();
    return data!.id;
  }

  const onboardingGroupId = await getOrCreateGroup("Onboarding & Offboarding", "👋", "#10B981", 1);
  const flexGroupId = await getOrCreateGroup("Work Arrangements", "🏠", "#6366F1", 2);
  const leaveGroupId = await getOrCreateGroup("Leave & Entitlements", "🌴", "#F59E0B", 3);
  const trainingGroupId = await getOrCreateGroup("Learning & Development", "📚", "#3B82F6", 4);
  const grievanceGroupId = await getOrCreateGroup("Workplace Relations", "⚖️", "#EF4444", 5);

  // 1. New Starter Onboarding Setup
  await createFormService(onboardingGroupId, "New Starter Onboarding Setup",
    "Set up a new employee with IT, building access, payroll and more",
    "HR - New Starter Onboarding", [
      { label: "Start Date", field_key: "start_date", field_type: "date", sort_order: 1, is_required: true },
      { label: "Position Title", field_key: "position_title", field_type: "text", sort_order: 2, is_required: true },
      { label: "Employment Type", field_key: "employment_type", field_type: "select", sort_order: 3, is_required: true,
        options: [
          { label: "Permanent Full Time", value: "permanent_ft" },
          { label: "Permanent Part Time", value: "permanent_pt" },
          { label: "Fixed Term", value: "fixed_term" },
          { label: "Casual", value: "casual" },
        ]},
      { label: "Manager Name", field_key: "manager_name", field_type: "text", sort_order: 4, is_required: true, help_text: "Name of direct manager" },
      { label: "Department", field_key: "department", field_type: "text", sort_order: 5, is_required: true },
      { label: "Location", field_key: "location", field_type: "text", sort_order: 6, is_required: true },
      { label: "IT Equipment Required", field_key: "it_equipment", field_type: "textarea", sort_order: 7, placeholder: "e.g. Laptop, Desktop, Mobile Phone, IP Phone, Printer Access" },
      { label: "Software Access Required", field_key: "software_access", field_type: "textarea", sort_order: 8, placeholder: "List required applications" },
      { label: "Building Access Required", field_key: "building_access", field_type: "textarea", sort_order: 9, placeholder: "e.g. Main Building, Depot, Airport" },
      { label: "Vehicle Access Required", field_key: "vehicle_access", field_type: "checkbox", sort_order: 10, placeholder: "Yes, vehicle access required" },
      { label: "Payroll Setup Required", field_key: "payroll_setup", field_type: "checkbox", sort_order: 11, is_required: true, placeholder: "Yes" },
      { label: "Additional Notes", field_key: "additional_notes", field_type: "textarea", sort_order: 12 },
    ]);

  // 2. Flexible Work Request
  await createFormService(flexGroupId, "Flexible Work Request",
    "Apply for a flexible or remote work arrangement",
    "HR - Flexible Work", [
      { label: "Type of Arrangement", field_key: "arrangement_type", field_type: "select", sort_order: 1, is_required: true,
        options: [
          { label: "Part-time", value: "part_time" },
          { label: "Remote work", value: "remote_work" },
          { label: "Changed hours", value: "changed_hours" },
          { label: "Compressed week", value: "compressed_week" },
          { label: "Job share", value: "job_share" },
        ]},
      { label: "Proposed Start Date", field_key: "proposed_start", field_type: "date", sort_order: 2, is_required: true },
      { label: "Proposed Arrangement Details", field_key: "arrangement_details", field_type: "textarea", sort_order: 3, is_required: true, placeholder: "Describe the proposed working arrangement" },
      { label: "Duration", field_key: "duration", field_type: "select", sort_order: 4, is_required: true,
        options: [
          { label: "Permanent", value: "permanent" },
          { label: "Fixed term - specify end date", value: "fixed_term" },
          { label: "Trial period", value: "trial" },
        ]},
      { label: "End Date (if fixed term)", field_key: "end_date", field_type: "date", sort_order: 5, conditional_logic: { depends_on: "duration", equals: "fixed_term" } },
      { label: "Business Justification", field_key: "business_justification", field_type: "textarea", sort_order: 6, placeholder: "How will this arrangement work for your team?" },
    ]);

  // 3. Leave Query
  await createFormService(leaveGroupId, "Leave Query",
    "Ask about leave balances, policies, or applications",
    "HR - Leave Query", [
      { label: "Leave Type", field_key: "leave_type", field_type: "select", sort_order: 1, is_required: true,
        options: [
          { label: "Annual Leave", value: "annual" },
          { label: "Personal Leave", value: "personal" },
          { label: "Long Service Leave", value: "long_service" },
          { label: "Parental Leave", value: "parental" },
          { label: "Other", value: "other" },
        ]},
      { label: "Query Type", field_key: "query_type", field_type: "select", sort_order: 2, is_required: true,
        options: [
          { label: "Balance enquiry", value: "balance" },
          { label: "Policy clarification", value: "policy" },
          { label: "Application query", value: "application" },
          { label: "Other", value: "other" },
        ]},
      { label: "Date Range Start", field_key: "date_range_start", field_type: "date", sort_order: 3 },
      { label: "Date Range End", field_key: "date_range_end", field_type: "date", sort_order: 4 },
    ]);

  // 4. Training Request
  await createFormService(trainingGroupId, "Training Request",
    "Request approval for a course or training program",
    "HR - Training Request", [
      { label: "Course / Training Name", field_key: "course_name", field_type: "text", sort_order: 1, is_required: true },
      { label: "Provider", field_key: "provider", field_type: "text", sort_order: 2 },
      { label: "Cost ($)", field_key: "cost", field_type: "number", sort_order: 3 },
      { label: "Date(s)", field_key: "training_dates", field_type: "textarea", sort_order: 4, placeholder: "Enter training dates" },
      { label: "Business Relevance", field_key: "business_relevance", field_type: "textarea", sort_order: 5, is_required: true, placeholder: "How does this training benefit your role and the organisation?" },
      { label: "Funding Source", field_key: "funding_source", field_type: "select", sort_order: 6,
        options: [
          { label: "Department budget", value: "department" },
          { label: "L&D budget", value: "lnd" },
          { label: "External funding", value: "external" },
          { label: "Self-funded", value: "self" },
        ]},
    ]);

  // 5. Grievance Lodgement (auto-marks sensitive)
  await createFormService(grievanceGroupId, "Grievance Lodgement",
    "Lodge a formal workplace grievance (handled confidentially)",
    "HR - Grievance Lodgement", [
      { label: "Nature of Grievance", field_key: "grievance_nature", field_type: "select", sort_order: 1, is_required: true,
        options: [
          { label: "Workplace behaviour", value: "behaviour" },
          { label: "Discrimination", value: "discrimination" },
          { label: "Harassment", value: "harassment" },
          { label: "Bullying", value: "bullying" },
          { label: "Other", value: "other" },
        ]},
      { label: "Parties Involved", field_key: "parties_involved", field_type: "textarea", sort_order: 2, is_required: true, placeholder: "Names and roles of parties involved" },
      { label: "Date of Incident(s)", field_key: "incident_date", field_type: "date", sort_order: 3, is_required: true },
      { label: "Has this been informally raised?", field_key: "informally_raised", field_type: "select", sort_order: 4, is_required: true,
        options: [
          { label: "Yes", value: "yes" },
          { label: "No", value: "no" },
        ]},
      { label: "Preferred Resolution", field_key: "preferred_resolution", field_type: "textarea", sort_order: 5, placeholder: "What outcome would you like to see?" },
    ]);

  return new Response(JSON.stringify({ success: true, message: "HR form schemas seeded successfully" }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
