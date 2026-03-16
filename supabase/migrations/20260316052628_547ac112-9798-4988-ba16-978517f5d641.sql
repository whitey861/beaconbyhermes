
-- ============================================================
-- PMHC ServiceHub - Complete Database Schema
-- ============================================================

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- ============================================================
-- ORGANISATIONAL STRUCTURE
-- ============================================================

CREATE TABLE public.org_departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT,
  parent_id UUID REFERENCES org_departments(id),
  head_id UUID, -- FK added after profiles
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT,
  city TEXT DEFAULT 'Port Macquarie',
  state TEXT DEFAULT 'NSW',
  postcode TEXT,
  country TEXT DEFAULT 'Australia',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PROFILES
-- ============================================================

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  display_name TEXT,
  phone TEXT,
  mobile TEXT,
  job_title TEXT,
  department_id UUID REFERENCES org_departments(id),
  location_id UUID REFERENCES locations(id),
  manager_id UUID REFERENCES profiles(id),
  employee_id TEXT,
  avatar_url TEXT,
  is_active BOOLEAN DEFAULT true,
  timezone TEXT DEFAULT 'Australia/Sydney',
  platform_role TEXT DEFAULT 'staff' CHECK (platform_role IN ('super_admin','staff')),
  preferences JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Now add head_id FK on org_departments
ALTER TABLE public.org_departments ADD FOREIGN KEY (head_id) REFERENCES profiles(id);

-- ============================================================
-- WORKSPACES
-- ============================================================

CREATE TABLE public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  colour TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  module_itil_incidents BOOLEAN DEFAULT false,
  module_itil_changes BOOLEAN DEFAULT false,
  module_itil_problems BOOLEAN DEFAULT false,
  module_assets BOOLEAN DEFAULT false,
  module_approvals BOOLEAN DEFAULT true,
  module_sla BOOLEAN DEFAULT true,
  module_kb BOOLEAN DEFAULT true,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.workspace_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_role TEXT DEFAULT 'agent' CHECK (workspace_role IN ('workspace_admin','team_lead','agent')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, profile_id)
);

CREATE TABLE public.workspace_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  lead_id UUID REFERENCES profiles(id),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.workspace_team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES workspace_teams(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(team_id, profile_id)
);

-- ============================================================
-- WORKFLOWS
-- ============================================================

CREATE TABLE public.request_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.workflow_statuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id UUID NOT NULL REFERENCES request_workflows(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  colour TEXT DEFAULT '#6B7280',
  is_initial BOOLEAN DEFAULT false,
  is_resolved BOOLEAN DEFAULT false,
  is_closed BOOLEAN DEFAULT false,
  is_cancelled BOOLEAN DEFAULT false,
  requires_note BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.workflow_transitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id UUID NOT NULL REFERENCES request_workflows(id) ON DELETE CASCADE,
  from_status_id UUID NOT NULL REFERENCES workflow_statuses(id) ON DELETE CASCADE,
  to_status_id UUID NOT NULL REFERENCES workflow_statuses(id) ON DELETE CASCADE,
  allowed_roles TEXT[] DEFAULT ARRAY['agent','team_lead','workspace_admin'],
  label TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workflow_id, from_status_id, to_status_id)
);

-- ============================================================
-- SLA POLICIES
-- ============================================================

CREATE TABLE public.sla_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_default BOOLEAN DEFAULT false,
  response_critical INTEGER DEFAULT 30,
  response_high INTEGER DEFAULT 60,
  response_medium INTEGER DEFAULT 240,
  response_low INTEGER DEFAULT 480,
  resolution_critical INTEGER DEFAULT 240,
  resolution_high INTEGER DEFAULT 480,
  resolution_medium INTEGER DEFAULT 1440,
  resolution_low INTEGER DEFAULT 2880,
  use_business_hours BOOLEAN DEFAULT true,
  business_start TIME DEFAULT '08:00',
  business_end TIME DEFAULT '17:00',
  business_days TEXT[] DEFAULT ARRAY['Mon','Tue','Wed','Thu','Fri'],
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- APPROVAL CHAINS
-- ============================================================

CREATE TABLE public.approval_chains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  approval_mode TEXT DEFAULT 'sequential' CHECK (approval_mode IN ('sequential','parallel','any_one')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.approval_chain_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id UUID NOT NULL REFERENCES approval_chains(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL,
  step_name TEXT,
  approver_type TEXT CHECK (approver_type IN ('specific_person','workspace_role','requesters_manager','department_head')),
  approver_profile_id UUID REFERENCES profiles(id),
  approver_workspace_role TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(chain_id, step_number)
);

-- ============================================================
-- FORM SCHEMAS
-- ============================================================

CREATE TABLE public.form_schemas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.form_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schema_id UUID NOT NULL REFERENCES form_schemas(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  field_key TEXT NOT NULL,
  field_type TEXT NOT NULL CHECK (field_type IN (
    'text','textarea','number','date','datetime',
    'select','multi_select','checkbox','radio',
    'file_upload','user_picker','department_picker',
    'section_heading','info_text'
  )),
  placeholder TEXT,
  help_text TEXT,
  is_required BOOLEAN DEFAULT false,
  is_visible_to_requester BOOLEAN DEFAULT true,
  options JSONB DEFAULT '[]',
  validation_rules JSONB DEFAULT '{}',
  conditional_logic JSONB DEFAULT '{}',
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SERVICE CATALOGUE
-- ============================================================

CREATE TABLE public.catalogue_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  colour TEXT,
  is_active BOOLEAN DEFAULT true,
  is_visible_to_staff BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.catalogue_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES catalogue_groups(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  name TEXT NOT NULL,
  description TEXT,
  short_description TEXT,
  icon TEXT,
  is_active BOOLEAN DEFAULT true,
  is_visible_to_staff BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  workflow_id UUID REFERENCES request_workflows(id),
  default_priority TEXT DEFAULT 'medium' CHECK (default_priority IN ('critical','high','medium','low')),
  default_assigned_team_id UUID REFERENCES workspace_teams(id),
  requires_approval BOOLEAN DEFAULT false,
  approval_chain_id UUID REFERENCES approval_chains(id),
  sla_policy_id UUID REFERENCES sla_policies(id),
  form_schema_id UUID REFERENCES form_schemas(id),
  restricted_to_departments UUID[],
  restricted_to_locations UUID[],
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- REQUESTS
-- ============================================================

CREATE TABLE public.requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number TEXT NOT NULL UNIQUE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  service_id UUID REFERENCES catalogue_services(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical','high','medium','low')),
  itil_type TEXT CHECK (itil_type IN ('incident','service_request')),
  status_id UUID NOT NULL REFERENCES workflow_statuses(id),
  requester_id UUID NOT NULL REFERENCES profiles(id),
  assigned_to_id UUID REFERENCES profiles(id),
  assigned_team_id UUID REFERENCES workspace_teams(id),
  custom_fields JSONB DEFAULT '{}',
  sla_policy_id UUID REFERENCES sla_policies(id),
  response_due_at TIMESTAMPTZ,
  resolution_due_at TIMESTAMPTZ,
  first_responded_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  sla_response_breached BOOLEAN DEFAULT false,
  sla_resolution_breached BOOLEAN DEFAULT false,
  source TEXT DEFAULT 'portal' CHECK (source IN ('portal','email','phone','walk_in','system')),
  org_department_id UUID REFERENCES org_departments(id),
  location_id UUID REFERENCES locations(id),
  on_hold BOOLEAN DEFAULT false,
  hold_reason TEXT,
  hold_started_at TIMESTAMPTZ,
  resolution_notes TEXT,
  closure_code TEXT CHECK (closure_code IN (
    'resolved','resolved_by_user','workaround_provided',
    'no_fault_found','duplicate','not_reproducible','cancelled'
  )),
  approval_status TEXT CHECK (approval_status IN (
    'not_required','pending','approved','rejected'
  )) DEFAULT 'not_required',
  approval_chain_id UUID REFERENCES approval_chains(id),
  csat_rating INTEGER CHECK (csat_rating BETWEEN 1 AND 5),
  csat_comment TEXT,
  csat_submitted_at TIMESTAMPTZ,
  parent_request_id UUID REFERENCES requests(id),
  is_sensitive BOOLEAN DEFAULT false,
  is_confidential BOOLEAN DEFAULT false,
  tags TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ticket number sequences
CREATE SEQUENCE req_it_seq START 1;
CREATE SEQUENCE req_hr_seq START 1;
CREATE SEQUENCE req_lgl_seq START 1;
CREATE SEQUENCE req_fin_seq START 1;
CREATE SEQUENCE req_pay_seq START 1;

-- ============================================================
-- REQUEST ACTIVITY
-- ============================================================

CREATE TABLE public.request_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES profiles(id),
  body TEXT NOT NULL,
  is_internal BOOLEAN DEFAULT false,
  is_solution BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.request_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES requests(id) ON DELETE CASCADE,
  note_id UUID REFERENCES request_notes(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_size INTEGER,
  mime_type TEXT,
  storage_path TEXT NOT NULL,
  uploaded_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.request_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  changed_by UUID NOT NULL REFERENCES profiles(id),
  change_type TEXT CHECK (change_type IN (
    'created','status_change','field_change','assignment',
    'note_added','attachment_added','sla_breach',
    'approval_requested','approved','rejected','hold','unhold'
  )),
  field_name TEXT,
  old_value TEXT,
  new_value TEXT,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.request_watchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(request_id, profile_id)
);

CREATE TABLE public.time_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES profiles(id),
  description TEXT,
  minutes_spent INTEGER NOT NULL,
  logged_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- APPROVAL INSTANCES
-- ============================================================

CREATE TABLE public.approval_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  chain_id UUID NOT NULL REFERENCES approval_chains(id),
  step_number INTEGER NOT NULL,
  step_name TEXT,
  approver_id UUID NOT NULL REFERENCES profiles(id),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','skipped')),
  comments TEXT,
  decided_at TIMESTAMPTZ,
  notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ITIL MODULES
-- ============================================================

CREATE TABLE public.itil_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  change_number TEXT NOT NULL UNIQUE,
  request_id UUID REFERENCES requests(id),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  type TEXT CHECK (type IN ('standard','normal','emergency')),
  status TEXT DEFAULT 'draft' CHECK (status IN (
    'draft','submitted','under_review','approved','rejected',
    'scheduled','in_progress','completed','failed','cancelled'
  )),
  priority TEXT DEFAULT 'medium',
  risk_level TEXT DEFAULT 'medium' CHECK (risk_level IN ('high','medium','low')),
  requester_id UUID NOT NULL REFERENCES profiles(id),
  assigned_to_id UUID REFERENCES profiles(id),
  planned_start TIMESTAMPTZ,
  planned_end TIMESTAMPTZ,
  actual_start TIMESTAMPTZ,
  actual_end TIMESTAMPTZ,
  business_justification TEXT,
  implementation_plan TEXT,
  rollback_plan TEXT,
  test_plan TEXT,
  risk_assessment TEXT,
  impact_assessment TEXT,
  closure_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.itil_change_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  change_id UUID NOT NULL REFERENCES itil_changes(id) ON DELETE CASCADE,
  approver_id UUID NOT NULL REFERENCES profiles(id),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  comments TEXT,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.itil_problems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  problem_number TEXT NOT NULL UNIQUE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT DEFAULT 'open' CHECK (status IN (
    'open','in_progress','known_error','resolved','closed'
  )),
  priority TEXT DEFAULT 'medium',
  assigned_to_id UUID REFERENCES profiles(id),
  assigned_team_id UUID REFERENCES workspace_teams(id),
  root_cause TEXT,
  workaround TEXT,
  permanent_fix TEXT,
  is_known_error BOOLEAN DEFAULT false,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.itil_problem_requests (
  problem_id UUID NOT NULL REFERENCES itil_problems(id) ON DELETE CASCADE,
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY(problem_id, request_id)
);

-- ============================================================
-- ASSETS & CMDB
-- ============================================================

CREATE TABLE public.asset_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  icon TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_tag TEXT UNIQUE,
  name TEXT NOT NULL,
  asset_type_id UUID REFERENCES asset_types(id),
  make TEXT,
  model TEXT,
  serial_number TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN (
    'active','inactive','in_repair','retired','lost','stolen'
  )),
  assigned_to_id UUID REFERENCES profiles(id),
  org_department_id UUID REFERENCES org_departments(id),
  location_id UUID REFERENCES locations(id),
  purchase_date DATE,
  purchase_cost DECIMAL(10,2),
  vendor TEXT,
  warranty_expiry DATE,
  ip_address INET,
  mac_address TEXT,
  operating_system TEXT,
  os_version TEXT,
  notes TEXT,
  custom_fields JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.request_assets (
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY(request_id, asset_id)
);

-- ============================================================
-- KNOWLEDGE BASE
-- ============================================================

CREATE TABLE public.kb_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id),
  name TEXT NOT NULL,
  parent_id UUID REFERENCES kb_categories(id),
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.kb_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id),
  category_id UUID REFERENCES kb_categories(id),
  title TEXT NOT NULL,
  slug TEXT UNIQUE,
  summary TEXT,
  content TEXT NOT NULL,
  author_id UUID REFERENCES profiles(id),
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  visibility TEXT DEFAULT 'agents' CHECK (visibility IN ('agents','all_staff','public')),
  views INTEGER DEFAULT 0,
  helpful_count INTEGER DEFAULT 0,
  not_helpful_count INTEGER DEFAULT 0,
  tags TEXT[],
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- COMMUNICATIONS & NOTIFICATIONS
-- ============================================================

CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES profiles(id),
  workspace_id UUID REFERENCES workspaces(id),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  request_id UUID REFERENCES requests(id),
  is_read BOOLEAN DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.canned_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  body TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT DEFAULT 'info' CHECK (type IN ('info','warning','critical','maintenance')),
  author_id UUID REFERENCES profiles(id),
  is_active BOOLEAN DEFAULT true,
  show_from TIMESTAMPTZ DEFAULT NOW(),
  show_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.automation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  trigger_event TEXT CHECK (trigger_event IN (
    'request_created','request_updated','request_assigned',
    'status_changed','sla_response_breach','sla_resolution_breach',
    'request_resolved','approval_required','approved','rejected'
  )),
  conditions JSONB DEFAULT '[]',
  actions JSONB DEFAULT '[]',
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TRIGGERS FOR updated_at
-- ============================================================

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_org_departments_updated_at BEFORE UPDATE ON public.org_departments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_locations_updated_at BEFORE UPDATE ON public.locations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_workspaces_updated_at BEFORE UPDATE ON public.workspaces FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_workspace_teams_updated_at BEFORE UPDATE ON public.workspace_teams FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_request_workflows_updated_at BEFORE UPDATE ON public.request_workflows FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_sla_policies_updated_at BEFORE UPDATE ON public.sla_policies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_approval_chains_updated_at BEFORE UPDATE ON public.approval_chains FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_form_schemas_updated_at BEFORE UPDATE ON public.form_schemas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_catalogue_groups_updated_at BEFORE UPDATE ON public.catalogue_groups FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_catalogue_services_updated_at BEFORE UPDATE ON public.catalogue_services FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_requests_updated_at BEFORE UPDATE ON public.requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_request_notes_updated_at BEFORE UPDATE ON public.request_notes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_itil_changes_updated_at BEFORE UPDATE ON public.itil_changes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_itil_problems_updated_at BEFORE UPDATE ON public.itil_problems FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_kb_categories_updated_at BEFORE UPDATE ON public.kb_categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_kb_articles_updated_at BEFORE UPDATE ON public.kb_articles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_canned_responses_updated_at BEFORE UPDATE ON public.canned_responses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_announcements_updated_at BEFORE UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_automation_rules_updated_at BEFORE UPDATE ON public.automation_rules FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_assets_updated_at BEFORE UPDATE ON public.assets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- RLS POLICIES
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_transitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sla_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_chains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_chain_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_schemas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalogue_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalogue_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_watchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itil_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itil_change_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itil_problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itil_problem_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canned_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_rules ENABLE ROW LEVEL SECURITY;

-- Security definer function to check platform role
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND platform_role = 'super_admin'
  )
$$;

-- Security definer function to check workspace agent status
CREATE OR REPLACE FUNCTION public.is_workspace_agent(_user_id UUID, _workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_agents
    WHERE profile_id = _user_id AND workspace_id = _workspace_id AND is_active = true
  )
$$;

-- Security definer to check if user is agent in ANY workspace
CREATE OR REPLACE FUNCTION public.is_any_workspace_agent(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_agents
    WHERE profile_id = _user_id AND is_active = true
  )
$$;

-- Security definer to get workspace IDs for an agent
CREATE OR REPLACE FUNCTION public.get_agent_workspace_ids(_user_id UUID)
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(workspace_id), ARRAY[]::UUID[])
  FROM public.workspace_agents
  WHERE profile_id = _user_id AND is_active = true
$$;

-- ============================================================
-- PROFILES POLICIES
-- ============================================================
CREATE POLICY "All authenticated users can read profiles" ON public.profiles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id);

CREATE POLICY "Super admins can update any profile" ON public.profiles
  FOR UPDATE TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- ============================================================
-- REFERENCE TABLE POLICIES (readable by all authenticated)
-- ============================================================
CREATE POLICY "All authenticated read org_departments" ON public.org_departments
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage org_departments" ON public.org_departments
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read locations" ON public.locations
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage locations" ON public.locations
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read workspaces" ON public.workspaces
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage workspaces" ON public.workspaces
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read workspace_agents" ON public.workspace_agents
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage workspace_agents" ON public.workspace_agents
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read workspace_teams" ON public.workspace_teams
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage workspace_teams" ON public.workspace_teams
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read workspace_team_members" ON public.workspace_team_members
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage workspace_team_members" ON public.workspace_team_members
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

-- Workflow config tables
CREATE POLICY "All authenticated read request_workflows" ON public.request_workflows
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage request_workflows" ON public.request_workflows
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read workflow_statuses" ON public.workflow_statuses
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage workflow_statuses" ON public.workflow_statuses
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read workflow_transitions" ON public.workflow_transitions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage workflow_transitions" ON public.workflow_transitions
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read sla_policies" ON public.sla_policies
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage sla_policies" ON public.sla_policies
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read approval_chains" ON public.approval_chains
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage approval_chains" ON public.approval_chains
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read approval_chain_steps" ON public.approval_chain_steps
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage approval_chain_steps" ON public.approval_chain_steps
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read form_schemas" ON public.form_schemas
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage form_schemas" ON public.form_schemas
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read form_fields" ON public.form_fields
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage form_fields" ON public.form_fields
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

-- Catalogue
CREATE POLICY "All authenticated read catalogue_groups" ON public.catalogue_groups
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage catalogue_groups" ON public.catalogue_groups
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read catalogue_services" ON public.catalogue_services
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage catalogue_services" ON public.catalogue_services
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

-- ============================================================
-- REQUESTS POLICIES
-- ============================================================
CREATE POLICY "Requesters see own requests" ON public.requests
  FOR SELECT TO authenticated
  USING (requester_id = auth.uid() AND is_sensitive = false);

CREATE POLICY "Agents see workspace requests" ON public.requests
  FOR SELECT TO authenticated
  USING (workspace_id = ANY(public.get_agent_workspace_ids(auth.uid())));

CREATE POLICY "Super admins see all requests" ON public.requests
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Authenticated users create requests" ON public.requests
  FOR INSERT TO authenticated
  WITH CHECK (requester_id = auth.uid());

CREATE POLICY "Agents update workspace requests" ON public.requests
  FOR UPDATE TO authenticated
  USING (workspace_id = ANY(public.get_agent_workspace_ids(auth.uid())));

CREATE POLICY "Super admins update all requests" ON public.requests
  FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- ============================================================
-- REQUEST NOTES POLICIES
-- ============================================================
CREATE POLICY "Agents see all notes in workspace" ON public.request_notes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.requests r
      WHERE r.id = request_id
      AND (r.workspace_id = ANY(public.get_agent_workspace_ids(auth.uid()))
           OR public.is_super_admin(auth.uid()))
    )
  );

CREATE POLICY "Requesters see non-internal notes" ON public.request_notes
  FOR SELECT TO authenticated
  USING (
    is_internal = false AND
    EXISTS (
      SELECT 1 FROM public.requests r
      WHERE r.id = request_id AND r.requester_id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users create notes" ON public.request_notes
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid());

-- Request attachments, history, watchers, time_entries
CREATE POLICY "Authenticated read request_attachments" ON public.request_attachments
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated insert request_attachments" ON public.request_attachments
  FOR INSERT TO authenticated WITH CHECK (uploaded_by = auth.uid());

CREATE POLICY "Authenticated read request_history" ON public.request_history
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated insert request_history" ON public.request_history
  FOR INSERT TO authenticated WITH CHECK (changed_by = auth.uid());

CREATE POLICY "Authenticated read request_watchers" ON public.request_watchers
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated manage own watchers" ON public.request_watchers
  FOR INSERT TO authenticated WITH CHECK (profile_id = auth.uid());
CREATE POLICY "Authenticated delete own watchers" ON public.request_watchers
  FOR DELETE TO authenticated USING (profile_id = auth.uid());

CREATE POLICY "Agents manage time_entries" ON public.time_entries
  FOR ALL TO authenticated USING (agent_id = auth.uid());
CREATE POLICY "Agents read time_entries in workspace" ON public.time_entries
  FOR SELECT TO authenticated USING (true);

-- Approval instances
CREATE POLICY "Approvers see own approvals" ON public.approval_instances
  FOR SELECT TO authenticated USING (approver_id = auth.uid());
CREATE POLICY "Agents see workspace approvals" ON public.approval_instances
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.requests r
      WHERE r.id = request_id
      AND r.workspace_id = ANY(public.get_agent_workspace_ids(auth.uid()))
    )
  );
CREATE POLICY "Approvers update own approvals" ON public.approval_instances
  FOR UPDATE TO authenticated USING (approver_id = auth.uid());

-- ============================================================
-- ITIL POLICIES
-- ============================================================
CREATE POLICY "IT agents see changes" ON public.itil_changes
  FOR SELECT TO authenticated
  USING (public.is_workspace_agent(auth.uid(), workspace_id) OR public.is_super_admin(auth.uid()));
CREATE POLICY "IT agents manage changes" ON public.itil_changes
  FOR ALL TO authenticated
  USING (public.is_workspace_agent(auth.uid(), workspace_id) OR public.is_super_admin(auth.uid()));

CREATE POLICY "IT agents see change_approvals" ON public.itil_change_approvals
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Approvers manage change_approvals" ON public.itil_change_approvals
  FOR UPDATE TO authenticated USING (approver_id = auth.uid());

CREATE POLICY "IT agents see problems" ON public.itil_problems
  FOR SELECT TO authenticated
  USING (public.is_workspace_agent(auth.uid(), workspace_id) OR public.is_super_admin(auth.uid()));
CREATE POLICY "IT agents manage problems" ON public.itil_problems
  FOR ALL TO authenticated
  USING (public.is_workspace_agent(auth.uid(), workspace_id) OR public.is_super_admin(auth.uid()));

CREATE POLICY "IT agents see problem_requests" ON public.itil_problem_requests
  FOR SELECT TO authenticated USING (true);

-- ============================================================
-- ASSETS POLICIES
-- ============================================================
CREATE POLICY "All agents read asset_types" ON public.asset_types
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage asset_types" ON public.asset_types
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All agents read assets" ON public.assets
  FOR SELECT TO authenticated USING (public.is_any_workspace_agent(auth.uid()) OR public.is_super_admin(auth.uid()));
CREATE POLICY "Super admins manage assets" ON public.assets
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Authenticated read request_assets" ON public.request_assets
  FOR SELECT TO authenticated USING (true);

-- ============================================================
-- KB POLICIES
-- ============================================================
CREATE POLICY "All staff read published kb_categories" ON public.kb_categories
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage kb_categories" ON public.kb_categories
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Staff read published articles" ON public.kb_articles
  FOR SELECT TO authenticated
  USING (
    (visibility = 'all_staff' AND status = 'published')
    OR (visibility = 'agents' AND status = 'published' AND public.is_any_workspace_agent(auth.uid()))
    OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "Super admins manage kb_articles" ON public.kb_articles
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

-- ============================================================
-- NOTIFICATIONS POLICIES
-- ============================================================
CREATE POLICY "Users see own notifications" ON public.notifications
  FOR SELECT TO authenticated USING (recipient_id = auth.uid());
CREATE POLICY "Users update own notifications" ON public.notifications
  FOR UPDATE TO authenticated USING (recipient_id = auth.uid());

-- Canned responses, announcements, automation_rules
CREATE POLICY "Agents read canned_responses" ON public.canned_responses
  FOR SELECT TO authenticated
  USING (public.is_workspace_agent(auth.uid(), workspace_id) OR public.is_super_admin(auth.uid()));
CREATE POLICY "Super admins manage canned_responses" ON public.canned_responses
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "All authenticated read announcements" ON public.announcements
  FOR SELECT TO authenticated USING (is_active = true);
CREATE POLICY "Super admins manage announcements" ON public.announcements
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Agents read automation_rules" ON public.automation_rules
  FOR SELECT TO authenticated
  USING (public.is_workspace_agent(auth.uid(), workspace_id) OR public.is_super_admin(auth.uid()));
CREATE POLICY "Super admins manage automation_rules" ON public.automation_rules
  FOR ALL TO authenticated USING (public.is_super_admin(auth.uid()));

-- ============================================================
-- PROFILE AUTO-CREATE TRIGGER
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
