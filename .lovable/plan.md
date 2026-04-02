

# Plan: Create Full PRD for Beacon

## What
Create a comprehensive Product Requirements Document (PRD) as a Markdown file at `doc/PRD.md` covering the entire Beacon application.

## Approach
Write a single Markdown file that documents all modules, features, user roles, data model, and workflows based on the codebase analysis. This is a static document placed in the repo — no UI changes.

## Document Structure

1. **Executive Summary** — Product name, tagline, organisation, purpose
2. **Product Vision** — What Beacon does, who it serves
3. **User Roles & Permissions** — Staff, Workspace Admin, Super Admin, Agent, External Party
4. **Platform Architecture** — Workspaces (IT, HR, Legal, Finance, Payroll), theming, multi-tenant model
5. **Authentication & Access Control** — Login, magic links, per-user workspace visibility, RLS
6. **Portal (Staff Self-Service)**
   - Workspace grid, search, quick actions, announcements
   - Service catalogue (groups → services → forms)
   - Request submission with deflection (KB articles, diagnostic trees, AI assistant)
   - My Requests view, request detail, CSAT
7. **Agent Module**
   - Dashboard with KPIs and charts
   - Request queue (filters, search, pagination)
   - Request detail (status workflow, SLA, assignment, notes, time tracking, approvals, hold/resolve)
   - Canned responses, automation rules
8. **ITIL Processes**
   - Change Management (create, approval, calendar, scheduling)
   - Problem Management (root cause, known errors, linked requests)
   - Asset Management (CMDB, types, lifecycle)
   - Incident queue
9. **Legal Matter Management**
   - Matter lifecycle (intake → active → resolved → closed → exported)
   - Matter types (contract, litigation, FOI/GIPA, employment, etc.)
   - Documents (upload, versioning, privileged flag, TRIM export metadata)
   - Notes (internal/external, privileged, system-generated)
   - Parties, milestones (statutory deadlines)
   - Four-tier access model (Legal Officer, Department, Executive, External)
   - External access links (UUID tokens, 90-day expiry, public read-only view)
   - Email routing by matter number
   - TRIM/Content Manager export
10. **Knowledge Base** — Categories, articles, visibility, deflection metrics
11. **Deflection & Self-Service**
    - Diagnostic trees, self-service actions, AI assistant (streaming chat)
    - Deflection analytics
12. **SLA Engine** — Policies, business hours, response/resolution targets by priority
13. **Approval Chains** — Multi-step, approver types, sequential/parallel
14. **Scheduled Tasks** — Templates, schedules (cron, daily, weekly, monthly), generation log
15. **Notifications** — In-app notifications, preferences
16. **Reporting & Analytics**
    - Agent reports (volume, SLA, CSAT, backlog aging, catalogue, agent performance, approvals, cross-workspace)
    - Director reports (overview, SLA, CSAT, volume, team, deflection, approvals, saved/scheduled reports)
    - Executive dashboard
17. **Help Centre** — Sections, articles, search, manuals, tooltips
18. **Platform Administration**
    - Workspace management, user management, org structure (departments, locations)
    - Workspace admin (agents/teams, catalogue, workflows, forms, SLA policies, approval chains, quick actions)
    - Data import, audit log
19. **Data Model Summary** — Key tables and relationships
20. **Non-Functional Requirements** — Responsive design, dark mode, keyboard shortcuts, mobile nav

## File to Create
- `doc/PRD.md` — Single comprehensive Markdown document (~3000-4000 words)

