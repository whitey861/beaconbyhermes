import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import "./HelpManualPrint.css";

/* ---------- cover accent by manual slug ---------- */
const MANUAL_META: Record<string, { title: string; accent: string; filename: string }> = {
  staff: { title: "Staff User Guide", accent: "#00A651", filename: "Beacon_Staff_Guide_v1.pdf" },
  agent: { title: "Agent Guide", accent: "#1B4F8A", filename: "Beacon_Agent_Guide_v1.pdf" },
  "workspace-admin": { title: "Workspace Admin Guide", accent: "#B45309", filename: "Beacon_WorkspaceAdmin_Guide_v1.pdf" },
  "platform-admin": { title: "Platform Admin & Super Admin Guide", accent: "#DC2626", filename: "Beacon_PlatformAdmin_Guide_v1.pdf" },
};

/* ---------- chapter content (condensed) ---------- */
function StaffChapters() {
  return (
    <>
      <Chapter n={1} title="Welcome to Beacon">
        <H2>What is Beacon?</H2>
        <P>Beacon is your single portal for all internal council services — IT support, HR enquiries, Legal contract reviews, Finance and Payroll requests. It replaces the previous IT helpdesk system and the email-based processes previously used by other departments.</P>
        <H2>What you can do</H2>
        <Ul items={["Submit a request to any internal service team", "Track your requests and see real-time updates", "Browse the knowledge base for self-help articles", "Approve or reject requests if you are a designated approver", "Use self-service tools to fix common IT issues instantly"]} />
        <H2>Getting started checklist</H2>
        <Ol items={["Sign in with your PMHC email address", "Complete your profile (name, department, location)", "Explore the staff portal and browse services", "Submit a test request to familiarise yourself", "Download and save this guide for reference"]} />
      </Chapter>

      <Chapter n={2} title="Signing In">
        <H2>How to sign in</H2>
        <Ol items={["Go to the Beacon URL provided by IT", "Enter your PMHC email address", "Enter your password or click Send Magic Link", "Click Sign In"]} />
        <H2>First-time sign-in</H2>
        <P>You will be asked to confirm your profile details: full name, department, location, and phone number. Complete these and click Save Profile.</P>
        <H2>Forgotten your password?</H2>
        <P>Click Send Magic Link on the sign-in page. A link will be sent to your PMHC email. If you cannot access your email, use the IT self-service password reset tool or call the IT Service Desk.</P>
        <Callout type="note">Make sure you are using your full PMHC email address (e.g. firstname.lastname@pmhc.nsw.gov.au)</Callout>
      </Chapter>

      <Chapter n={3} title="The Staff Portal">
        <H2>Portal home page</H2>
        <P>The portal is your starting point. You can browse by department tile (IT, HR, Legal, Finance, Payroll) or use the search bar. Active announcements appear at the top of the page. Your recent requests are shown at the bottom.</P>
        <H2>Searching</H2>
        <P>The search bar searches across services, knowledge base articles, and your existing requests. Results are grouped by type. For IT issues, the search may suggest self-service solutions before you even need to submit a request.</P>
      </Chapter>

      <Chapter n={4} title="Submitting a Request">
        <H2>Step-by-step</H2>
        <Ol items={[
          "From the portal, click the department tile or search for what you need",
          "Select the service that matches your requirement",
          "Fill in the Title — make it specific (e.g. 'Outlook not loading on laptop at Airport office')",
          "Fill in the Description with as much detail as possible",
          "Complete any additional fields shown for that service type",
          "Attach relevant files by dragging and dropping",
          "Click Submit Request"
        ]} />
        <H2>After submitting</H2>
        <P>You will see a confirmation with your request number (e.g. IT-00142). Track progress any time under My Requests.</P>
        <Callout type="note">Tip: For IT issues, try the AI Help Assistant before submitting — it may resolve your issue instantly.</Callout>
        <H2>Good vs poor request titles</H2>
        <Table headers={["Good ✓", "Poor ✗"]} rows={[
          ["Outlook crashes when opening attachments", "Email problem"],
          ["Need VPN access for remote work starting Monday", "Access request"],
          ["Payslip for January missing overtime hours", "Payroll issue"],
        ]} />
      </Chapter>

      <Chapter n={5} title="Tracking Your Requests">
        <H2>My Requests page</H2>
        <P>Click My Requests in the navigation to see all your submitted requests. Filter by status to find what you need.</P>
        <H2>Status reference</H2>
        <Table headers={["Status", "What it means"]} rows={[
          ["Submitted", "Received and in the queue"],
          ["Under Review", "An agent has started looking at it"],
          ["In Progress", "Work is actively being done"],
          ["Awaiting Information", "The team needs more information from you"],
          ["Awaiting Approval", "Needs approval before work begins"],
          ["Completed / Resolved", "Your request has been resolved"],
          ["Closed", "Complete and case closed"],
        ]} />
        <H2>Adding information</H2>
        <P>Open your request, scroll to the activity timeline, type your message and click Send. Attach files if needed.</P>
      </Chapter>

      <Chapter n={6} title="Approvals">
        <H2>When you'll be asked to approve</H2>
        <P>Some requests require managerial approval — purchase orders, flexible work arrangements, contracts over a certain value. You will receive an in-app notification.</P>
        <H2>How to approve or reject</H2>
        <Ol items={[
          "Click the notification or go to My Requests → Approvals Pending",
          "Review the full request details and attachments",
          "Click Approve or Reject",
          "If rejecting, enter a reason — the requester will see this",
          "Confirm your decision"
        ]} />
        <Callout type="warning">Approval decisions cannot be changed once submitted. Contact the relevant service team if you made an error.</Callout>
      </Chapter>

      <Chapter n={7} title="IT Self-Service Tools">
        <H2>IT Help Assistant</H2>
        <P>The AI-powered IT Help Assistant is available 24/7. Click the chat bubble on IT pages or "Ask AI" on the submit form. Describe your issue and the assistant will try to resolve it — no ticket needed if it can help.</P>
        <H2>Self-service password reset</H2>
        <Ol items={[
          "Open the Password Reset tool from the IT self-service page",
          "Verify your identity via the code sent to your email",
          "Enter and confirm your new password",
          "Your password will take effect within 2 minutes"
        ]} />
        <H2>Guided troubleshooters</H2>
        <P>Step-by-step diagnostic guides for common IT issues: network problems, printer issues, slow computers, login problems, and application errors. Find them at the IT Troubleshooters page.</P>
      </Chapter>

      <Chapter n={8} title="Tips & Quick Reference">
        <H2>Top tips for faster service</H2>
        <Ol items={[
          "Be specific in your title",
          "Include all relevant details upfront",
          "Attach screenshots of error messages",
          "Try self-help first for IT issues",
          "Choose the right service category",
          "Add a comment to existing requests rather than submitting a new one",
          "Allow reasonable time based on priority",
          "Rate your experience when prompted — it helps improve services"
        ]} />
        <H2>Which department handles what?</H2>
        <Table headers={["Department", "Example services"]} rows={[
          ["IT & Digital Services", "Password resets, hardware issues, software access, network problems"],
          ["Human Resources", "Leave enquiries, recruitment, training, workplace relations"],
          ["Legal Services", "Contract reviews, legal advice, compliance queries"],
          ["Finance", "Purchase orders, invoicing, budget queries, credit card reconciliation"],
          ["Payroll", "Payslip queries, tax declarations, superannuation, allowances"],
        ]} />
      </Chapter>
    </>
  );
}

function AgentChapters() {
  return (
    <>
      <Chapter n={1} title="Your Role in Beacon">
        <H2>What is a workspace agent?</H2>
        <P>As an agent, you handle requests submitted by council staff to your workspace (IT, HR, Legal, Finance, or Payroll). You are the front line of internal service delivery.</P>
        <H2>Workspace structure</H2>
        <P>Each workspace has agents, teams, and team leads. You may be assigned to one or more teams. Your team lead has visibility of all team requests and manages workload distribution.</P>
        <H2>ITIL alignment</H2>
        <P>IT workspace follows ITIL practices (incidents, service requests, changes, problems). Other workspaces use a simplified request workflow. Both approaches share the same core features.</P>
      </Chapter>

      <Chapter n={2} title="Your Dashboard">
        <H2>KPI cards</H2>
        <Table headers={["Card", "Meaning"]} rows={[
          ["Open Requests", "Total not yet resolved or closed"],
          ["Created Today", "New requests since midnight"],
          ["Resolved Today", "Resolved by the team today"],
          ["SLA Breached", "Past their resolution deadline"],
          ["Unassigned", "Not yet assigned to any agent"],
          ["Avg Resolution Time", "Mean time to resolve over last 30 days"],
        ]} />
        <H2>Attention lists</H2>
        <P>Check these at the start of every shift: SLA Breached or At Risk, Awaiting Approval, My Open Requests.</P>
      </Chapter>

      <Chapter n={3} title="The Request Queue">
        <H2>Quick filter tabs</H2>
        <P>Use the tabs at the top: All Requests, My Requests, Unassigned, SLA Breached, Awaiting Approval. The filter panel lets you narrow by status, priority, agent, team, service, date range, or SLA status.</P>
        <H2>Bulk actions</H2>
        <P>Select multiple requests with checkboxes. The bulk action bar appears: assign to agent/team, change priority, change status, export CSV.</P>
        <H2>Picking up requests</H2>
        <P>Click into an unassigned request and click Assign to Me. The requester is notified automatically.</P>
      </Chapter>

      <Chapter n={4} title="Working a Request">
        <H2>Layout</H2>
        <P>Two columns: left (description, fields, activity stream) and right (status, SLA, assignment, requester info).</P>
        <H2>Responding</H2>
        <P>Use the reply composer at the bottom. Toggle between Public Reply (visible to requester) and Internal Note (agents only). Use the canned responses picker to insert templates.</P>
        <H2>Canned response merge fields</H2>
        <Table headers={["Field", "Replaced with"]} rows={[
          ["{{request_number}}", "e.g. IT-00142"],
          ["{{requester_name}}", "Full name"],
          ["{{requester_first_name}}", "First name only"],
          ["{{agent_name}}", "Your full name"],
          ["{{priority}}", "e.g. High"],
          ["{{resolution_due}}", "e.g. Wednesday 19 March at 3:00 PM"],
        ]} />
        <H2>Changing status</H2>
        <P>Click the status badge in the right sidebar. Only allowed transitions are shown. Some require a note.</P>
        <H2>On Hold</H2>
        <P>Use On Hold when waiting on a third party. The SLA clock pauses. Do not use it simply because a request is difficult.</P>
      </Chapter>

      <Chapter n={5} title="SLA Management">
        <H2>Response vs Resolution SLA</H2>
        <P>Response SLA: time until first public reply. Resolution SLA: time until request is resolved. Both calculated in business hours (8am–5pm Mon–Fri) unless policy is 24/7.</P>
        <H2>Default SLA times</H2>
        <Table headers={["Priority", "Response", "Resolution"]} rows={[
          ["Critical", "30 min", "4 hrs"],
          ["High", "1 hr", "8 hrs"],
          ["Medium", "4 hrs", "24 hrs"],
          ["Low", "8 hrs", "48 hrs"],
        ]} />
        <H2>SLA indicators</H2>
        <P>Green = more than 25% time remaining. Amber = less than 25% remaining. Red = breached.</P>
        <Callout type="warning">Check the SLA Breached or At Risk queue at the start of every shift.</Callout>
      </Chapter>

      <Chapter n={6} title="Priority & Classification">
        <H2>Impact × Urgency matrix</H2>
        <Table headers={["", "High Urgency", "Medium Urgency", "Low Urgency"]} rows={[
          ["High Impact", "Critical", "High", "Medium"],
          ["Medium Impact", "High", "Medium", "Low"],
          ["Low Impact", "Medium", "Low", "Low"],
        ]} />
        <Callout type="note">Do not inflate priority because a requester is frustrated. Priority reflects business impact.</Callout>
      </Chapter>

      <Chapter n={7} title="Resolution & Closure">
        <H2>Resolving</H2>
        <P>Click Resolve, enter resolution notes and a closure code. A satisfaction survey is automatically sent to the requester.</P>
        <H2>Good resolution notes</H2>
        <Table headers={["Good ✓", "Poor ✗"]} rows={[
          ["Reinstalled printer driver v2.1 for Canon IR6570. Test print successful.", "Fixed printer"],
          ["Reset password via Active Directory. User confirmed access restored.", "Done"],
        ]} />
      </Chapter>

      <Chapter n={8} title="Approvals">
        <H2>Approval workflow</H2>
        <P>When a request requires approval, the chain is triggered automatically. Approvers receive notifications. The request is paused until all required approvals are received.</P>
        <P>If an approver is unavailable for an extended period, escalate to your team lead who can work with the admin to reassign the approval.</P>
      </Chapter>

      <Chapter n={9} title="Time Logging">
        <P>Click Log Time in the right sidebar. Enter a description and minutes spent. Time data appears in workspace and director reports. Log time as you go — it is difficult to reconstruct accurately later.</P>
      </Chapter>

      <Chapter n={10} title="Knowledge Base">
        <H2>Finding articles</H2>
        <P>Search the KB before responding to common questions. Link relevant articles in your replies to help staff self-serve in future.</P>
        <H2>Creating articles</H2>
        <P>After resolving a tricky issue, consider creating a KB article. Go to Knowledge Base → New Article. Set visibility to 'All Staff' for general content or 'Agents Only' for internal procedures.</P>
      </Chapter>

      <Chapter n={11} title="IT-Specific Features">
        <H2>ITIL processes</H2>
        <P>IT workspace supports: Incidents (service disruptions), Service Requests (standard tasks), Changes (RFCs with CAB approval workflow), and Problems (root cause analysis linking related incidents).</P>
        <H2>Asset management</H2>
        <P>Link assets (laptops, printers, etc.) to requests. Browse the asset register under Assets. Each asset tracks assignment, location, warranty, and request history.</P>
      </Chapter>

      <Chapter n={12} title="Communication Standards">
        <H2>Tone</H2>
        <P>Be professional, helpful, and plain-spoken. Use Australian English. Avoid jargon unless necessary — and explain it when you do. Remember the requester may be frustrated.</P>
        <H2>Response time expectations</H2>
        <Table headers={["Priority", "First response within"]} rows={[
          ["Critical", "30 minutes"],
          ["High", "1 hour"],
          ["Medium", "4 hours"],
          ["Low", "8 hours"],
        ]} />
        <H2>Escalation</H2>
        <P>Escalate to your team lead when: you will breach SLA on a high/critical request, you need resources you don't have, or a requester is being abusive. Do not escalate simply because a request is difficult.</P>
      </Chapter>
    </>
  );
}

function WorkspaceAdminChapters() {
  return (
    <>
      <Chapter n={1} title="Your Admin Role">
        <P>As a workspace admin, you configure how your workspace operates: service catalogue, workflows, SLA policies, forms, automation, agents, and teams. You cannot manage platform-level settings (users, workspaces, email) — that requires the super admin role.</P>
      </Chapter>

      <Chapter n={2} title="Agents & Teams">
        <H2>Adding agents</H2>
        <P>Go to Admin → Agents & Teams → Add Agent. The person must already have a platform account. Assign a workspace role: Agent, Team Lead, or Workspace Admin.</P>
        <H2>Creating teams</H2>
        <P>Create teams to organise agents. Assign a lead and members. Teams can be used in automation rules for auto-assignment and in reports for team-level metrics.</P>
      </Chapter>

      <Chapter n={3} title="Service Catalogue">
        <H2>Structure</H2>
        <P>Two levels: Catalogue Groups (e.g. "Hardware") contain Services (e.g. "Laptop Request"). Each service links to a workflow, SLA policy, form schema, and optionally an approval chain.</P>
        <H2>Key settings per service</H2>
        <Table headers={["Setting", "Description"]} rows={[
          ["Active", "Toggle off to hide without deleting"],
          ["Visible to Staff", "Off = agents only can submit"],
          ["Default Priority", "Auto-set when service chosen"],
          ["Workflow", "Status flow for this service"],
          ["SLA Policy", "Response and resolution times"],
          ["Approval Chain", "Required approvals before work starts"],
          ["Form Schema", "Custom fields for this service"],
        ]} />
        <Callout type="note">Review the catalogue quarterly and remove unused services.</Callout>
      </Chapter>

      <Chapter n={4} title="Workflows">
        <P>Every workflow needs one initial status, at least one resolved status, and at least one closed status. Transitions define allowed status changes and which roles can make them.</P>
        <Table headers={["Pattern", "Use case"]} rows={[
          ["Standard (4 statuses)", "Most request types"],
          ["Approval-gated", "Requests needing sign-off before work starts"],
          ["Complex multi-stage", "IT changes, multi-step HR processes"],
        ]} />
      </Chapter>

      <Chapter n={5} title="Custom Forms">
        <H2>Field types</H2>
        <Table headers={["Type", "Use for"]} rows={[
          ["Text", "Short answers"],
          ["Textarea", "Descriptions, justifications"],
          ["Select / Multi-Select", "Choices from a list"],
          ["Date", "Start dates, deadlines"],
          ["File Upload", "Attachments at field level"],
          ["User Picker", "Selecting a staff member"],
          ["Section Heading", "Organising long forms"],
          ["Info Text", "Notes and instructions"],
        ]} />
        <Callout type="note">Test using the Preview Form button before making live.</Callout>
      </Chapter>

      <Chapter n={6} title="SLA Policies">
        <P>Configure response and resolution times per priority level. Times are in minutes: 60 = 1 hour, 480 = 1 business day. Assign SLA policies to individual services in the catalogue.</P>
        <Table headers={["Config", "When to use"]} rows={[
          ["Standard business hours", "Most services (8am–5pm Mon–Fri)"],
          ["24/7", "Critical infrastructure, after-hours support"],
          ["Extended hours", "Services with partial weekend coverage"],
        ]} />
      </Chapter>

      <Chapter n={7} title="Approval Chains">
        <H2>Modes</H2>
        <Table headers={["Mode", "Behaviour"]} rows={[
          ["Sequential", "Each approver must approve in order"],
          ["Parallel", "All approvers notified simultaneously; all must approve"],
          ["Any-one", "First approval is sufficient"],
        ]} />
      </Chapter>

      <Chapter n={8} title="Automation Rules">
        <P>Rules have a trigger (event), conditions (filters), and actions (outcomes). They execute in sort order.</P>
        <Table headers={["Pattern", "Trigger", "Action"]} rows={[
          ["Auto-assign by service", "Created", "Assign Team"],
          ["Escalate critical", "Created + Priority=Critical", "Notify Team Lead"],
          ["SLA breach alert", "SLA Breached", "Notify Agent + Lead"],
          ["Auto-acknowledge", "Created", "Send canned response"],
        ]} />
        <Callout type="warning">Always use Test Rule before enabling. Misconfigured notification rules can generate significant noise.</Callout>
      </Chapter>

      <Chapter n={9} title="Canned Responses">
        <P>Create templates for common replies. Merge fields are replaced automatically. Review and personalise before sending.</P>
      </Chapter>

      <Chapter n={10} title="Knowledge Base Administration">
        <P>Manage articles: draft → published → archived. Monitor performance via views and helpful/not helpful counts. Use deflection analytics to identify content gaps — topics where staff submit tickets because no article exists.</P>
      </Chapter>

      <Chapter n={11} title="Workspace Reports">
        <P>Reports are available under the Reports section. Use date range presets and filters to analyse request volume, SLA compliance, agent performance, and CSAT. Export to CSV or PDF for management reporting.</P>
      </Chapter>
    </>
  );
}

function PlatformAdminChapters() {
  return (
    <>
      <Chapter n={1} title="Platform Architecture">
        <H2>The workspace model</H2>
        <P>Beacon is a multi-workspace platform. Each department (IT, HR, Legal, Finance, Payroll) is a workspace with its own agents, catalogue, workflows, SLA policies, and automation rules. Data is isolated between workspaces through row-level security.</P>
        <H2>Principle of least privilege</H2>
        <P>Users should have only the access they need. Staff = portal access. Agent = workspace access. Workspace Admin = workspace configuration. Super Admin = platform-wide access. Grant Super Admin sparingly.</P>
      </Chapter>

      <Chapter n={2} title="User Management">
        <H2>Creating accounts</H2>
        <P>All staff needing access must have a platform account. Create individually or in bulk under Admin → Users. All users get the Staff role by default.</P>
        <H2>Roles</H2>
        <Table headers={["Role", "Access"]} rows={[
          ["Staff", "Portal, submit requests, my requests, approvals"],
          ["Super Admin", "Everything — full platform configuration"],
        ]} />
        <H2>Reporting access</H2>
        <P>Grant reporting access to executives who need cross-workspace visibility without being workspace agents. Toggle under Admin → Users → Reporting Access.</P>
        <H2>Deactivating users</H2>
        <P>Deactivated users cannot sign in. Their historical data is preserved. Open requests remain assigned — reassign them first.</P>
      </Chapter>

      <Chapter n={3} title="Workspace Management">
        <P>Create new workspaces under Admin → Workspaces. Configure name, slug, colour, icon, and enabled modules. Then set up agents, teams, catalogue, workflows, SLA, and forms within the workspace.</P>
      </Chapter>

      <Chapter n={4} title="Organisation Structure">
        <P>Manage council departments (hierarchical) and office locations under Admin → Organisation. These feed into request classification, routing, and reporting.</P>
      </Chapter>

      <Chapter n={5} title="Email Configuration">
        <H2>Outgoing (SMTP)</H2>
        <P>Configure under Admin → Email Settings. Enter host, port (587 for TLS), credentials, from address and name. Always test before saving.</P>
        <H2>Incoming (email-to-ticket)</H2>
        <P>Emails sent to a designated address are converted to requests. Configure IMAP settings and target workspace. Use a dedicated mailbox — all emails will be processed.</P>
        <Callout type="warning">Do not use a shared mailbox that receives other email.</Callout>
      </Chapter>

      <Chapter n={6} title="Announcements">
        <P>Create platform-wide or workspace-scoped announcements. Types: info, warning, critical, maintenance. Schedule with show_from and show_until dates.</P>
      </Chapter>

      <Chapter n={7} title="Security & Access Control">
        <P>Sensitive requests (HR grievances) are restricted to workspace agents only. Confidential requests (Legal) have additional restrictions. The audit log captures every action and is non-editable.</P>
        <Callout type="warning">Super admin accounts should use strong passwords. Avoid shared admin accounts.</Callout>
      </Chapter>

      <Chapter n={8} title="Onboarding a New Workspace">
        <H2>Checklist</H2>
        <Ol items={[
          "Create workspace (name, slug, colour, icon, modules)",
          "Create platform accounts for all workspace agents",
          "Add agents to workspace with correct roles",
          "Create teams and assign leads",
          "Create SLA policies",
          "Create workflow(s) with statuses and transitions",
          "Create form schemas",
          "Create approval chains (if needed)",
          "Create catalogue groups and services",
          "Create canned responses",
          "Create automation rules (test each before enabling)",
          "Create initial KB articles",
          "Brief workspace admin and hand over",
          "Announce to staff via platform announcement",
        ]} />
      </Chapter>

      <Chapter n={9} title="Regular Maintenance">
        <H2>Monthly checklist</H2>
        <Ul items={[
          "Review open requests older than 30 days",
          "Review help articles flagged as review needed",
          "Check help_search_log for zero-result queries",
          "Review audit log for unexpected admin actions",
          "Test email configuration",
          "Review user list for departed staff needing deactivation",
        ]} />
      </Chapter>

      <Chapter n={10} title="Troubleshooting">
        <Table headers={["Symptom", "Likely cause", "Resolution"]} rows={[
          ["User cannot sign in", "Account not created or deactivated", "Check Admin → Users"],
          ["Email not sending", "SMTP credentials expired", "Re-test under Email Settings"],
          ["Requests not routing", "Automation rule disabled or misconfigured", "Check Admin → Automation"],
          ["SLA not applying", "Service not linked to SLA policy", "Check Catalogue → Service → SLA"],
        ]} />
      </Chapter>
    </>
  );
}

/* ---------- Reusable manual components ---------- */
function Chapter({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="manual-chapter">
      <div className="chapter-header">
        <span className="chapter-number">{n}</span>
        <span className="chapter-title">{title}</span>
      </div>
      <div className="chapter-body">{children}</div>
    </div>
  );
}
function H2({ children }: { children: React.ReactNode }) { return <h2 className="manual-h2">{children}</h2>; }
function P({ children }: { children: React.ReactNode }) { return <p className="manual-p">{children}</p>; }
function Ul({ items }: { items: string[] }) { return <ul className="manual-ul">{items.map((it, i) => <li key={i}>{it}</li>)}</ul>; }
function Ol({ items }: { items: string[] }) { return <ol className="manual-ol">{items.map((it, i) => <li key={i}>{it}</li>)}</ol>; }
function Callout({ type, children }: { type: "note" | "warning"; children: React.ReactNode }) {
  return <div className={`manual-callout manual-callout-${type}`}><strong>{type === "note" ? "Note:" : "Warning:"}</strong> {children}</div>;
}
function Table({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <table className="manual-table">
      <thead><tr>{headers.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
    </table>
  );
}

export default function HelpManualPage() {
  const { slug } = useParams<{ slug: string }>();
  const { profile } = useAuth();
  const [ready, setReady] = useState(false);
  const meta = MANUAL_META[slug || ""] || MANUAL_META.staff;

  useEffect(() => {
    // Log download
    if (profile?.id && slug) {
      supabase.from("manual_downloads").insert({ manual_slug: slug, downloaded_by: profile.id }).then(() => {});
    }
    const timer = setTimeout(() => { setReady(true); window.print(); }, 1200);
    return () => clearTimeout(timer);
  }, [slug, profile?.id]);

  const ChapterContent = slug === "agent" ? AgentChapters
    : slug === "workspace-admin" ? WorkspaceAdminChapters
    : slug === "platform-admin" ? PlatformAdminChapters
    : StaffChapters;

  const chapters = slug === "staff" ? 8 : slug === "agent" ? 12 : slug === "workspace-admin" ? 11 : 10;

  return (
    <div className="manual-root">
      {!ready && (
        <div className="manual-loading-overlay">
          <div className="manual-loading-content">
            <div className="manual-loading-spinner" />
            <p>Generating your PDF — do not close this tab.</p>
          </div>
        </div>
      )}

      {/* COVER */}
      <div className="manual-cover" style={{ backgroundColor: "#1B4F8A" }}>
        <svg width="80" height="80" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ margin: "0 auto" }}>
          <circle cx="8" cy="24" r="3" fill="white"/>
          <path d="M12 20a8 8 0 0 0 0-11.31" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
          <path d="M16.5 24.5a16 16 0 0 0 0-22.63" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.7"/>
          <path d="M21.5 29a24 24 0 0 0 0-33.94" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.4"/>
        </svg>
        <div className="manual-cover-org">PORT MACQUARIE-HASTINGS COUNCIL</div>
        <div className="manual-cover-product">Beacon</div>
        <div style={{ color: "white", fontSize: "14px", letterSpacing: "0.15em", opacity: 0.9, marginTop: "8px" }}>Find. Guide. Resolve.</div>
        <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", marginTop: "12px" }}>by Adevus</div>
        <div className="manual-cover-title">{meta.title}</div>
        <div className="manual-cover-version">Version 1.0 — March 2026</div>
        <div className="manual-cover-rule" style={{ backgroundColor: meta.accent }} />
        <div className="manual-cover-footer">Internal Use Only</div>
      </div>

      {/* TABLE OF CONTENTS */}
      <div className="manual-toc">
        <div className="manual-toc-header">Contents</div>
        <div className="manual-toc-list">
          {Array.from({ length: chapters }, (_, i) => {
            const chEl = document.querySelectorAll(".chapter-title")[i];
            return (
              <div key={i} className="manual-toc-item">
                <span className="manual-toc-number" style={{ color: meta.accent }}>{i + 1}</span>
                <span className="manual-toc-title">{chEl?.textContent || `Chapter ${i + 1}`}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* CHAPTERS */}
      <ChapterContent />

      {/* BACK COVER */}
      <div className="manual-back-cover" style={{ backgroundColor: "#1B4F8A" }}>
        <p>Need help? Contact the IT Service Desk through the Beacon portal.</p>
        <p style={{ marginTop: "16px", fontSize: "11px", opacity: 0.7 }}>Beacon is an Adevus product. Find. Guide. Resolve.</p>
        <p className="manual-back-version">Version 1.0 — March 2026</p>
      </div>
    </div>
  );
}
