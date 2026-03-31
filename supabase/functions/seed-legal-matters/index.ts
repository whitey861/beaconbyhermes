import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  const WORKSPACE_ID = "dce3d500-247b-48e4-bcea-6517fd08a917";
  const AGENT_ID = "249b135b-b2eb-4a37-acf3-518a89329bd3"; // Alice Admin
  const STAFF_ID = "d3baa28a-f431-4f25-9c32-54c78a6b5df4"; // Sam Staff
  const DEPT_ENGINEERING = "405c441c-95a2-4457-9dcf-5fb1a622d0f6";
  const DEPT_CORPORATE = "52298e69-166e-41df-be2f-e8ac5f407aab";
  const DEPT_COMMUNITY = "81dde1f9-2ef5-4a99-87c7-dd47b92812ab";
  const DEPT_EXECUTIVE = "85977cf3-582c-4dd8-a25b-a0ef2e4b68c9";
  const DEPT_AIRPORT = "0a8478d6-e53b-45e2-a536-587c37c748c9";

  const matters = [
    {
      matter_number: "LGL-2026-0001",
      title: "Smith & Partners Road Easement Dispute",
      description: "Dispute regarding a road easement over Lot 42 DP 1234567 at Ocean Drive, Port Macquarie. The adjacent property owner (Smith & Partners Pty Ltd) is claiming historical access rights over Council land. Survey evidence and historical title searches are required. External counsel engaged for litigation advice.",
      matter_type: "litigation",
      status: "active",
      priority: "high",
      origin: "manual",
      requesting_department_id: DEPT_ENGINEERING,
      requesting_contact_id: STAFF_ID,
      received_date: "2026-01-15",
      target_completion_date: "2026-06-30",
      statutory_deadline: null,
      statutory_deadline_type: null,
      is_confidential: true,
      is_privileged: true,
      external_counsel_engaged: true,
      external_counsel_name: "Margaret Chen",
      external_counsel_firm: "Sparke Helmore Lawyers",
      estimated_cost: 45000,
      actual_cost: 18500,
      tags: ["property", "easement", "litigation"],
    },
    {
      matter_number: "LGL-2026-0002",
      title: "GIPA Application — Development Assessment Records",
      description: "Formal GIPA application received from journalist (Daily Telegraph) requesting all development assessment records for the Town Centre Masterplan precinct from 2020–2026. Approximately 2,400 documents identified. Third party consultation required for 14 documents containing commercial-in-confidence information. Statutory deadline applies.",
      matter_type: "foi_gipa",
      status: "active",
      priority: "critical",
      origin: "beacon_request",
      requesting_department_id: DEPT_CORPORATE,
      requesting_contact_id: STAFF_ID,
      received_date: "2026-03-10",
      target_completion_date: "2026-04-08",
      statutory_deadline: "2026-04-08",
      statutory_deadline_type: "GIPA 20 business days",
      is_confidential: false,
      is_privileged: false,
      estimated_cost: 2500,
      actual_cost: 1200,
      tags: ["gipa", "media", "development"],
    },
    {
      matter_number: "LGL-2026-0003",
      title: "Airport Terminal Lease — Qantas Regional",
      description: "Negotiation of a new 10-year lease for Qantas Regional terminal operations at Port Macquarie Airport. Current lease expires 30 June 2026. Key issues include rent review mechanism, maintenance obligations, and sub-licensing rights for ground handling services. Draft lease prepared and under review by Qantas legal team.",
      matter_type: "contract",
      status: "under_review",
      priority: "high",
      origin: "manual",
      requesting_department_id: DEPT_AIRPORT,
      requesting_contact_id: STAFF_ID,
      received_date: "2025-11-20",
      target_completion_date: "2026-05-31",
      is_confidential: true,
      is_privileged: false,
      estimated_cost: 15000,
      actual_cost: 12000,
      external_counsel_engaged: false,
      tags: ["airport", "lease", "commercial"],
    },
    {
      matter_number: "LGL-2026-0004",
      title: "Workplace Investigation — Bullying Complaint WHS-2026-019",
      description: "Formal workplace investigation into bullying allegations made by an employee in the Community & Recreation directorate. Investigation being conducted under the Workplace Behaviour Policy. Two complainants, one respondent. Interview phase complete, draft report under preparation. All documentation marked legally privileged.",
      matter_type: "employment",
      status: "active",
      priority: "high",
      origin: "beacon_request",
      requesting_department_id: DEPT_COMMUNITY,
      requesting_contact_id: STAFF_ID,
      received_date: "2026-02-05",
      target_completion_date: "2026-04-15",
      is_confidential: true,
      is_privileged: true,
      estimated_cost: 8000,
      actual_cost: 5500,
      external_counsel_engaged: false,
      tags: ["employment", "investigation", "whs"],
    },
    {
      matter_number: "LGL-2026-0005",
      title: "Council Code of Conduct Review & Update",
      description: "Comprehensive review and update of the PMHC Code of Conduct to align with the November 2025 amendments to the Local Government Act 1993 and the updated Model Code of Conduct for Local Councils. Includes drafting revised provisions, staff consultation period, and Council adoption process.",
      matter_type: "governance",
      status: "closed",
      priority: "medium",
      origin: "manual",
      requesting_department_id: DEPT_EXECUTIVE,
      requesting_contact_id: STAFF_ID,
      received_date: "2025-09-01",
      target_completion_date: "2026-02-28",
      actual_completion_date: "2026-02-20",
      is_confidential: false,
      is_privileged: false,
      estimated_cost: 5000,
      actual_cost: 4200,
      outcome: "advice_provided",
      outcome_summary: "Revised Code of Conduct adopted by Council resolution on 20 February 2026. Training rollout commenced 1 March 2026.",
      tags: ["governance", "policy", "compliance"],
    },
    {
      matter_number: "LGL-2026-0006",
      title: "Insurance Claim — Stormwater Damage 14 Hastings River Drive",
      description: "Property damage claim from resident at 14 Hastings River Drive alleging Council stormwater infrastructure failure caused flooding to ground floor of dwelling on 18 January 2026. Estimated claim value $85,000. Site inspection completed, engineering report obtained. Insurer (Statewide Mutual) notified and managing defence.",
      matter_type: "insurance",
      status: "intake",
      priority: "medium",
      origin: "manual",
      requesting_department_id: DEPT_ENGINEERING,
      requesting_contact_id: STAFF_ID,
      received_date: "2026-03-25",
      target_completion_date: "2026-07-30",
      is_confidential: true,
      is_privileged: true,
      estimated_cost: 3000,
      external_counsel_engaged: false,
      tags: ["insurance", "property-damage", "stormwater"],
    },
  ];

  const results: string[] = [];

  for (const m of matters) {
    // Skip if already exists
    const { data: existing } = await supabase
      .from("legal_matters")
      .select("id, matter_number")
      .eq("matter_number", m.matter_number)
      .maybeSingle();

    if (existing) {
      results.push(`SKIPPED ${m.matter_number} (already exists)`);
      continue;
    }

    const { data: matter, error } = await supabase
      .from("legal_matters")
      .insert({
        workspace_id: WORKSPACE_ID,
        assigned_to_id: AGENT_ID,
        created_by: AGENT_ID,
        ...m,
      })
      .select("id, matter_number")
      .single();

    if (error) {
      results.push(`ERROR ${m.matter_number}: ${error.message}`);
      continue;
    }

    results.push(`Created ${matter.matter_number}`);

    // Add email routing
    await supabase.from("legal_email_routing").insert({
      matter_id: matter.id,
      subject_pattern: m.matter_number,
    });

    // Add access for the agent
    await supabase.from("legal_matter_access").insert({
      matter_id: matter.id,
      profile_id: AGENT_ID,
      access_type: "legal_officer",
      can_view_documents: true,
      can_add_notes: true,
      can_view_privileged: true,
      granted_by: AGENT_ID,
    });

    // Add department contact access
    if (m.requesting_contact_id) {
      await supabase.from("legal_matter_access").insert({
        matter_id: matter.id,
        profile_id: m.requesting_contact_id,
        access_type: "department",
        can_view_documents: true,
        can_add_notes: true,
        can_view_privileged: false,
        granted_by: AGENT_ID,
      });
    }

    // Add parties
    const partiesByMatter: Record<string, any[]> = {
      "LGL-2026-0001": [
        { party_role: "opposing_party", name: "James Smith", organisation: "Smith & Partners Pty Ltd", email: "jsmith@smithpartners.com.au", phone: "0412 345 678", notes: "Director and primary contact" },
        { party_role: "external_counsel", name: "Margaret Chen", organisation: "Sparke Helmore Lawyers", email: "margaret.chen@sparke.com.au", phone: "02 4924 7200", notes: "Partner — property litigation" },
        { party_role: "witness", name: "David Nguyen", organisation: "PMHC Engineering", email: "d.nguyen@pmhc.nsw.gov.au", notes: "Council surveyor — conducted boundary survey Dec 2025" },
      ],
      "LGL-2026-0002": [
        { party_role: "applicant", name: "Sarah Williams", organisation: "The Daily Telegraph", email: "s.williams@dailytelegraph.com.au", notes: "Journalist — GIPA applicant" },
        { party_role: "third_party", name: "Meridian Property Group", organisation: "Meridian Property Group Pty Ltd", email: "legal@meridianpg.com.au", notes: "Third party consultation — commercial-in-confidence docs" },
      ],
      "LGL-2026-0003": [
        { party_role: "counterparty", name: "Qantas Legal — Regional Division", organisation: "Qantas Airways Ltd", email: "regional.legal@qantas.com.au", phone: "02 9691 3636", notes: "In-house counsel handling lease negotiation" },
        { party_role: "stakeholder", name: "Tony Morrison", organisation: "PMHC Airport Operations", email: "t.morrison@pmhc.nsw.gov.au", notes: "Airport Manager" },
      ],
      "LGL-2026-0004": [
        { party_role: "complainant", name: "[Name withheld — privileged]", notes: "Two complainants — details in privileged file" },
        { party_role: "respondent", name: "[Name withheld — privileged]", notes: "Details in privileged investigation file" },
      ],
      "LGL-2026-0005": [
        { party_role: "stakeholder", name: "Office of Local Government NSW", organisation: "Dept of Planning & Environment", notes: "Regulatory body — issued model code amendments" },
      ],
      "LGL-2026-0006": [
        { party_role: "claimant", name: "Robert & Helen Fraser", email: "r.fraser@bigpond.com", phone: "0265 831 492", notes: "Property owners — 14 Hastings River Drive" },
        { party_role: "insurer", name: "Statewide Mutual", organisation: "Statewide Mutual (JLT)", email: "claims@statewidemutual.com.au", phone: "02 9320 2360", notes: "Council insurer — claim ref SM-2026-04821" },
      ],
    };

    const parties = partiesByMatter[m.matter_number] || [];
    for (const p of parties) {
      await supabase.from("legal_matter_parties").insert({ matter_id: matter.id, ...p });
    }

    // Add notes
    const notesByMatter: Record<string, any[]> = {
      "LGL-2026-0001": [
        { body: "Initial instructions received from Engineering. Property dispute involves Lot 42 DP 1234567. Historical easement claimed over Council road reserve.", note_type: "general", is_internal: true },
        { body: "Engaged Sparke Helmore (Margaret Chen) for litigation advice. Initial conference held 22 Jan. Counsel advises strong prospects for Council if survey confirms boundaries.", note_type: "privileged", is_internal: true },
        { body: "Survey report received from David Nguyen confirming Council boundary. Forwarded to external counsel for review.", note_type: "general", is_internal: true },
        { body: "Letter of demand sent to Smith & Partners via Sparke Helmore. 21-day response period.", note_type: "general", is_internal: false },
      ],
      "LGL-2026-0002": [
        { body: "GIPA application received. Validity confirmed. 20 business day clock starts 11 March 2026. Deadline: 8 April 2026.", note_type: "system", is_internal: true },
        { body: "Document search completed — 2,412 documents identified across TRIM, SharePoint, and email archives. 14 documents flagged for third party consultation (commercial-in-confidence).", note_type: "general", is_internal: true },
        { body: "Third party consultation letters sent to Meridian Property Group (3 docs) and two other developers. 14-day response period.", note_type: "general", is_internal: true },
      ],
      "LGL-2026-0003": [
        { body: "Existing lease terms reviewed. Key issues identified: rent review mechanism, maintenance obligations, sub-licensing.", note_type: "general", is_internal: true },
        { body: "Draft lease prepared based on standard LG NSW commercial lease template with PMHC-specific amendments.", note_type: "general", is_internal: true },
        { body: "Draft sent to Qantas legal 15 Feb. Comments received 10 March — 23 mark-ups, mostly around maintenance schedule and force majeure.", note_type: "general", is_internal: false },
        { body: "Revised draft incorporating acceptable Qantas amendments prepared. Awaiting GM approval before sending back.", note_type: "general", is_internal: true },
      ],
      "LGL-2026-0004": [
        { body: "Investigation commenced under Workplace Behaviour Policy s.4.3. Preliminary assessment completed.", note_type: "privileged", is_internal: true },
        { body: "Complainant interviews completed (2 sessions). Respondent interview completed. Three corroborating witness interviews completed.", note_type: "privileged", is_internal: true },
        { body: "Draft investigation report under preparation. Target completion mid-April.", note_type: "privileged", is_internal: true },
      ],
      "LGL-2026-0005": [
        { body: "Review commenced of LG Act amendments (Nov 2025) and updated Model Code of Conduct.", note_type: "general", is_internal: true },
        { body: "Draft revised Code circulated to directors for comment. 2-week feedback period.", note_type: "general", is_internal: false },
        { body: "All feedback incorporated. Final draft prepared for Council meeting agenda.", note_type: "general", is_internal: true },
        { body: "Code of Conduct adopted by Council resolution. Training materials prepared and rollout commenced 1 March 2026.", note_type: "system", is_internal: true },
      ],
      "LGL-2026-0006": [
        { body: "Claim notification received via post. Property at 14 Hastings River Drive. Alleged stormwater damage to ground floor during storm event 18 Jan 2026.", note_type: "general", is_internal: true },
        { body: "Site inspection conducted 28 March with Engineering. Stormwater infrastructure appears to have been overwhelmed during 1-in-100 year event.", note_type: "general", is_internal: true },
      ],
    };

    const notes = notesByMatter[m.matter_number] || [];
    for (const n of notes) {
      await supabase.from("legal_matter_notes").insert({
        matter_id: matter.id,
        author_id: AGENT_ID,
        ...n,
      });
    }

    // Add milestones
    const milestonesByMatter: Record<string, any[]> = {
      "LGL-2026-0001": [
        { title: "External counsel engaged", due_date: "2026-01-22", completed_date: "2026-01-22" },
        { title: "Boundary survey completed", due_date: "2026-02-15", completed_date: "2026-02-10" },
        { title: "Letter of demand sent", due_date: "2026-03-01", completed_date: "2026-03-01" },
        { title: "Response deadline (21 days)", due_date: "2026-03-22" },
        { title: "Mediation (if required)", due_date: "2026-05-15" },
      ],
      "LGL-2026-0002": [
        { title: "Validity assessment", due_date: "2026-03-12", completed_date: "2026-03-11" },
        { title: "Document search complete", due_date: "2026-03-20", completed_date: "2026-03-18" },
        { title: "Third party consultation sent", due_date: "2026-03-21", completed_date: "2026-03-21" },
        { title: "Third party responses due", due_date: "2026-04-04", is_statutory: true },
        { title: "GIPA decision deadline", due_date: "2026-04-08", is_statutory: true },
      ],
      "LGL-2026-0003": [
        { title: "Existing lease reviewed", due_date: "2025-12-15", completed_date: "2025-12-10" },
        { title: "Draft lease prepared", due_date: "2026-01-31", completed_date: "2026-02-05" },
        { title: "Qantas comments received", due_date: "2026-03-15", completed_date: "2026-03-10" },
        { title: "GM approval of revised draft", due_date: "2026-04-15" },
        { title: "Execution target", due_date: "2026-05-31" },
      ],
      "LGL-2026-0004": [
        { title: "Preliminary assessment", due_date: "2026-02-12", completed_date: "2026-02-10" },
        { title: "Interviews completed", due_date: "2026-03-15", completed_date: "2026-03-12" },
        { title: "Draft report", due_date: "2026-04-01" },
        { title: "Final report & recommendations", due_date: "2026-04-15" },
      ],
      "LGL-2026-0005": [
        { title: "Gap analysis completed", due_date: "2025-10-15", completed_date: "2025-10-12" },
        { title: "Draft Code circulated", due_date: "2025-12-01", completed_date: "2025-11-28" },
        { title: "Feedback period closed", due_date: "2026-01-15", completed_date: "2026-01-15" },
        { title: "Council adoption", due_date: "2026-02-28", completed_date: "2026-02-20" },
      ],
      "LGL-2026-0006": [
        { title: "Claim acknowledged", due_date: "2026-03-28", completed_date: "2026-03-27" },
        { title: "Site inspection", due_date: "2026-04-05", completed_date: "2026-03-28" },
        { title: "Engineering report due", due_date: "2026-04-20" },
        { title: "Insurer liability assessment", due_date: "2026-05-30" },
      ],
    };

    const milestones = milestonesByMatter[m.matter_number] || [];
    for (const ms of milestones) {
      await supabase.from("legal_matter_milestones").insert({
        matter_id: matter.id,
        created_by: AGENT_ID,
        ...ms,
      });
    }

    // Add sample documents (metadata only — no actual files)
    const docsByMatter: Record<string, any[]> = {
      "LGL-2026-0001": [
        { title: "Boundary Survey Report — Lot 42 DP 1234567", document_type: "report", file_name: "Boundary_Survey_Lot42_DP1234567.pdf", mime_type: "application/pdf", file_size: 2456000, storage_path: `legal-documents/LGL-2026-0001/survey-report.pdf`, is_privileged: false },
        { title: "Letter of Demand — Smith & Partners", document_type: "correspondence", file_name: "Letter_of_Demand_Smith_Partners_20260301.pdf", mime_type: "application/pdf", file_size: 185000, storage_path: `legal-documents/LGL-2026-0001/demand-letter.pdf`, is_privileged: false },
        { title: "Counsel Advice — Prospects Assessment (PRIVILEGED)", document_type: "legal_advice", file_name: "Sparke_Helmore_Advice_20260125.pdf", mime_type: "application/pdf", file_size: 524000, storage_path: `legal-documents/LGL-2026-0001/counsel-advice.pdf`, is_privileged: true },
        { title: "Historical Title Search — Ocean Drive", document_type: "evidence", file_name: "Title_Search_Ocean_Drive.pdf", mime_type: "application/pdf", file_size: 892000, storage_path: `legal-documents/LGL-2026-0001/title-search.pdf`, is_privileged: false },
      ],
      "LGL-2026-0002": [
        { title: "GIPA Application Form", document_type: "correspondence", file_name: "GIPA_Application_20260310.pdf", mime_type: "application/pdf", file_size: 156000, storage_path: `legal-documents/LGL-2026-0002/gipa-application.pdf`, is_privileged: false },
        { title: "Document Search Summary", document_type: "report", file_name: "Document_Search_Summary.xlsx", mime_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", file_size: 345000, storage_path: `legal-documents/LGL-2026-0002/doc-search-summary.xlsx`, is_privileged: false },
        { title: "Third Party Consultation Letters", document_type: "correspondence", file_name: "Third_Party_Consultation_Letters.pdf", mime_type: "application/pdf", file_size: 234000, storage_path: `legal-documents/LGL-2026-0002/consultation-letters.pdf`, is_privileged: false },
      ],
      "LGL-2026-0003": [
        { title: "Current Lease Agreement (expires 30 Jun 2026)", document_type: "contract", file_name: "Qantas_Lease_Current.pdf", mime_type: "application/pdf", file_size: 1245000, storage_path: `legal-documents/LGL-2026-0003/current-lease.pdf`, is_privileged: false },
        { title: "Draft New Lease — Version 2.1", document_type: "contract", file_name: "Qantas_Lease_Draft_v2.1.docx", mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", file_size: 567000, storage_path: `legal-documents/LGL-2026-0003/draft-lease-v2.1.docx`, is_privileged: false, version: "2.1" },
        { title: "Qantas Mark-up Comments", document_type: "correspondence", file_name: "Qantas_Comments_20260310.pdf", mime_type: "application/pdf", file_size: 423000, storage_path: `legal-documents/LGL-2026-0003/qantas-comments.pdf`, is_privileged: false },
        { title: "Airport Revenue Analysis (Commercial-in-Confidence)", document_type: "report", file_name: "Airport_Revenue_Analysis.xlsx", mime_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", file_size: 178000, storage_path: `legal-documents/LGL-2026-0003/revenue-analysis.xlsx`, is_privileged: true },
      ],
      "LGL-2026-0004": [
        { title: "Complaint Form — Complainant 1 (PRIVILEGED)", document_type: "evidence", file_name: "Complaint_Form_C1.pdf", mime_type: "application/pdf", file_size: 89000, storage_path: `legal-documents/LGL-2026-0004/complaint-c1.pdf`, is_privileged: true },
        { title: "Interview Transcripts (PRIVILEGED)", document_type: "evidence", file_name: "Interview_Transcripts_All.pdf", mime_type: "application/pdf", file_size: 1567000, storage_path: `legal-documents/LGL-2026-0004/interview-transcripts.pdf`, is_privileged: true },
        { title: "Workplace Behaviour Policy v3.2", document_type: "policy", file_name: "Workplace_Behaviour_Policy_v3.2.pdf", mime_type: "application/pdf", file_size: 345000, storage_path: `legal-documents/LGL-2026-0004/behaviour-policy.pdf`, is_privileged: false },
      ],
      "LGL-2026-0005": [
        { title: "LG Act Amendments Summary (Nov 2025)", document_type: "legislation", file_name: "LG_Act_Amendments_Nov2025.pdf", mime_type: "application/pdf", file_size: 456000, storage_path: `legal-documents/LGL-2026-0005/lg-act-amendments.pdf`, is_privileged: false },
        { title: "Revised Code of Conduct — Final Adopted Version", document_type: "policy", file_name: "Code_of_Conduct_Final_Adopted.pdf", mime_type: "application/pdf", file_size: 789000, storage_path: `legal-documents/LGL-2026-0005/code-of-conduct-final.pdf`, is_privileged: false },
        { title: "Staff Consultation Feedback Summary", document_type: "report", file_name: "Staff_Feedback_Summary.pdf", mime_type: "application/pdf", file_size: 234000, storage_path: `legal-documents/LGL-2026-0005/feedback-summary.pdf`, is_privileged: false },
        { title: "Council Resolution — 20 Feb 2026", document_type: "minutes", file_name: "Council_Resolution_20Feb2026.pdf", mime_type: "application/pdf", file_size: 123000, storage_path: `legal-documents/LGL-2026-0005/council-resolution.pdf`, is_privileged: false },
      ],
      "LGL-2026-0006": [
        { title: "Claim Letter from Claimant", document_type: "correspondence", file_name: "Claim_Letter_Fraser_20260325.pdf", mime_type: "application/pdf", file_size: 167000, storage_path: `legal-documents/LGL-2026-0006/claim-letter.pdf`, is_privileged: false },
        { title: "Site Inspection Photos", document_type: "evidence", file_name: "Site_Inspection_Photos.zip", mime_type: "application/zip", file_size: 8900000, storage_path: `legal-documents/LGL-2026-0006/site-photos.zip`, is_privileged: false },
        { title: "Statewide Mutual Notification", document_type: "correspondence", file_name: "Insurer_Notification_SM202604821.pdf", mime_type: "application/pdf", file_size: 198000, storage_path: `legal-documents/LGL-2026-0006/insurer-notification.pdf`, is_privileged: true },
      ],
    };

    const docs = docsByMatter[m.matter_number] || [];
    for (const d of docs) {
      await supabase.from("legal_matter_documents").insert({
        matter_id: matter.id,
        uploaded_by: AGENT_ID,
        ...d,
      });
    }
  }

  return new Response(JSON.stringify({ success: true, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
