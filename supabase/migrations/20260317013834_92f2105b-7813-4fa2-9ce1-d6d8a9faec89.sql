
-- Track every deflection attempt and outcome
CREATE TABLE IF NOT EXISTS public.deflection_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  profile_id UUID REFERENCES profiles(id),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  entry_point TEXT NOT NULL CHECK (entry_point IN (
    'portal_search','submit_form_title','submit_form_description',
    'ai_assistant','diagnostic_tree','self_service_action'
  )),
  articles_shown UUID[],
  diagnostic_tree_id UUID,
  ai_response_shown BOOLEAN DEFAULT false,
  self_service_shown BOOLEAN DEFAULT false,
  outcome TEXT CHECK (outcome IN (
    'deflected_article','deflected_ai','deflected_diagnostic',
    'deflected_self_service','submitted_anyway','abandoned','pending'
  )),
  article_id_clicked UUID REFERENCES kb_articles(id),
  submitted_request_id UUID REFERENCES requests(id),
  time_spent_seconds INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.deflection_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated insert deflection_events"
  ON public.deflection_events FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Agents and reporting users read deflection_events"
  ON public.deflection_events FOR SELECT TO authenticated
  USING (is_any_workspace_agent(auth.uid()) OR is_super_admin(auth.uid()) OR has_reporting_access(auth.uid()));

CREATE POLICY "Authenticated update own deflection_events"
  ON public.deflection_events FOR UPDATE TO authenticated
  USING (profile_id = auth.uid() OR session_id IS NOT NULL);

-- Self-service actions
CREATE TABLE IF NOT EXISTS public.self_service_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  is_active BOOLEAN DEFAULT true,
  integration_type TEXT CHECK (integration_type IN (
    'simulation','webhook','entra_id','internal_api'
  )) DEFAULT 'simulation',
  integration_config JSONB DEFAULT '{}',
  verification_required TEXT DEFAULT 'none' CHECK (verification_required IN (
    'none','email_otp','manager_approval','security_questions'
  )),
  total_uses INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.self_service_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All authenticated read self_service_actions"
  ON public.self_service_actions FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Super admins and workspace agents manage self_service_actions"
  ON public.self_service_actions FOR ALL TO authenticated
  USING (is_super_admin(auth.uid()) OR is_workspace_agent(auth.uid(), workspace_id));

-- Diagnostic trees
CREATE TABLE IF NOT EXISTS public.diagnostic_trees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  trigger_keywords TEXT[],
  catalogue_service_ids UUID[],
  is_active BOOLEAN DEFAULT true,
  total_starts INTEGER DEFAULT 0,
  total_deflections INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.diagnostic_trees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All authenticated read diagnostic_trees"
  ON public.diagnostic_trees FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Super admins and workspace agents manage diagnostic_trees"
  ON public.diagnostic_trees FOR ALL TO authenticated
  USING (is_super_admin(auth.uid()) OR is_workspace_agent(auth.uid(), workspace_id));

-- Diagnostic nodes
CREATE TABLE IF NOT EXISTS public.diagnostic_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID NOT NULL REFERENCES diagnostic_trees(id) ON DELETE CASCADE,
  node_key TEXT NOT NULL,
  node_type TEXT CHECK (node_type IN ('question','instruction','resolution','escalate')),
  title TEXT NOT NULL,
  body TEXT,
  options JSONB DEFAULT '[]',
  kb_article_id UUID REFERENCES kb_articles(id),
  prefill_title TEXT,
  prefill_description TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(tree_id, node_key)
);

ALTER TABLE public.diagnostic_nodes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All authenticated read diagnostic_nodes"
  ON public.diagnostic_nodes FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Super admins and workspace agents manage diagnostic_nodes"
  ON public.diagnostic_nodes FOR ALL TO authenticated
  USING (is_super_admin(auth.uid()) OR EXISTS (
    SELECT 1 FROM diagnostic_trees dt WHERE dt.id = diagnostic_nodes.tree_id
    AND is_workspace_agent(auth.uid(), dt.workspace_id)
  ));

-- Add deflection stats to KB articles
ALTER TABLE public.kb_articles
  ADD COLUMN IF NOT EXISTS deflection_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shown_in_deflection_count INTEGER DEFAULT 0;

-- AI assistant conversation logs
CREATE TABLE IF NOT EXISTS public.ai_assistant_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  profile_id UUID REFERENCES profiles(id),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  messages JSONB DEFAULT '[]',
  outcome TEXT CHECK (outcome IN ('deflected','escalated','abandoned')),
  submitted_request_id UUID REFERENCES requests(id),
  total_messages INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.ai_assistant_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated insert ai_assistant_logs"
  ON public.ai_assistant_logs FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Agents and reporting users read ai_assistant_logs"
  ON public.ai_assistant_logs FOR SELECT TO authenticated
  USING (is_any_workspace_agent(auth.uid()) OR is_super_admin(auth.uid()) OR has_reporting_access(auth.uid()));

CREATE POLICY "Authenticated update own ai_assistant_logs"
  ON public.ai_assistant_logs FOR UPDATE TO authenticated
  USING (profile_id = auth.uid());
