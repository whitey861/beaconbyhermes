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

  async function seedWorkspace(slug: string) {
    const { data: ws } = await supabase.from("workspaces").select("id").eq("slug", slug).single();
    if (!ws) return { slug, error: "Workspace not found" };
    const wsId = ws.id;

    async function getOrCreateGroup(name: string, icon: string, colour: string, sortOrder: number) {
      const { data: existing } = await supabase.from("catalogue_groups")
        .select("id").eq("workspace_id", wsId).eq("name", name).maybeSingle();
      if (existing) return existing.id;
      const { data } = await supabase.from("catalogue_groups").insert({
        workspace_id: wsId, name, icon, colour, sort_order: sortOrder, is_active: true,
      }).select("id").single();
      return data!.id;
    }

    async function createFormService(
      groupId: string, serviceName: string, serviceDesc: string, schemaName: string,
      fields: Array<{
        label: string; field_key: string; field_type: string; sort_order: number;
        is_required?: boolean; placeholder?: string; help_text?: string;
        options?: any[]; conditional_logic?: any;
      }>,
      extraServiceFields?: Record<string, any>
    ) {
      const { data: schema } = await supabase.from("form_schemas").insert({
        name: schemaName, workspace_id: wsId, description: `Form for ${serviceName}`,
      }).select("id").single();
      if (!schema) return;

      for (const f of fields) {
        await supabase.from("form_fields").insert({
          schema_id: schema.id, label: f.label, field_key: f.field_key,
          field_type: f.field_type, sort_order: f.sort_order,
          is_required: f.is_required ?? false, placeholder: f.placeholder ?? null,
          help_text: f.help_text ?? null, options: f.options ?? [],
          conditional_logic: f.conditional_logic ?? {},
        });
      }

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

    return { wsId, getOrCreateGroup, createFormService };
  }

  // ========== LEGAL ==========
  const legal = await seedWorkspace("legal");
  if ("error" in legal) {
    // skip
  } else {
    const { getOrCreateGroup, createFormService } = legal;
    const contractsGroup = await getOrCreateGroup("Contracts", "📝", "#6366F1", 1);
    const foiGroup = await getOrCreateGroup("FOI / GIPA", "📋", "#F59E0B", 2);
    const adviceGroup = await getOrCreateGroup("Legal Advice", "⚖️", "#3B82F6", 3);

    await createFormService(contractsGroup, "Contract Review Request",
      "Submit a contract for legal review and advice",
      "Legal - Contract Review", [
        { label: "Contract Type", field_key: "contract_type", field_type: "select", sort_order: 1, is_required: true,
          options: [
            { label: "Services Agreement", value: "services_agreement" },
            { label: "Licence Agreement", value: "licence_agreement" },
            { label: "MOU", value: "mou" },
            { label: "Deed", value: "deed" },
            { label: "Sponsorship", value: "sponsorship" },
            { label: "Grant", value: "grant" },
            { label: "Other", value: "other" },
          ]},
        { label: "Other Party Name", field_key: "other_party", field_type: "text", sort_order: 2, is_required: true },
        { label: "Contract Value ($AUD)", field_key: "contract_value", field_type: "number", sort_order: 3 },
        { label: "Contract Term", field_key: "contract_term", field_type: "text", sort_order: 4, placeholder: "e.g. 2 years + 1 year option" },
        { label: "Proposed Start Date", field_key: "proposed_start", field_type: "date", sort_order: 5, is_required: true },
        { label: "Brief Description of Purpose", field_key: "purpose", field_type: "textarea", sort_order: 6, is_required: true },
        { label: "Is this a renewal?", field_key: "is_renewal", field_type: "select", sort_order: 7,
          options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }] },
        { label: "Are there any deadlines?", field_key: "has_deadline", field_type: "select", sort_order: 8,
          options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }] },
        { label: "Deadline Date", field_key: "deadline_date", field_type: "date", sort_order: 9,
          conditional_logic: { depends_on: "has_deadline", equals: "yes" } },
        { label: "Please attach the contract draft below", field_key: "attach_info", field_type: "info_text", sort_order: 10 },
      ]);

    await createFormService(foiGroup, "FOI / GIPA Request",
      "Process a Freedom of Information or GIPA application",
      "Legal - FOI GIPA", [
        { label: "Applicant Name", field_key: "applicant_name", field_type: "text", sort_order: 1, is_required: true,
          help_text: "This may not be the logged-in user" },
        { label: "Applicant Contact", field_key: "applicant_contact", field_type: "text", sort_order: 2 },
        { label: "Documents / Information Requested", field_key: "info_requested", field_type: "textarea", sort_order: 3, is_required: true },
        { label: "Date Received by Council", field_key: "date_received", field_type: "date", sort_order: 4, is_required: true },
        { label: "Statutory Deadline", field_key: "statutory_deadline", field_type: "date", sort_order: 5, is_required: true,
          help_text: "GIPA = 20 business days from receipt" },
        { label: "Application Fee Received", field_key: "fee_received", field_type: "checkbox", sort_order: 6 },
        { label: "Processing Charge Estimate ($)", field_key: "processing_charge", field_type: "number", sort_order: 7 },
      ]);

    await createFormService(adviceGroup, "Legal Advice Request",
      "Request legal advice on a specific matter",
      "Legal - Advice Request", [
        { label: "Area of Law", field_key: "area_of_law", field_type: "select", sort_order: 1, is_required: true,
          options: [
            { label: "Contract", value: "contract" },
            { label: "Employment", value: "employment" },
            { label: "Planning", value: "planning" },
            { label: "Environmental", value: "environmental" },
            { label: "Local Government Act", value: "local_govt" },
            { label: "Privacy", value: "privacy" },
            { label: "Other", value: "other" },
          ]},
        { label: "Matter Summary", field_key: "matter_summary", field_type: "textarea", sort_order: 2, is_required: true },
        { label: "Is this time-sensitive?", field_key: "time_sensitive", field_type: "select", sort_order: 3,
          options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }] },
        { label: "Required By Date", field_key: "required_by", field_type: "date", sort_order: 4,
          conditional_logic: { depends_on: "time_sensitive", equals: "yes" } },
        { label: "Related Contract / Matter Reference", field_key: "related_matter_ref", field_type: "text", sort_order: 5 },
      ]);
  }

  // ========== FINANCE ==========
  const finance = await seedWorkspace("finance");
  if ("error" in finance) {
    // skip
  } else {
    const { getOrCreateGroup, createFormService } = finance;
    const procurementGroup = await getOrCreateGroup("Procurement", "🛒", "#10B981", 1);
    const vendorGroup = await getOrCreateGroup("Vendor Management", "🏢", "#6366F1", 2);
    const budgetGroup = await getOrCreateGroup("Budget & Reporting", "📊", "#F59E0B", 3);

    await createFormService(procurementGroup, "Purchase Order Request",
      "Request a purchase order for goods or services",
      "Finance - Purchase Order", [
        { label: "Supplier Name", field_key: "supplier_name", field_type: "text", sort_order: 1, is_required: true },
        { label: "Goods / Services Description", field_key: "goods_description", field_type: "textarea", sort_order: 2, is_required: true },
        { label: "Estimated Cost ($)", field_key: "estimated_cost", field_type: "number", sort_order: 3, is_required: true },
        { label: "GST Applicable", field_key: "gst_applicable", field_type: "checkbox", sort_order: 4 },
        { label: "Cost Centre / Account Code", field_key: "cost_centre", field_type: "text", sort_order: 5, is_required: true },
        { label: "Delivery Required By", field_key: "delivery_date", field_type: "date", sort_order: 6 },
        { label: "Have three quotes been obtained?", field_key: "three_quotes", field_type: "select", sort_order: 7,
          options: [
            { label: "Yes", value: "yes" },
            { label: "No", value: "no" },
            { label: "Not required — under threshold", value: "not_required" },
          ]},
        { label: "Please attach quotes below", field_key: "quote_info", field_type: "info_text", sort_order: 8 },
        { label: "Budget Confirmed Available", field_key: "budget_confirmed", field_type: "checkbox", sort_order: 9, is_required: true },
        { label: "Budget Owner Confirmation Name", field_key: "budget_owner", field_type: "text", sort_order: 10, is_required: true },
      ]);

    await createFormService(vendorGroup, "Vendor / Supplier Setup",
      "Request setup of a new vendor or supplier in the system",
      "Finance - Vendor Setup", [
        { label: "Supplier / Vendor Name", field_key: "vendor_name", field_type: "text", sort_order: 1, is_required: true },
        { label: "ABN", field_key: "abn", field_type: "text", sort_order: 2, is_required: true },
        { label: "Contact Name", field_key: "contact_name", field_type: "text", sort_order: 3 },
        { label: "Contact Email", field_key: "contact_email", field_type: "text", sort_order: 4 },
        { label: "Contact Phone", field_key: "contact_phone", field_type: "text", sort_order: 5 },
        { label: "Bank Account Details Required", field_key: "bank_details_needed", field_type: "checkbox", sort_order: 6,
          help_text: "Do not enter bank details here — Finance will contact vendor directly" },
        { label: "Is this a pre-approved panel supplier?", field_key: "panel_supplier", field_type: "select", sort_order: 7,
          options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }] },
      ]);

    await createFormService(budgetGroup, "Budget Transfer Request",
      "Request a transfer of budget between cost centres",
      "Finance - Budget Transfer", [
        { label: "From Cost Centre", field_key: "from_cost_centre", field_type: "text", sort_order: 1, is_required: true },
        { label: "To Cost Centre", field_key: "to_cost_centre", field_type: "text", sort_order: 2, is_required: true },
        { label: "Amount ($)", field_key: "amount", field_type: "number", sort_order: 3, is_required: true },
        { label: "Reason for Transfer", field_key: "reason", field_type: "textarea", sort_order: 4, is_required: true },
        { label: "Approved by Budget Owner", field_key: "budget_owner_approved", field_type: "checkbox", sort_order: 5, is_required: true },
      ]);
  }

  // ========== PAYROLL ==========
  const payroll = await seedWorkspace("payroll");
  if ("error" in payroll) {
    // skip
  } else {
    const { getOrCreateGroup, createFormService } = payroll;
    const payGroup = await getOrCreateGroup("Pay Enquiries", "💰", "#10B981", 1);
    const bankGroup = await getOrCreateGroup("Banking & Tax", "🏦", "#3B82F6", 2);

    await createFormService(payGroup, "Pay Enquiry",
      "Ask about pay amounts, allowances, overtime, or deductions",
      "Payroll - Pay Enquiry", [
        { label: "Pay Period Concerned", field_key: "pay_period", field_type: "date", sort_order: 1, is_required: true },
        { label: "Nature of Enquiry", field_key: "enquiry_nature", field_type: "select", sort_order: 2, is_required: true,
          options: [
            { label: "Incorrect amount", value: "incorrect_amount" },
            { label: "Missing payment", value: "missing_payment" },
            { label: "Allowance query", value: "allowance" },
            { label: "Overtime query", value: "overtime" },
            { label: "Leave deduction query", value: "leave_deduction" },
            { label: "Other", value: "other" },
          ]},
        { label: "Details", field_key: "details", field_type: "textarea", sort_order: 3, is_required: true },
        { label: "Preferred Response Method", field_key: "response_method", field_type: "select", sort_order: 4,
          options: [{ label: "Email", value: "email" }, { label: "Phone call", value: "phone" }] },
      ]);

    await createFormService(bankGroup, "Bank Account Change",
      "Update your bank account details for pay",
      "Payroll - Bank Account Change", [
        { label: "⚠️ Do not enter sensitive financial details in the description field. Payroll will contact you directly to collect these details securely.", field_key: "security_notice", field_type: "info_text", sort_order: 0 },
        { label: "New Bank Name", field_key: "bank_name", field_type: "text", sort_order: 1, is_required: true },
        { label: "New BSB", field_key: "bsb", field_type: "text", sort_order: 2, is_required: true },
        { label: "New Account Number", field_key: "account_number", field_type: "text", sort_order: 3, is_required: true,
          help_text: "Your details will be handled securely and not stored in this form after processing" },
        { label: "Effective From Pay Period", field_key: "effective_from", field_type: "date", sort_order: 4, is_required: true },
        { label: "Supporting ID Verified", field_key: "id_verified", field_type: "checkbox", sort_order: 5, is_required: true },
      ]);

    await createFormService(bankGroup, "TFN / Super Fund Change",
      "Update your TFN or superannuation fund details",
      "Payroll - TFN Super Change", [
        { label: "⚠️ Do not enter sensitive financial details in the description field. Payroll will contact you directly to collect these details securely.", field_key: "security_notice", field_type: "info_text", sort_order: 0 },
        { label: "Change Type", field_key: "change_type", field_type: "select", sort_order: 1, is_required: true,
          options: [
            { label: "TFN update", value: "tfn" },
            { label: "Superannuation fund change", value: "super_fund" },
            { label: "Contribution rate change", value: "contribution_rate" },
          ]},
        { label: "New TFN", field_key: "new_tfn", field_type: "text", sort_order: 2,
          help_text: "Handle securely", conditional_logic: { depends_on: "change_type", equals: "tfn" } },
        { label: "New Super Fund Name", field_key: "super_fund_name", field_type: "text", sort_order: 3,
          conditional_logic: { depends_on: "change_type", equals: "super_fund" } },
        { label: "New Super Fund USI", field_key: "super_usi", field_type: "text", sort_order: 4,
          conditional_logic: { depends_on: "change_type", equals: "super_fund" } },
        { label: "New Member Number", field_key: "member_number", field_type: "text", sort_order: 5,
          conditional_logic: { depends_on: "change_type", equals: "super_fund" } },
        { label: "Effective Date", field_key: "effective_date", field_type: "date", sort_order: 6, is_required: true },
      ]);
  }

  return new Response(JSON.stringify({ success: true, message: "Legal, Finance, and Payroll forms seeded" }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
