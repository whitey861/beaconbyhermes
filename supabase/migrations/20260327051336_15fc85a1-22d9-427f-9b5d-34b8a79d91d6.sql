
-- Scheduled templates
CREATE TABLE IF NOT EXISTS public.scheduled_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  generates TEXT NOT NULL,
  request_title TEXT,
  request_description TEXT,
  request_itil_type TEXT,
  request_priority TEXT DEFAULT 'medium',
  request_service_id UUID REFERENCES catalogue_services(id),
  request_assigned_to_id UUID REFERENCES profiles(id),
  request_assigned_team_id UUID REFERENCES workspace_teams(id),
  request_custom_fields JSONB DEFAULT '{}',
  request_tags TEXT[],
  change_title TEXT,
  change_description TEXT,
  change_type TEXT,
  change_risk_level TEXT DEFAULT 'low',
  change_priority TEXT DEFAULT 'medium',
  change_assigned_to_id UUID REFERENCES profiles(id),
  change_implementation_plan TEXT,
  change_rollback_plan TEXT,
  change_test_plan TEXT,
  change_business_justification TEXT,
  submitter_id UUID REFERENCES profiles(id),
  total_generated INTEGER DEFAULT 0,
  last_generated_at TIMESTAMPTZ,
  next_run_at TIMESTAMPTZ,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.scheduled_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workspace agents read scheduled_templates"
ON public.scheduled_templates FOR SELECT TO authenticated
USING (is_workspace_agent(auth.uid(), workspace_id) OR is_super_admin(auth.uid()));

CREATE POLICY "Workspace agents manage scheduled_templates"
ON public.scheduled_templates FOR ALL TO authenticated
USING (is_workspace_agent(auth.uid(), workspace_id) OR is_super_admin(auth.uid()))
WITH CHECK (is_workspace_agent(auth.uid(), workspace_id) OR is_super_admin(auth.uid()));

-- Schedule definitions
CREATE TABLE IF NOT EXISTS public.scheduled_template_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES scheduled_templates(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  frequency TEXT NOT NULL,
  interval_value INTEGER DEFAULT 1,
  days_of_week INTEGER[],
  monthly_pattern TEXT,
  monthly_date INTEGER,
  monthly_weekday INTEGER,
  run_time TIME NOT NULL DEFAULT '08:00',
  advance_notice_days INTEGER DEFAULT 0,
  cron_expression TEXT,
  starts_at DATE NOT NULL DEFAULT CURRENT_DATE,
  ends_at DATE,
  skip_on_weekends BOOLEAN DEFAULT false,
  skip_on_public_holidays BOOLEAN DEFAULT false,
  notify_assignee BOOLEAN DEFAULT true,
  notify_team BOOLEAN DEFAULT false,
  notify_additional_ids UUID[],
  next_run_at TIMESTAMPTZ,
  last_run_at TIMESTAMPTZ,
  last_run_outcome TEXT,
  last_run_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.scheduled_template_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Agents read scheduled_template_schedules"
ON public.scheduled_template_schedules FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM scheduled_templates st
  WHERE st.id = scheduled_template_schedules.template_id
  AND (is_workspace_agent(auth.uid(), st.workspace_id) OR is_super_admin(auth.uid()))
));

CREATE POLICY "Agents manage scheduled_template_schedules"
ON public.scheduled_template_schedules FOR ALL TO authenticated
USING (EXISTS (
  SELECT 1 FROM scheduled_templates st
  WHERE st.id = scheduled_template_schedules.template_id
  AND (is_workspace_agent(auth.uid(), st.workspace_id) OR is_super_admin(auth.uid()))
))
WITH CHECK (EXISTS (
  SELECT 1 FROM scheduled_templates st
  WHERE st.id = scheduled_template_schedules.template_id
  AND (is_workspace_agent(auth.uid(), st.workspace_id) OR is_super_admin(auth.uid()))
));

-- Generation log
CREATE TABLE IF NOT EXISTS public.scheduled_generation_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id UUID NOT NULL REFERENCES scheduled_template_schedules(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES scheduled_templates(id),
  scheduled_for TIMESTAMPTZ NOT NULL,
  ran_at TIMESTAMPTZ,
  outcome TEXT,
  generated_request_id UUID REFERENCES requests(id),
  generated_change_id UUID REFERENCES itil_changes(id),
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_schedule_run UNIQUE(schedule_id, scheduled_for)
);

ALTER TABLE public.scheduled_generation_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Agents read scheduled_generation_log"
ON public.scheduled_generation_log FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM scheduled_templates st
  WHERE st.id = scheduled_generation_log.template_id
  AND (is_workspace_agent(auth.uid(), st.workspace_id) OR is_super_admin(auth.uid()))
));

CREATE POLICY "Agents insert scheduled_generation_log"
ON public.scheduled_generation_log FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM scheduled_templates st
  WHERE st.id = scheduled_generation_log.template_id
  AND (is_workspace_agent(auth.uid(), st.workspace_id) OR is_super_admin(auth.uid()))
));

-- Add scheduled fields to requests
ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS is_scheduled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS schedule_id UUID REFERENCES scheduled_template_schedules(id),
  ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ;

-- Add scheduled fields to changes
ALTER TABLE public.itil_changes
  ADD COLUMN IF NOT EXISTS is_scheduled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS schedule_id UUID REFERENCES scheduled_template_schedules(id),
  ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ;
