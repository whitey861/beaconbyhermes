import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  // Seed sections
  const sections = [
    { slug: "getting-started", title: "Getting Started", description: "First steps with PMHC ServiceHub", icon: "rocket", colour: "#0369A1", audience: ["staff","agent","workspace_admin","super_admin"], sort_order: 1 },
    { slug: "submitting-requests", title: "Submitting & Tracking Requests", description: "How to submit, track and manage your service requests", icon: "send", colour: "#7C3AED", audience: ["staff"], sort_order: 2 },
    { slug: "agent-requests", title: "Working with Requests", description: "Agent guide to managing the request queue and resolving issues", icon: "inbox", colour: "#1B4F8A", audience: ["agent","workspace_admin","super_admin"], sort_order: 3 },
    { slug: "sla-priorities", title: "SLA & Priorities", description: "Understanding service level agreements and priority settings", icon: "clock", colour: "#D97706", audience: ["agent","workspace_admin","super_admin"], sort_order: 4 },
    { slug: "approvals", title: "Approvals", description: "How the approval process works for requests requiring sign-off", icon: "check-circle", colour: "#047857", audience: ["staff","agent","workspace_admin","super_admin"], sort_order: 5 },
    { slug: "knowledge-base-help", title: "Knowledge Base", description: "Creating and managing knowledge base articles", icon: "book-open", colour: "#0369A1", audience: ["agent","workspace_admin","super_admin"], sort_order: 6 },
    { slug: "self-service", title: "Self-Service & IT Help Tools", description: "Fix common IT issues yourself with our self-service tools", icon: "zap", colour: "#1B4F8A", audience: ["staff"], sort_order: 7 },
    { slug: "workspace-admin", title: "Workspace Administration", description: "Configure your workspace — catalogue, forms, automation, teams", icon: "settings", colour: "#B45309", audience: ["workspace_admin","super_admin"], sort_order: 8 },
    { slug: "platform-admin", title: "Platform Administration", description: "Platform-wide settings, users, workspaces and audit", icon: "shield", colour: "#DC2626", audience: ["super_admin"], sort_order: 9 },
    { slug: "reports-help", title: "Reports & Analytics", description: "Using the reporting tools and understanding metrics", icon: "bar-chart-3", colour: "#D97706", audience: ["agent","workspace_admin","super_admin"], sort_order: 10 },
    { slug: "tips", title: "Tips & Best Practices", description: "Get the most out of ServiceHub with these practical tips", icon: "lightbulb", colour: "#047857", audience: ["staff","agent","workspace_admin","super_admin"], sort_order: 11 },
  ];

  const { data: insertedSections, error: secErr } = await supabase
    .from("help_sections")
    .upsert(sections, { onConflict: "slug" })
    .select();

  if (secErr) return new Response(JSON.stringify({ error: secErr }), { status: 500, headers: corsHeaders });

  const sectionMap: Record<string, string> = {};
  for (const s of insertedSections!) sectionMap[s.slug] = s.id;

  // Seed articles
  const articles = [
    {
      slug: "welcome-to-servicehub",
      title: "Welcome to PMHC ServiceHub",
      summary: "An introduction to what ServiceHub does and how it helps you get things done.",
      section_id: sectionMap["getting-started"],
      audience: ["staff","agent","workspace_admin","super_admin"],
      is_featured: true,
      sort_order: 1,
      tags: ["getting started","overview","introduction"],
      content: `# Welcome to PMHC ServiceHub

PMHC ServiceHub is your one-stop portal for all internal council services. Whether you need IT support, have an HR question, need a contract reviewed by Legal, or have a payroll enquiry — you submit it all through ServiceHub and the right team will handle it.

## What can I do in ServiceHub?

- **Submit a request** to any internal service team — IT, HR, Legal, Finance, or Payroll
- **Track your requests** and see real-time updates on progress
- **Browse the knowledge base** for self-help articles and guides
- **Approve or reject requests** if you are a designated approver
- **Use self-service tools** to fix common IT issues instantly (no ticket required)

## Who do I contact if I need help with ServiceHub itself?

Contact the IT Service Desk through ServiceHub — submit a request under IT & Digital Services → Business Applications → ServiceHub.

## What happened to the old systems?

ServiceHub replaces the previous IT helpdesk system and the email-based processes used by HR, Legal, Finance, and Payroll. Everything now goes through ServiceHub.`
    },
    {
      slug: "signing-in",
      title: "Signing In for the First Time",
      summary: "How to sign in, set up your profile, and reset your password.",
      section_id: sectionMap["getting-started"],
      audience: ["staff","agent","workspace_admin","super_admin"],
      is_featured: true,
      sort_order: 2,
      tags: ["sign in","login","password","magic link"],
      content: `# Signing In for the First Time

## How to sign in

1. Go to the ServiceHub URL
2. Enter your PMHC email address
3. Enter your password, or click **Send Magic Link** to receive a sign-in link by email
4. Click **Sign In**

## First time sign-in

The first time you sign in you will be asked to confirm your profile details: full name, department, location, and phone number. Complete these and click **Save Profile**. You can update them any time from profile settings.

## Forgotten your password?

Click **Send Magic Link** on the sign-in page. A link will be sent to your PMHC email. If you cannot access your email, use the IT self-service password reset tool or call the IT Service Desk.

## Trouble signing in?

- Make sure you are using your full PMHC email address (e.g. firstname.lastname@pmhc.nsw.gov.au)
- Check your spam folder if you requested a magic link
- Contact IT if you continue to have problems`
    },
    {
      slug: "understanding-dashboard",
      title: "Understanding Your Dashboard",
      summary: "A guide to the agent dashboard KPIs, attention lists, and workspace switching.",
      section_id: sectionMap["getting-started"],
      audience: ["agent","workspace_admin","super_admin"],
      is_featured: true,
      sort_order: 3,
      tags: ["dashboard","KPIs","workspace"],
      content: `# Understanding Your Dashboard

The dashboard is the first thing agents see when signing in. It gives an at-a-glance view of your workspace's current state.

## KPI Cards

| Card | What it means |
|------|---------------|
| Open Requests | Total not yet resolved or closed |
| Created Today | New requests since midnight |
| Resolved Today | Resolved by the team today |
| SLA Breached | Past their resolution deadline |
| Unassigned | Not yet assigned to an agent |
| Avg Resolution Time | Mean time to resolve over the last 30 days |

## Attention Lists

- **SLA Breached or At Risk** — needs action now
- **Awaiting Approval** — stalled pending a decision
- **My Open Requests** — your personal assigned queue

## Switching Workspaces

If you are an agent in more than one workspace, use the workspace switcher at the top of the sidebar. The dashboard, queue, and all reports change to reflect the selected workspace.`
    },
    {
      slug: "how-to-submit-a-request",
      title: "How to Submit a Request",
      summary: "Step-by-step guide to submitting a service request through the portal.",
      section_id: sectionMap["submitting-requests"],
      audience: ["staff"],
      is_featured: true,
      sort_order: 1,
      tags: ["submit","request","portal","new request"],
      content: `# How to Submit a Request

## Step 1 — Find the right service

From the portal home page either click the department tile (IT, HR, Legal, Finance, Payroll) to browse that team's services, or use the search bar to type what you need.

## Step 2 — Select your service

Click the service that matches your need. You will see a brief description and expected response time before you proceed.

## Step 3 — Fill in the details

- **Title** — a short summary (pre-filled with the service name, but make it specific)
- **Description** — as much detail as you can provide. More detail means faster resolution.
- **Additional fields** — some services have extra fields specific to that request type
- **Attachments** — drag and drop any relevant files

## Step 4 — Review and submit

Check your details and click **Submit Request**. You will see a confirmation screen with your request number (e.g. IT-00142).

## After submitting

You will receive an in-app notification confirming receipt. Track progress under **My Requests** at any time.

## Tips for faster service

- Be specific: "Outlook not loading on my laptop at the Airport" beats "Email problem"
- Attach screenshots of any error messages
- Fill in all fields, not just the required ones
- For IT, try the AI Help Assistant before submitting — it may resolve your issue instantly`
    },
    {
      slug: "tracking-requests",
      title: "Tracking Your Requests",
      summary: "How to find, follow and interact with your submitted requests.",
      section_id: sectionMap["submitting-requests"],
      audience: ["staff"],
      sort_order: 2,
      tags: ["track","my requests","status","comment"],
      content: `# Tracking Your Requests

## Where to find your requests

Click **My Requests** in the left navigation to see all requests you have submitted across all departments.

## Understanding request status

| Status | What it means |
|--------|---------------|
| Submitted | Received and in the queue |
| Under Review | An agent has started looking at it |
| In Progress | Work is actively being done |
| Awaiting Information | The team needs more from you — check for a message |
| Awaiting Approval | Needs approval before work begins |
| Completed / Resolved | Your request has been resolved |
| Closed | Complete and the case is closed |
| Withdrawn / Cancelled | The request was cancelled |

## Adding a comment

Open your request, scroll to the bottom of the activity timeline, type your message in the reply box and click **Send**.

## Closing a request yourself

If your issue is resolved but still showing as open, click **Confirm & Close**. You will be asked for a quick satisfaction rating.

## Reopening a request

If the issue comes back, click **This wasn't resolved — reopen** on the request. This creates a follow-up rather than a brand new request, keeping the history together.`
    },
    {
      slug: "submitting-approval-decision",
      title: "Approving or Rejecting a Request",
      summary: "How to review and make approval decisions on requests that need your sign-off.",
      section_id: sectionMap["approvals"],
      audience: ["staff","agent","workspace_admin","super_admin"],
      is_featured: true,
      sort_order: 1,
      tags: ["approval","approve","reject","decision"],
      content: `# Approving or Rejecting a Request

## When will I be asked to approve something?

Some requests require approval before the relevant team can proceed — for example purchase orders (Finance), flexible work arrangements (HR), or contracts over a certain value (Legal). You will receive an in-app notification when a decision is required.

## How to approve or reject

1. Click the notification or go to **My Requests → Approvals Pending My Decision**
2. Review the full request — all details and attachments are shown
3. Click **Approve** or **Reject**
4. If rejecting, you must enter a reason — the requester will see this
5. Confirm your decision

## What happens next?

- **Approved:** Moves to the next stage. If there are multiple approvers, the next person is notified.
- **Rejected:** The requester is notified with your reason and the request is not progressed.

## Can I change my decision?

Once submitted, approval decisions cannot be changed through the portal. Contact the relevant service team directly if you made an error.`
    },
    {
      slug: "managing-request-queue",
      title: "Managing Your Request Queue",
      summary: "How to filter, sort, pick up and bulk-manage requests in the agent queue.",
      section_id: sectionMap["agent-requests"],
      audience: ["agent","workspace_admin","super_admin"],
      sort_order: 1,
      tags: ["queue","filter","assign","bulk"],
      content: `# Managing Your Request Queue

## Quick filter tabs

Use the tabs at the top of the queue to switch views:

- **All Requests** — everything in the workspace
- **My Requests** — assigned to you personally
- **Unassigned** — no agent assigned yet
- **SLA Breached** — past their resolution deadline
- **Awaiting Approval** — stalled pending a decision

## Filtering and sorting

Use the filter panel to narrow by status, priority, agent, team, service, date range, or SLA status. Filters are cumulative. Click any column header to sort.

## Picking up unassigned requests

Click into an unassigned request and click **Assign to Me** in the right sidebar. The requester is automatically notified.

## Bulk actions

Select multiple requests using the checkboxes. The bulk action bar appears at the bottom. Options: assign to agent or team, change priority, change status, export to CSV.`
    },
    {
      slug: "request-detail-view",
      title: "Working the Request Detail View",
      summary: "A complete guide to the request detail page layout, replying, status changes, and time logging.",
      section_id: sectionMap["agent-requests"],
      audience: ["agent","workspace_admin","super_admin"],
      sort_order: 2,
      tags: ["detail","reply","internal note","resolve","time"],
      content: `# Working the Request Detail View

## Layout overview

Two columns: left (main content — description, fields, activity stream) and right (sidebar — status, SLA, assignment, requester info).

## Responding to a requester

Scroll to the bottom of the activity stream and use the reply composer. Toggle between:

- **Public Reply** — visible to the requester
- **Internal Note** — visible to agents only. Use for team discussion or information you do not want the requester to see.

Use the **Canned Responses** picker (template icon) to insert pre-written responses. Merge fields are substituted automatically.

## Changing status

Click the status badge in the right sidebar or use the transition buttons. Only allowed transitions for your role are shown. Some transitions require a note.

## Putting a request on hold

Use **Put on Hold** when waiting on a third party (not the requester). The SLA clock pauses. Do not use on hold simply because a request is difficult — it is for genuine external dependencies only.

## Resolving a request

Click **Resolve** in the actions toolbar. Enter resolution notes and a closure code. A satisfaction survey is automatically sent to the requester.

## Time logging

Click **Log Time** in the right sidebar. Enter a description and minutes spent. Time entries are visible to agents and workspace admins only.`
    },
    {
      slug: "canned-responses-guide",
      title: "Using Canned Responses",
      summary: "How to insert, personalise and manage canned response templates.",
      section_id: sectionMap["agent-requests"],
      audience: ["agent","workspace_admin","super_admin"],
      sort_order: 3,
      tags: ["canned","template","merge field","response"],
      content: `# Using Canned Responses

## Inserting a canned response

1. Open a request and go to the reply composer
2. Click the template icon (or press \`/\` in the reply area)
3. Type to search by name and click to insert
4. Merge fields are replaced automatically with actual request values
5. Always review and personalise before sending

## Available merge fields

| Field | Replaced with |
|-------|---------------|
| \`{{request_number}}\` | e.g. IT-00142 |
| \`{{requester_name}}\` | Full name |
| \`{{requester_first_name}}\` | First name only |
| \`{{agent_name}}\` | Your full name |
| \`{{priority}}\` | e.g. High |
| \`{{resolution_due}}\` | e.g. Wednesday 19 March at 3:00 PM |
| \`{{workspace_name}}\` | e.g. IT & Digital Services |
| \`{{service_name}}\` | e.g. Password Reset |

## Managing canned responses

Workspace admins can create, edit, and delete canned responses at **[Workspace] Admin → Canned Responses**.`
    },
    {
      slug: "understanding-sla",
      title: "Understanding SLA — A Plain English Guide",
      summary: "What SLAs are, how they're calculated, and what the colour indicators mean.",
      section_id: sectionMap["sla-priorities"],
      audience: ["agent","workspace_admin","super_admin"],
      is_featured: true,
      sort_order: 1,
      tags: ["SLA","service level","business hours","breach"],
      content: `# Understanding SLA — A Plain English Guide

## What is an SLA?

SLA stands for Service Level Agreement — a commitment to respond to and resolve requests within a set timeframe.

## Response SLA vs Resolution SLA

- **Response SLA** — how long before an agent first responds to the requester. Met when an agent sends their first public reply.
- **Resolution SLA** — how long before the request is fully resolved. Met when the request is marked Resolved.

## How SLA times are calculated

SLA times are calculated in **business hours** (8:00 AM – 5:00 PM, Monday to Friday) unless the policy is set to 24/7.

Example: A High priority request created at 4:00 PM Friday. The 8-hour resolution SLA starts then. 1 hour passes before 5:00 PM. The remaining 7 hours carry over to Monday 8:00 AM — resolution is due at 3:00 PM Monday.

## Default priority SLA times

| Priority | Response | Resolution |
|----------|----------|------------|
| Critical | 30 min | 4 hrs |
| High | 1 hr | 8 hrs |
| Medium | 4 hrs | 24 hrs |
| Low | 8 hrs | 48 hrs |

All times are in business hours. Calendar times will be longer.

## SLA indicators

- Green — more than 25% of time remaining
- Amber — less than 25% remaining
- Red — SLA has been breached

## What happens when an SLA is breached?

The request is flagged in the queue, the assigned agent is notified, the team lead is notified, and the breach is logged in reports. It does not automatically reassign the request.

## How to avoid breaches

- Check the **SLA Breached or At Risk** queue at the start of every shift
- Use **On Hold** if you are genuinely waiting on something — this pauses the SLA clock
- Notify your team lead early on complex requests likely to breach`
    },
    {
      slug: "setting-priority",
      title: "Setting Priority Correctly",
      summary: "The impact × urgency matrix and how to apply it consistently.",
      section_id: sectionMap["sla-priorities"],
      audience: ["agent","workspace_admin","super_admin"],
      sort_order: 2,
      tags: ["priority","impact","urgency","critical","high","medium","low"],
      content: `# Setting Priority Correctly

## The priority matrix

Priority is determined by Impact × Urgency:

|  | High Urgency | Medium Urgency | Low Urgency |
|--|-------------|----------------|-------------|
| **High Impact** | Critical | High | Medium |
| **Medium Impact** | High | Medium | Low |
| **Low Impact** | Medium | Low | Low |

## Definitions

**Impact:**
- High — A whole team/department is affected, or one person is fully unable to work
- Medium — A small group is significantly impaired but can partially work
- Low — A minor inconvenience; the person can work around it

**Urgency:**
- High — Must be resolved today; there is a deadline or safety/financial risk
- Medium — Should be resolved this week; causing ongoing but manageable disruption
- Low — Can wait; no immediate business impact

## Important

Do not inflate priority because a requester is frustrated. Priority reflects business impact, not the requester's emotional state. Escalate to your team lead if unsure.

Staff submitting via the portal can only set Low or Medium priority. Agents can adjust up or down after reviewing.`
    },
    {
      slug: "configuring-service-catalogue",
      title: "Configuring Your Service Catalogue",
      summary: "How to set up catalogue groups and services for your workspace.",
      section_id: sectionMap["workspace-admin"],
      audience: ["workspace_admin","super_admin"],
      sort_order: 1,
      tags: ["catalogue","service","group","configure"],
      content: `# Configuring Your Service Catalogue

## Catalogue structure

Two levels: **Catalogue Groups** (e.g. "Hardware") contain **Services** (e.g. "Password Reset").

## Managing groups and services

Go to **[Workspace] Admin → Service Catalogue**.

For each service you can configure:

| Setting | Description |
|---------|-------------|
| Name & Description | What staff see in the portal |
| Active | Toggle off to hide without deleting |
| Visible to Staff | Off = agents only can submit this type |
| Default Priority | Auto-sets when this service is chosen |
| Workflow | Which status workflow applies |
| SLA Policy | Which SLA applies |
| Approval Chain | Required approvals before work begins |
| Form Schema | Custom fields shown to staff on submit |
| Restrict to Departments | Only show to staff in these departments |

## Tips for a good catalogue

- Use plain language — staff do not know IT or HR jargon
- Keep descriptions to 2–3 sentences
- Review the catalogue quarterly and remove unused services
- Check deflection analytics to see which services generate the most requests`
    },
    {
      slug: "building-custom-forms",
      title: "Building Custom Forms",
      summary: "Using the form builder to create custom fields for service requests.",
      section_id: sectionMap["workspace-admin"],
      audience: ["workspace_admin","super_admin"],
      is_featured: true,
      sort_order: 2,
      tags: ["form","field","conditional","builder"],
      content: `# Building Custom Forms

## Accessing the form builder

Go to **[Workspace] Admin → Form Schemas → Create New Schema**.

## Field types

| Type | Use for |
|------|---------|
| Text | Short answers — names, references |
| Textarea | Longer answers — descriptions, justifications |
| Number | Amounts, quantities |
| Date | Single date — start dates, deadlines |
| Select | Choose one from a list |
| Multi-Select | Choose multiple from a list |
| Checkbox | Yes/No or tick-list items |
| Radio | Choose one from a short visible list |
| File Upload | Allow attachment at the field level |
| User Picker | Search and select a PMHC staff member |
| Department Picker | Select a council department |
| Section Heading | Organise long forms with headings (no input) |
| Info Text | Show a note or instruction within the form (no input) |

## Conditional logic

Show or hide fields based on another field's value. Edit the field, toggle **Show only when...**, select the controlling field, operator, and value.

## Best practices

- Only ask for information you actually need
- Use Info Text to explain why sensitive information is being collected
- Test using the **Preview Form** button before making live
- Link the schema to a service under Admin → Service Catalogue → edit service → Form Schema

## Linking to a service

Once saved, go to **Admin → Service Catalogue**, edit the service, and select your form schema from the **Form Schema** dropdown.`
    },
    {
      slug: "setting-up-automation",
      title: "Setting Up Automation Rules",
      summary: "How to create trigger-condition-action automation rules.",
      section_id: sectionMap["workspace-admin"],
      audience: ["workspace_admin","super_admin"],
      sort_order: 3,
      tags: ["automation","rule","trigger","action"],
      content: `# Setting Up Automation Rules

## How rules work

Each rule has three parts:
1. **Trigger** — the event that starts the rule (e.g. "Request Created")
2. **Conditions** — filters that must all be true (e.g. "Service is Password Reset")
3. **Actions** — what happens (e.g. "Assign to Service Desk team")

## Creating a rule

Go to **[Workspace] Admin → Automation → New Rule**. Name it clearly, select a trigger, add conditions, add actions, save, and toggle **Active**.

## Testing

Use **Test Rule** to see which of your last 5 requests would have matched the conditions. No actions execute during a test.

## Common patterns

| Pattern | Trigger | Condition | Action |
|---------|---------|-----------|--------|
| Auto-assign by service | Created | Service = [name] | Assign Team |
| Escalate critical | Created | Priority = Critical | Add Internal Note + Assign Team |
| SLA breach alert | SLA Resolution Breached | (none) | Notify Agent + Team Lead |
| Auto-acknowledge | Created | (none) | Send canned response "Acknowledgement" |

> **Caution:** Rules with notification or status-change actions can generate noise if misconfigured. Always test before enabling.`
    },
    {
      slug: "managing-agents-teams",
      title: "Managing Agents and Teams",
      summary: "Adding agents, assigning roles, creating teams, and managing workspace access.",
      section_id: sectionMap["workspace-admin"],
      audience: ["workspace_admin","super_admin"],
      sort_order: 4,
      tags: ["agent","team","role","workspace"],
      content: `# Managing Agents and Teams

## Adding an agent

Go to **[Workspace] Admin → Agents & Teams → Add Agent**. Search for the staff member by name or email — they must already have a ServiceHub account created by the super admin.

Assign a workspace role:
- **Agent** — handles requests
- **Team Lead** — sees all team requests, accesses reports
- **Workspace Admin** — full configuration access

## Creating teams

Go to **Admin → Agents & Teams → Teams → New Team**. Assign a lead and add members. Teams can be assigned to requests manually or via automation rules.

## Removing an agent

Select the agent and click **Remove from workspace**. This removes workspace access but does not delete their platform account or historical requests.`
    },
    {
      slug: "platform-admin-overview",
      title: "Platform Admin Overview",
      summary: "A guide to the platform administration area for super admins.",
      section_id: sectionMap["platform-admin"],
      audience: ["super_admin"],
      is_featured: true,
      sort_order: 1,
      tags: ["admin","platform","users","workspaces","audit"],
      content: `# Platform Admin Overview

Only users with the **Super Admin** platform role can access Platform Admin. Click **Admin** in the sidebar.

## Key responsibilities

| Area | What you manage |
|------|----------------|
| Users | All platform accounts, roles, reporting access |
| Workspaces | Creating workspaces, enabling modules |
| Org Structure | Council departments and office locations |
| Audit Log | Complete audit trail across the platform |
| Announcements | Platform-wide announcements on the staff portal |
| Email Settings | Outgoing and incoming email configuration |

## Creating a new workspace

New departments can be onboarded without code changes. Go to **Admin → Workspaces → New Workspace**. Configure name, slug, colour, icon, and enabled modules. Then set up agents, teams, catalogue, workflows, SLA, and forms within the workspace.

## Managing users

All staff needing access must have a platform account. Create individually or bulk-import from CSV via **Admin → Users**. All users get the **Staff** role by default. Grant **Super Admin** sparingly — there should be very few.

## The audit log

Every action is logged: request changes, admin config changes, role changes. The log is non-editable and cannot be deleted. Export to CSV for compliance reporting.`
    },
    {
      slug: "configuring-email",
      title: "Configuring Email",
      summary: "Setting up outgoing SMTP, email templates, and incoming email-to-ticket.",
      section_id: sectionMap["platform-admin"],
      audience: ["super_admin"],
      sort_order: 2,
      tags: ["email","SMTP","template","incoming"],
      content: `# Configuring Email

## Outgoing email

Go to **Admin → Email Settings → Outgoing Email**. Enter SMTP settings: host, port (587 for TLS), username, password, from address, and from name. Click **Test Connection** before saving.

## Email templates

Each notification type has an editable template under **Admin → Email Settings → Email Templates**. Templates use the same merge fields as canned responses. Recommended minimum to enable: Request Created, Request Assigned, New Reply, Request Resolved, Approval Required.

## Incoming email (email-to-ticket)

Emails sent to a designated address (e.g. ithelp@pmhc.nsw.gov.au) can be automatically converted to new requests. Go to **Admin → Email Settings → Incoming Email** and enter IMAP settings and the target workspace. Emails are processed every 5 minutes.

> **Note:** Use a dedicated mailbox. Do not use a shared mailbox that receives other email — all emails in the inbox will be processed as requests.`
    },
    {
      slug: "tips-faster-service",
      title: "Tips for Faster Service",
      summary: "Practical tips for staff to get their requests resolved more quickly.",
      section_id: sectionMap["tips"],
      audience: ["staff"],
      is_featured: true,
      sort_order: 1,
      tags: ["tips","faster","screenshot","urgent"],
      content: `# Tips for Getting Faster Service

1. **Be specific in your title.** "Laptop won't connect to wi-fi at Airport office" beats "Internet problem".
2. **Include everything upfront.** Think about what a helper would ask you and include it without being asked.
3. **Attach screenshots of error messages.** Take a screenshot (Windows+Shift+S) and attach it to your request.
4. **Try self-help first for IT issues.** The IT Help Assistant and troubleshooters can solve common IT issues instantly.
5. **Choose the right service.** Pick the closest matching service — it helps the team route your request correctly.

## For urgent matters

- Note clearly in your description if something is stopping you from working entirely
- For business-critical outages affecting multiple staff, call the IT Service Desk as well as lodging a request
- Reserve "urgent" language for genuine emergencies — overuse reduces its effectiveness for everyone

## Following up

- Add a comment to your existing request rather than submitting a new one
- Check your request timeline for updates before following up
- Allow reasonable time: Critical = 4 hours, Medium = 24 business hours`
    },
    {
      slug: "agent-best-practices",
      title: "Best Practices for Agents",
      summary: "Communication, SLA management, request hygiene and escalation guidance for agents.",
      section_id: sectionMap["tips"],
      audience: ["agent","workspace_admin","super_admin"],
      is_featured: true,
      sort_order: 2,
      tags: ["best practice","agent","communication","escalation"],
      content: `# Best Practices for Agents

## Communication

- **Always send a public acknowledgement** when you pick up a request, even if you cannot resolve it immediately.
- **Use internal notes for team discussions** — never put anything in an internal note you would not want the requester to eventually see. All notes are auditable.
- **Write thorough resolution notes** — they help the team handle similar issues in future and feed the knowledge base.

## SLA management

- Check the **SLA Breached or At Risk** queue at the start of every shift.
- Use **On Hold** honestly — it should reflect a genuine external dependency, not a difficult request.
- Notify your team lead before breaching on a complex request, not after.

## Request hygiene

- Resolve requests promptly once work is complete. Do not leave them open "just in case".
- If you inherit a request from a departed colleague, update the assignment and add a handover note.

## Knowledge sharing

- When you resolve a tricky issue, consider whether it should become a KB article.
- If you find yourself writing the same response repeatedly, create a canned response or KB article.

## Escalation

Escalate to your team lead when: you are going to breach SLA on a high/critical request; you need access or resources you do not have; a requester is being abusive or unreasonable. Do not escalate simply because a request is hard.`
    }
  ];

  const { error: artErr } = await supabase
    .from("help_articles")
    .upsert(articles, { onConflict: "slug" });

  if (artErr) return new Response(JSON.stringify({ error: artErr }), { status: 500, headers: corsHeaders });

  return new Response(JSON.stringify({ success: true, sections: sections.length, articles: articles.length }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
