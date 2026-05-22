# CLAUDE.md

Conventions and context for working on the Beacon codebase. Read this before making changes.

## What Beacon is

Beacon is the PMHC internal services platform. It handles helpdesk requests, HR enquiries, legal matters, finance approvals, and payroll queries through a single staff portal. It also exposes a portal for staff to self-serve via knowledge articles, deflection trees, and automation.

Workspaces in Beacon: IT, HR, Legal, Finance, Payroll. Each has its own service catalogue, workflows, agents, and forms, but shares the same core platform.

Original build was on Lovable Cloud. As of May 2026, Beacon runs entirely in AWS ap-southeast-2 under PMHC's AWS account. There are no Lovable Cloud dependencies in the running system.

## Architecture in one paragraph

React/Vite frontend hosted on AWS Amplify. Backend is a self-hosted Supabase stack (GoTrue, PostgREST, Storage, Realtime, Edge Runtime) running as six containers on Amazon ECS Fargate behind an internal Application Load Balancer. PostgreSQL 18 on Amazon RDS. File attachments in Amazon S3. Service discovery via AWS Cloud Map (beacon.local namespace). Secrets in AWS Secrets Manager. Container images in Amazon ECR. All logs in CloudWatch.

## Repo layout

```
/src                  React frontend (Vite)
/supabase/functions   Deno edge functions (custom server-side logic)
/supabase/migrations  Postgres SQL migrations (timestamped)
/public               Static assets served by the frontend
/aws                  AWS infrastructure scripts and task definitions (if present)
```

## Deployment model — critical to understand

Different parts of the codebase deploy differently. Get this wrong and changes won't reach production.

### Frontend (`/src`)
**Auto-deploys.** Amplify watches the `main` branch. Push to main, Amplify builds (`npm install && vite build`), deploys, live in 2-3 minutes.

No manual step needed for: pages, components, hooks, styles, client-side logic.

### Edge functions (`/supabase/functions/*`)
**Does NOT auto-deploy.** The Edge Runtime container has the function code baked in at image build time. After changing a function:

1. Rebuild the edge-runtime container image
2. Push to ECR
3. Register new ECS task definition
4. Update the ECS service

The user runs these steps in CloudShell + Codespaces. Always remind the user that edge function changes need a container rebuild and ask if they want the deploy commands.

### Database migrations (`/supabase/migrations/*`)
**Does NOT auto-apply.** New migration files need to be applied to RDS manually via psql. After applying:
```sql
NOTIFY pgrst, 'reload schema';
```
to refresh PostgREST's schema cache, otherwise the new tables/columns won't be visible via the REST API.

Always create migrations using the Supabase naming convention: `YYYYMMDDHHmmss_description.sql`.

### Backend service upgrades (GoTrue, PostgREST, Storage, Realtime versions)
Rare. Only when a Supabase upstream release is needed. Same workflow as edge functions: rebuild image, push to ECR, update ECS service.

## Tech stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui components, React Router, React Query, Supabase JS client
- **Backend (managed)**: Self-hosted Supabase services on Fargate
- **Database**: PostgreSQL 18 with extensions: pgcrypto, uuid-ossp, pgjwt (if installed)
- **Edge functions**: Deno, TypeScript, imports from esm.sh and deno.land/std

## AWS infrastructure reference

- AWS account: `445160885335`
- Region: `ap-southeast-2`
- VPC: `vpc-0c22741028b98ef9d` (172.25.128.0/18)
- RDS endpoint: `pmhc-beacon-prod-db.cpgq4ua4imv8.ap-southeast-2.rds.amazonaws.com`
- ECS cluster: `pmhc-beacon-prod`
- Internal ALB: `pmhc-web-apps-prod-alb`
- S3 bucket: `pmhc-beacon-storage`
- ECR registry: `445160885335.dkr.ecr.ap-southeast-2.amazonaws.com`
- Amplify app: `d2ej1adbf6zpo`
- App URL (internal): `https://beacon.pmhc.nsw.gov.au` (redirects to Amplify)
- Amplify URL: `https://main.d2ej1adbf6zpo.amplifyapp.com`
- Cloud Map namespace: `beacon.local`
- Secrets Manager: `pmhc/beacon/app-UpbI6H`

## Coding conventions

### TypeScript & React
- Functional components with hooks. No class components.
- Use named exports for components, default export only for pages.
- Co-locate component files with their styles and tests where possible.
- Use shadcn/ui components consistently. Don't introduce new UI libraries.
- Tailwind for styling. No CSS modules, no styled-components.
- Use React Query for server state. Avoid useEffect for data fetching.
- Forms: react-hook-form with zod validation.

### Supabase client
- Use the singleton client from `src/integrations/supabase/client.ts`. Don't create new clients.
- Prefer typed queries. Generate types after migration changes.
- For edge function calls, use `supabase.functions.invoke('function-name', { body: {...} })`.

### Edge functions (Deno)
- Always wrap handlers in CORS headers (see existing functions for the standard block).
- Use the service role key for admin operations, anon key for user-context operations.
- Never log secrets or JWT contents.
- Return JSON responses with consistent shape: `{ success: true, ... }` or `{ error: '...' }`.

### Database
- Every table needs RLS enabled and at least one policy.
- New tables: add an `updated_at` column with the standard trigger.
- Use UUIDs for primary keys: `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`.
- Always add `created_at timestamptz DEFAULT now()`.
- Foreign keys should have explicit `ON DELETE` behaviour.
- Don't use `service_role` from client code. Service role is for edge functions and admin scripts only.

### Naming
- Tables: snake_case, plural (`workflow_statuses`, not `WorkflowStatus`)
- Columns: snake_case (`workspace_id`, not `workspaceId`)
- React components: PascalCase (`RequestForm.tsx`)
- Functions and variables: camelCase
- Edge functions: kebab-case folder names (`seed-test-users`)

## Workspace data model

Each workspace has:
- A `request_workflows` row with `is_default=true` and a set of `workflow_statuses`
- Catalogue: `catalogue_groups` containing `catalogue_services`
- Optional `form_schemas` linked from services
- `workspace_agents` for staff who work the queue
- `workspace_teams` for groupings within a workspace

When seeding a new workspace, ensure all of the above are created or the request form will fail with "Cannot determine initial status."

## Authentication notes

- Auth uses GoTrue with JWT. JWT secret is in Secrets Manager.
- `auth.users` rows for new users must have `aud=''` (empty string), not `'authenticated'`. This is a GoTrue v2 quirk specific to our self-hosted setup. The GoTrue admin API handles this correctly; manual SQL inserts don't.
- Confirmation, recovery, and email_change token columns must be non-NULL empty strings (`''`), not NULL.
- PostgREST JWT secret is stored as the raw HMAC string in Secrets Manager, no `d:` prefix needed for the Supabase fork.

## Common gotchas

- **service_role bypass**: `service_role` has `BYPASSRLS` set. Use it carefully in edge functions; it sees everything.
- **CORS**: If adding new headers to client requests, update the proxy's `Access-Control-Allow-Headers` list and rebuild the proxy container.
- **Edge function URLs from inside the VPC**: Edge Runtime can't reach `beacon.pmhc.nsw.gov.au` (it goes outside the VPC). For internal Supabase calls from edge functions, use `http://proxy.beacon.local` via the `SUPABASE_URL` env var.
- **Schema cache**: After any migration that changes tables, columns, or functions, run `NOTIFY pgrst, 'reload schema';` or PostgREST won't see the changes.
- **Hardcoded UUIDs in seed functions**: Some legacy seed functions (e.g. `seed-legal-matters`) have UUIDs from the original Lovable environment. These will fail FK constraints. Don't try to fix them by adding rows with those UUIDs; rewrite the function to look up real IDs.

## Test users

For development and testing the login flow:
- `admin@pmhc.test` (super admin)
- `it.agent@pmhc.test`
- `hr.agent@pmhc.test`
- `legal.agent@pmhc.test`
- `staff@pmhc.test`

All passwords: `Test1234!`. Quick-login buttons on the login page in dev mode.

## Writing and UX conventions

These apply to all user-facing text in the app (button labels, form helper text, error messages, knowledge articles, email templates):

- Plain Australian English. Australian spelling throughout: organise, customise, colour, catalogue, fulfil, programme (for TV/training), program (for software).
- Active voice. "We've sent your request" not "Your request has been sent".
- No em dashes. Use commas, colons, or restructure the sentence.
- Direct and concise. Don't pad with "Please note that" or "It is important to".
- Sentence case for buttons and headings, not title case. "Submit request" not "Submit Request".
- Don't apologise unnecessarily ("Sorry, but..."). State what happened and what to do.
- Forms: helper text is short and specific. Don't repeat the field label.

## When making changes

- Read the existing code in the area first. Match the patterns you find.
- For database changes, create a migration file. Don't ALTER tables directly.
- For new edge functions, copy the structure of an existing one (CORS block, env vars, response shape).
- After making changes that affect the API surface, regenerate the Supabase types if the project uses generated types.
- Mention deployment steps the user needs to take after the change. Don't assume they remember whether something auto-deploys.

## What not to do

- Don't add new third-party SaaS dependencies. Beacon's value is data sovereignty; new external services undermine that.
- Don't add new package dependencies without a clear reason. Prefer the libraries already in package.json.
- Don't disable RLS to "make it work". Fix the policy instead.
- Don't bypass the schema cache reload after migrations. The user will think the migration failed.
- Don't reproduce or paraphrase the GoTrue, PostgREST, or Storage source code; they're upstream projects.
- Don't store secrets in the repo or in environment files. Use Secrets Manager.

## Contact

This repo is owned by the PMHC Digital Technology, Communications and Customer Service division. Primary maintainer: Paul White (CIO).
