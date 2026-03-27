
-- Portal Quick Actions table
CREATE TABLE IF NOT EXISTS public.portal_quick_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  description TEXT,
  icon TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('catalogue_service', 'workspace_portal', 'kb_article', 'external_url')),
  target_service_id UUID REFERENCES public.catalogue_services(id) ON DELETE SET NULL,
  target_workspace_slug TEXT,
  target_kb_article_id UUID REFERENCES public.kb_articles(id) ON DELETE SET NULL,
  target_url TEXT,
  open_in_new_tab BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  restricted_to_department_ids UUID[] DEFAULT '{}',
  badge_text TEXT,
  badge_colour TEXT DEFAULT '#6B7280',
  sort_order INTEGER DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.portal_quick_actions ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read active quick actions
CREATE POLICY "All authenticated read portal_quick_actions"
  ON public.portal_quick_actions FOR SELECT
  TO authenticated
  USING (true);

-- Super admins can manage all quick actions
CREATE POLICY "Super admins manage portal_quick_actions"
  ON public.portal_quick_actions FOR ALL
  TO authenticated
  USING (is_super_admin(auth.uid()))
  WITH CHECK (is_super_admin(auth.uid()));

-- Workspace agents can manage their workspace's quick actions
CREATE POLICY "Workspace agents manage portal_quick_actions"
  ON public.portal_quick_actions FOR ALL
  TO authenticated
  USING (workspace_id IS NOT NULL AND is_workspace_agent(auth.uid(), workspace_id))
  WITH CHECK (workspace_id IS NOT NULL AND is_workspace_agent(auth.uid(), workspace_id));

-- Seed existing hardcoded quick actions
INSERT INTO public.portal_quick_actions
  (label, description, icon, action_type, target_workspace_slug, workspace_id, sort_order, is_active)
SELECT
  q.label, q.description, q.icon, 'workspace_portal', q.ws_slug,
  (SELECT id FROM public.workspaces WHERE slug = q.ws_slug LIMIT 1),
  q.sort_order, true
FROM (VALUES
  ('Password Reset',  'Reset your Windows or email password instantly', 'key-round',  'it',      1),
  ('Report IT Issue', 'Log a fault or technical problem',               'monitor',    'it',      2),
  ('Payroll Enquiry', 'Questions about your pay or payslip',            'wallet',     'payroll', 3),
  ('Leave Query',     'Leave balances, applications and queries',       'calendar',   'hr',      4),
  ('Contract Review', 'Request legal review of a contract',             'file-text',  'legal',   5),
  ('Finance Query',   'Purchase orders, invoices and budget queries',   'landmark',   'finance', 6)
) AS q(label, description, icon, ws_slug, sort_order)
ON CONFLICT DO NOTHING;
