# Beacon — Product Requirements Document

**Product**: Beacon  
**Tagline**: Find. Guide. Resolve.  
**Organisation**: Port Macquarie-Hastings Council  
**Version**: 1.0  
**Last Updated**: April 2026

---

## 1. Executive Summary

Beacon is an internal service management platform purpose-built for Port Macquarie-Hastings Council. It provides a unified portal where council staff can submit requests, access knowledge resources, and track issues across multiple service areas — while giving internal agents the tools to manage, triage, and resolve those requests efficiently.

The platform consolidates IT service management, HR requests, legal matter management, finance, and payroll into a single, workspace-based architecture with role-based access control, SLA tracking, approval workflows, and comprehensive reporting.

---

## 2. Product Vision

### Problem
Council staff currently navigate fragmented systems to raise requests across different departments. Each department maintains separate tools, leading to inconsistent service experiences, poor visibility, and no unified reporting.

### Solution
Beacon provides:
- A **single portal** where staff submit requests to any department
- **Workspace isolation** so each department manages its own catalogue, workflows, and SLA policies
- **Self-service deflection** tools (knowledge base, diagnostic troubleshooters, AI assistant) to resolve issues before a ticket is created
- **ITIL-aligned processes** for change, problem, and asset management
- A dedicated **Legal Matter Management** module for council legal work
- **Director-level reporting** across all workspaces

---

## 3. User Roles & Permissions

| Role | Description | Access |
|------|-------------|--------|
| **Staff** | Any council employee | Portal, submit requests, view own requests, knowledge base, help centre |
| **Agent** | Workspace team member who processes requests | Agent dashboard, request queue, ITIL tools (within assigned workspace) |
| **Workspace Admin** | Agent with admin rights for their workspace | All agent features + workspace settings (catalogue, SLA, forms, workflows, teams) |
| **Super Admin** | Platform administrator | All features + platform admin (user management, all workspaces, org structure, audit log) |
| **External Party** | Non-staff user accessing a legal matter via token link | Read-only view of a single legal matter (documents, notes, ability to add comments) |

### Role Storage
- **Platform role** (`platform_role`): Stored on the `profiles` table — values: `staff`, `super_admin`
- **Workspace role** (`workspace_role`): Stored on `workspace_agents` — values: `agent`, `admin`, `workspace_admin`
- **Reporting access** (`reporting_access`): Boolean flag on `profiles` granting access to director-level reports

### Per-User Workspace Visibility
Staff users can be assigned specific workspaces via the `staff_workspace_access` table. If no assignments exist, the user sees all workspaces (backward-compatible default). Super admins always see all workspaces.

---

## 4. Platform Architecture

### Workspaces
Beacon uses a multi-workspace model. Each workspace represents a council department or service area:

| Workspace | Short Name | Colour | Description |
|-----------|-----------|--------|-------------|
| Information Technology | IT | Steel Blue (#2563EB) | IT support, hardware, software, network |
| Human Resources | HR | Green (#16A34A) | Leave, onboarding, training, policies |
| Legal Services | Legal | Deep Cobalt (#1E3A8A) | Contracts, litigation, FOI/GIPA, compliance |
| Finance | Finance | Amber (#D97706) | Invoices, budgets, accounts |
| Payroll | Payroll | Violet (#7C3AED) | Pay queries, salary adjustments |

Each workspace has:
- Its own **service catalogue** (groups → services)
- **Custom forms** per service
- **Workflow statuses** (configurable per workspace)
- **SLA policies** with per-priority response/resolution targets
- **Approval chains**
- **Agent teams** with role-based assignment
- **Theming** (sidebar colours, accent colours applied via CSS custom properties)

### Theming
Each workspace defines a colour theme applied dynamically via CSS custom properties (`--ws-primary-rgb`, `--ws-accent-rgb`). The platform itself uses a dark navy theme (`#0F2D54`) for loading screens and branding.

---

## 5. Authentication & Access Control

### Authentication Methods
- **Email + password** sign-in/sign-up
- **Magic link** (passwordless email OTP)
- Quick-login buttons available on the login page for testing environments

### Row-Level Security (RLS)
All database tables use Supabase RLS policies to enforce access control at the database level. Key patterns:
- Staff can only read/write their own requests
- Agents can read/write requests within their assigned workspace
- Super admins have full access
- External parties can only access matters via valid, non-expired access tokens

---

## 6. Portal (Staff Self-Service)

### 6.1 Portal Home (`/portal`)
The portal is the primary landing page for staff users. It displays:

- **Workspace grid**: Cards for each workspace the user can access, showing the workspace name, icon, colour, and description. Clicking navigates to the workspace catalogue.
- **Search bar**: Cross-workspace search across services and knowledge base articles
- **Quick actions**: Configurable shortcut cards (e.g. "Report a Broken PC", "Request Leave") that link to specific services, KB articles, or external URLs
- **Announcements**: Active announcements from any workspace, displayed as dismissable banners (types: info, warning, urgent, maintenance)
- **Recent requests**: The user's most recent requests with status badges
- **Popular KB articles**: Top-viewed knowledge base articles

### 6.2 Workspace Catalogue (`/portal/:workspaceSlug`)
Displays the service catalogue for a specific workspace:
- **Catalogue groups**: Collapsible sections (e.g. "Hardware", "Software", "Access & Accounts")
- **Services**: Cards within each group showing service name, short description, and icon
- Clicking a service navigates to the request submission form
- Services can be restricted by department or location (staff outside the restriction don't see them)

### 6.3 Request Submission (`/portal/:workspaceSlug/:serviceId/new`)
The submission flow includes **deflection** — before showing the form, the system attempts to resolve the issue:
1. **Knowledge base suggestions**: Articles matching the request title
2. **Diagnostic troubleshooters**: Step-by-step decision trees that may resolve the issue
3. **AI assistant**: Streaming chat powered by AI that attempts to help before escalating

If the user proceeds past deflection, the submission form appears:
- Standard fields: title, description, priority
- **Dynamic form fields**: Custom fields defined per service (text, select, checkbox, date, file upload, etc.)
- Conditional field visibility based on other field values
- On submission, the system creates the request, fires any automation rules, and initiates approval chains if configured

### 6.4 My Requests (`/my-requests`)
A paginated list of all requests submitted by the current user, with:
- Status badges (colour-coded)
- Priority indicators
- Date created and last updated
- Click-through to request detail

### 6.5 Request Detail (`/portal/requests/:requestId`)
Staff view of their request showing:
- Current status with visual workflow progress
- SLA indicators (response/resolution met or overdue)
- Conversation thread (staff replies + agent responses)
- Attached files
- Approval status (if applicable)
- CSAT rating prompt (when resolved)

---

## 7. Agent Module

### 7.1 Agent Dashboard (`/agent/dashboard`)
KPI cards and charts for the current workspace:
- Open requests count, SLA compliance %, average resolution time
- Request volume over time (line chart)
- Requests by priority (bar chart)
- Requests by status (donut chart)

### 7.2 Request Queue (`/agent/requests`)
The primary work surface for agents:
- **Filters**: Status, priority, assigned agent, assigned team, date range
- **Search**: Full-text search across request titles and descriptions
- **Pagination**: Server-side pagination with configurable page size
- **Bulk actions**: Assign, change status, change priority
- **Quick view**: Expandable row detail without full page navigation

### 7.3 Request Detail — Agent View (`/agent/requests/:id`)
Full request management interface with a **two-column layout**:

**Main content (left)**:
- Request title, description, custom form field responses
- Conversation timeline (staff messages, agent notes, system events)
- Rich text editor for replies (with canned response picker)
- Agent internal notes (not visible to requester)
- Time tracking entries

**Right sidebar**:
- **Status panel**: Current status badge, action buttons (resolve, hold, escalate), status transition controls
- **SLA panel**: Response and resolution SLA progress bars with colour-coded indicators (met = green, at risk = amber, breached = red)
- **Assignment**: Assigned agent, assigned team (with change controls)
- **Details**: Priority, requester info, created/updated dates
- **Approval status**: If an approval chain is active, shows each step and its status
- **Related items**: Linked changes, problems, assets

### 7.4 Agent Tools
- **Canned Responses** (`/agent/canned-responses`): Pre-written reply templates per workspace
- **Automation Rules** (`/agent/automation`): Trigger-based rules that auto-assign, auto-respond, or change priority based on conditions
- **Knowledge Base Editor** (`/agent/kb`): Create and manage KB articles within the workspace
- **Announcement Management** (`/agent/announcements`): Create announcements shown on the staff portal

---

## 8. ITIL Processes

### 8.1 Change Management
Full ITIL change management lifecycle:

- **Change List** (`/agent/changes`): Filterable list of all changes in the workspace
- **Create Change** (`/agent/changes/new`): Form with type (standard, normal, emergency), priority, risk level, business justification, implementation plan, rollback plan, test plan
- **Change Detail** (`/agent/changes/:id`): Full detail view with status progression (draft → submitted → approved → scheduled → implementing → completed/failed/cancelled)
- **Change Calendar** (`/agent/changes/calendar`): Visual calendar showing planned and scheduled changes
- **Change Approvals**: Approvers can approve/reject with comments
- **Scheduling**: Changes can be linked to scheduled task templates for recurring execution

### 8.2 Problem Management
- **Problem List** (`/agent/problems`): All problems in the workspace
- **Create Problem** (`/agent/problems/new`): Title, description, priority, assigned team/agent
- **Problem Detail** (`/agent/problems/:id`): 
  - Root cause analysis
  - Workaround documentation
  - Permanent fix details
  - Known error flag (marks the problem as a documented known issue)
  - Linked requests (many requests can be linked to one problem)
  - Notes timeline

### 8.3 Asset Management (CMDB)
- **Asset List** (`/agent/assets`): Filterable, searchable asset register
- **Create Asset** (`/agent/assets/new`): Name, type, make/model, serial number, asset tag, assigned user, location, department, purchase details, warranty, custom fields
- **Asset Detail** (`/agent/assets/:id`): Full asset record with edit capability
- **Asset Types**: Configurable types (laptop, desktop, monitor, printer, server, phone, etc.)
- **Status lifecycle**: Active, in storage, in repair, retired, disposed

### 8.4 Incident Queue (`/agent/incidents`)
Filtered view of the request queue showing only high-priority and critical requests requiring immediate attention.

---

## 9. Legal Matter Management

A dedicated module for council's legal services team, accessible at `/agent/matters`.

### 9.1 Matter Lifecycle
Matters progress through these statuses:
- **Intake** → **Active** → **Pending External** / **Pending Client** / **Under Review** → **Resolved** → **Closed** → **Exported** (to TRIM)

### 9.2 Matter Types
- Contract, Legal Advice, Employment, Planning, FOI/GIPA, Litigation, Compliance, Property, Insurance, Procurement, Governance, Other

### 9.3 Matter Detail (`/agent/matters/:id`)
Tabbed interface with:

**Overview tab**:
- Matter metadata (number, type, status, priority, risk level)
- Dates (date opened, date closed, limitation date, next review)
- Financial (estimated/actual cost)
- Related request link
- TRIM reference and export metadata
- Email routing address (matter-specific email for correspondence)

**Documents tab**:
- Upload documents with metadata (type, description, privileged flag, version)
- Document types: Contract Draft, Contract Final, Correspondence, Advice, Court Document, Evidence, Email, Minutes, Policy, Report, Invoice, Other
- Privileged documents are flagged and restricted
- TRIM export metadata (container reference, export date, exported by)

**Notes tab**:
- Chronological timeline of notes
- Note types: General, Advice, File Note, Attendance Note, Decision
- Internal/external visibility flag
- Privileged flag
- System-generated notes (status changes, document additions, external views)

**Parties tab**:
- Add/manage parties involved in the matter
- Party roles: Client Department, Opposing Party, Witness, Expert, Counsel, Other

**Milestones tab**:
- Track key dates and deadlines
- Milestone types: Statutory Deadline, Court Date, Filing Deadline, Review Date, Settlement Date, Expiry Date, Other
- Status: Pending, Completed, Overdue, Waived

**Right sidebar**:
- Status panel with action buttons
- Assignment (legal officer, team)
- Access management panel (see below)

### 9.4 Four-Tier Access Model
Access to each matter is controlled via the `legal_matter_access` table:

| Tier | Access Level | Description |
|------|-------------|-------------|
| **Legal Officer** | `legal_officer` | Full read/write, can manage access, mark privileged |
| **Department** | `department` | Read access to non-privileged items, can add notes |
| **Executive** | `executive` | Read-only, can view cost/risk summaries |
| **External** | `external` | Read non-privileged documents/notes via token link, can add comments |

The Access Management Panel in the matter detail sidebar allows:
- Adding new access entries (select profile, access tier, optional external name/email/expiry)
- Editing existing access (change tier, toggle active/inactive)
- Removing access
- Generating external access links

### 9.5 External Access Links
- Generated via the Access Management Panel for `external` tier entries
- Each link contains a UUID `access_token` — URL format: `/external/matter/:token`
- Links expire after a configurable period (default 90 days)
- External view page (`ExternalMatterViewPage`):
  - Minimal chrome — no sidebar, no navigation
  - Header: "Beacon Legal Services — Port Macquarie-Hastings Council"
  - Shows expiry date
  - Read-only access to non-privileged documents and notes
  - Comment form (if `can_add_notes = true`) — creates notes with `is_internal = false` and `author_external_name` set
  - Every external view is logged as a system note

### 9.6 TRIM/Content Manager Integration
- Matters can be marked as "exported" with a TRIM container reference
- Documents can have TRIM export metadata (container ref, export date, exported by)
- Export status is tracked but the actual TRIM integration is manual/external

---

## 10. Knowledge Base

### Internal KB (`/knowledge`)
- **Categories**: Organized by workspace, each category has a name, description, and icon
- **Articles**: Rich text content with title, summary, tags, and visibility setting (internal, public, agents-only)
- **Deflection metrics**: Each article tracks views, helpful/not-helpful votes, and deflection count (how many times it prevented a ticket)
- Staff-facing KB at `/knowledge` with category browsing and article detail

### Agent KB Management (`/agent/kb`)
- Agents can create, edit, and publish articles within their workspace
- Article statuses: draft, published, archived
- Rich text editor with formatting tools

---

## 11. Deflection & Self-Service

### Diagnostic Trees
Configurable decision trees that guide users through troubleshooting steps:
- **Admin** (`DeflectionAdminPage`): Create trees with nodes (question, solution, escalate)
- **Engine** (`DiagnosticTreeEngine`): Interactive step-by-step UI for staff
- Nodes can link to KB articles, pre-fill request forms, or provide resolution steps
- Trees track starts and successful deflections

### AI Assistant
- Streaming chat interface powered by AI models
- Presented during request submission as a deflection option
- Can answer questions using workspace context and KB articles
- Logs all conversations for analytics (session ID, message count, outcome)

### Self-Service Actions
- Configurable self-service flows (e.g. "Reset my password", "Map a network drive")
- Step-by-step instructions presented inline

### Deflection Analytics
Dashboard showing:
- Total deflection events, deflection rate
- Breakdown by entry point (KB, troubleshooter, AI, self-service)
- Time saved estimates

---

## 12. SLA Engine

### SLA Policies
Each workspace can define multiple SLA policies, assignable to catalogue services. A policy defines:
- **Response time targets** (in minutes) per priority: Critical, High, Medium, Low
- **Resolution time targets** (in minutes) per priority: Critical, High, Medium, Low
- **Business hours**: Toggle for business-hours-only calculation
  - Business start/end time (e.g. 08:30–17:00)
  - Business days (e.g. Mon–Fri)

### SLA Calculation
The SLA engine (`src/lib/sla.ts`) calculates:
- **Due date**: Start time + target minutes (skipping non-business hours if configured)
- **Status**: Met (completed within target), At Risk (>75% elapsed), Breached (overdue)
- **Elapsed time**: Business minutes consumed so far

### Display
- SLA progress bars in request detail views
- Colour coding: Green (met), Amber (at risk), Red (breached)
- SLA compliance percentages in dashboards and reports

---

## 13. Approval Chains

### Configuration
Approval chains are defined per workspace and linked to catalogue services:
- **Chain**: Named approval process with mode (sequential or parallel)
- **Steps**: Ordered steps, each with:
  - Step name
  - Approver type: specific profile, workspace role, or requester's manager
  - Step number (determines order in sequential mode)

### Runtime
When a request is submitted for a service with `requires_approval = true`:
1. Approval instances are created for each step
2. Approvers are notified
3. Each approver can approve or reject with comments
4. In sequential mode, the next step only activates after the previous is approved
5. In parallel mode, all steps activate simultaneously
6. Request proceeds only when all steps are approved

### Approval Response Page (`/portal/approvals/:approvalId`)
Standalone page where approvers can review request details and approve/reject.

---

## 14. Scheduled Tasks

### Templates
Pre-defined task templates that can be scheduled for automatic request creation:
- Template defines: title, description, workspace, service, priority, assigned team
- Templates can be linked to ITIL changes

### Schedules
Each template can have multiple schedules:
- **Frequency types**: Daily, weekly, monthly, cron expression
- **Configuration**: Day of week, day of month, time of day
- **Active/inactive** toggle

### Execution
The schedule engine (`useScheduleEngine`) runs client-side and:
- Checks for due schedules on page load
- Creates requests automatically based on templates
- Logs generation events in `scheduled_generation_log`

---

## 15. Notifications

### In-App Notifications (`/notifications`)
- Bell icon in header with unread count badge
- Notification list with read/unread state
- Types: request updates, approval requests, SLA warnings, system alerts

### Notification Preferences (`/profile/notifications`)
- Per-category toggle (email, in-app) for different notification types
- Stored in user profile preferences

---

## 16. Reporting & Analytics

### Agent Reports (`/agent/reports`)
Available to agents within their workspace:
- **Request Volume**: Trends over time with breakdown by priority/status
- **SLA Compliance**: Response and resolution SLA performance
- **CSAT**: Customer satisfaction scores and trends
- **Backlog Aging**: Age distribution of open requests
- **Catalogue Analysis**: Request volume by service/group
- **Agent Performance**: Individual agent metrics
- **Approval Performance**: Approval chain completion times
- **Cross-Workspace**: Multi-workspace comparison (super admin only)

### Director Reports (`/director-reports`)
Available to users with `reporting_access = true`:
- **Overview**: High-level KPIs across all workspaces
- **SLA**: Cross-workspace SLA compliance
- **CSAT**: Organisation-wide satisfaction
- **Volume**: Request trends and forecasting
- **Team**: Team workload and capacity
- **Deflection**: Self-service and deflection analytics
- **Approvals**: Approval backlog and performance
- **Saved Reports**: Save filter configurations for quick access
- **Scheduled Reports**: Configure automatic report generation

### Executive Dashboard (`/reports/executive`)
High-level summary dashboard for executive leadership.

### Export
Reports can be exported as CSV or PDF via the report export utility (`src/lib/reportExport.ts`).

---

## 17. Help Centre

### Staff-Facing Help (`/help`)
- **Sections**: Organised topic areas (e.g. "Getting Started", "Submitting Requests", "Agent Guide")
- **Articles**: Rich text articles within sections, with search and navigation
- **Search**: Full-text search across all help content with search logging
- **Manuals**: Full printable manual view (`/help/manuals/:slug`) with print-optimised CSS
- **Audience targeting**: Articles can be targeted to specific audiences (staff, agents, admins)
- **Featured articles**: Highlighted on the help centre home page

### Contextual Help
- **Help tooltips**: Page-specific help tips shown in a slide-out panel
- **Linked articles**: Tooltips can link to full help articles

### Help Admin (`/admin/help`)
- Create and manage help sections and articles
- Manage contextual tooltips
- View search analytics (what staff search for, click-through rates)

---

## 18. Platform Administration

### Platform Admin (`/platform-admin`) — Super Admin Only

**Users Tab**:
- View all platform users with search and filters
- Edit user profile: name, email, platform role, department, location, job title
- Manage workspace access assignments (per-user workspace visibility)
- View user's agent assignments

**Workspaces Tab**:
- Create, edit, activate/deactivate workspaces
- Configure workspace metadata: name, short name, slug, colour, icon, description, sort order

**Org Structure Tab**:
- Manage **departments**: Name, code, parent department (hierarchical)
- Manage **locations**: Name, address, is-active flag

**Quick Actions Tab**:
- Create and manage platform-wide quick action shortcuts shown on the portal

**Audit Log Tab**:
- View system audit events (user actions, configuration changes)

### Workspace Admin (`/agent/admin`) — Workspace Admin Only

**Agents & Teams**:
- Add/remove agents to the workspace
- Assign workspace roles (agent, admin, workspace_admin)
- Create and manage teams
- Assign agents to teams

**Catalogue**:
- Manage catalogue groups and services
- Configure forms, default assignment, default priority, approval chain, SLA policy per service
- Set visibility and department/location restrictions

**Workflows**:
- Define custom status workflows with ordered statuses
- Each status has: name, colour, is-terminal flag

**Forms**:
- Create form schemas with custom fields
- Field types: text, textarea, select, multi-select, checkbox, date, number, file
- Conditional logic, validation rules, help text

**SLA Policies**:
- Create and edit SLA policies
- Define per-priority response and resolution targets
- Configure business hours

**Approval Chains**:
- Create multi-step approval workflows
- Configure approver type per step

**Quick Actions**:
- Workspace-specific quick action shortcuts

### Data Import (`/admin/import`)
- CSV import for bulk request creation
- Import run logging with row-level success/error tracking
- Source system tagging

---

## 19. Data Model Summary

### Core Tables
| Table | Purpose |
|-------|---------|
| `profiles` | User profiles (synced from auth) |
| `workspaces` | Service area definitions |
| `workspace_agents` | Agent-workspace assignments with roles |
| `workspace_teams` | Teams within workspaces |
| `staff_workspace_access` | Per-user portal workspace visibility |

### Service Catalogue
| Table | Purpose |
|-------|---------|
| `catalogue_groups` | Service groupings within a workspace |
| `catalogue_services` | Individual services with configuration |
| `form_schemas` | Custom form definitions |
| `form_fields` | Fields within a form schema |

### Requests & Workflow
| Table | Purpose |
|-------|---------|
| `requests` | All service requests |
| `request_workflows` | Workspace workflow definitions |
| `workflow_statuses` | Status steps within a workflow |
| `request_notes` | Conversation entries on requests |
| `request_time_entries` | Time tracking on requests |

### Approvals
| Table | Purpose |
|-------|---------|
| `approval_chains` | Approval workflow definitions |
| `approval_chain_steps` | Steps within an approval chain |
| `approval_instances` | Runtime approval records per request |

### ITIL
| Table | Purpose |
|-------|---------|
| `itil_changes` | Change records |
| `itil_change_approvals` | Change approval records |
| `itil_change_notes` | Notes on changes |
| `itil_problems` | Problem records |
| `itil_problem_notes` | Notes on problems |
| `itil_problem_requests` | Problem-request links |
| `assets` | CMDB asset records |
| `asset_types` | Asset type definitions |

### Legal
| Table | Purpose |
|-------|---------|
| `legal_matters` | Matter records |
| `legal_matter_documents` | Documents attached to matters |
| `legal_matter_notes` | Notes on matters |
| `legal_matter_parties` | Parties involved in matters |
| `legal_matter_milestones` | Key dates and deadlines |
| `legal_matter_access` | Access control entries with tiers |

### Knowledge & Deflection
| Table | Purpose |
|-------|---------|
| `kb_articles` | Knowledge base articles |
| `kb_categories` | KB categories |
| `diagnostic_trees` | Troubleshooter tree definitions |
| `diagnostic_nodes` | Nodes within diagnostic trees |
| `deflection_events` | Deflection tracking events |
| `ai_assistant_logs` | AI chat session logs |

### Platform
| Table | Purpose |
|-------|---------|
| `announcements` | Portal announcements |
| `notifications` | In-app notifications |
| `sla_policies` | SLA policy definitions |
| `automation_rules` | Automation rule definitions |
| `canned_responses` | Pre-written reply templates |
| `help_sections` | Help centre sections |
| `help_articles` | Help centre articles |
| `help_tooltips` | Contextual help tooltips |
| `org_departments` | Department hierarchy |
| `locations` | Office locations |
| `audit_log` | System audit trail |

---

## 20. Non-Functional Requirements

### Responsive Design
- Full desktop experience with collapsible sidebar navigation
- Tablet-optimised layouts
- Mobile experience with bottom navigation bar, mobile header, and touch-optimised controls

### Dark Mode
- System-preference-aware dark mode toggle
- All components use semantic design tokens for consistent theming

### Keyboard Shortcuts
- Global keyboard shortcuts for common actions (search, navigation)
- Shortcut overlay accessible via `?` key

### Performance
- Client-side routing with React Router
- React Query for server state management with caching
- Lazy loading and pagination for large data sets
- Optimistic updates where appropriate

### Security
- Row-Level Security on all database tables
- JWT-based authentication via Supabase Auth
- SECURITY DEFINER functions for role checks (prevents RLS recursion)
- External access tokens with expiry dates
- No sensitive data in client-side storage

### Accessibility
- Semantic HTML structure
- ARIA labels on interactive elements
- Keyboard-navigable interface
- Sufficient colour contrast in both light and dark modes

---

*End of document*
