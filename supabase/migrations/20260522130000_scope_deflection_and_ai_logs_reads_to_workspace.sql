-- Tighten read policies on deflection_events and ai_assistant_logs so workspace
-- agents only see rows from their own workspace. Super admins and users with
-- reporting access (profiles.reporting_access = true) keep cross-workspace read.
--
-- Motivation: ai_assistant_logs.messages contains free-text staff entered into
-- the AI assistant (potentially passwords typed by mistake, HR grievances, legal
-- questions). Previously any workspace agent could read every workspace's logs.

DROP POLICY IF EXISTS "Agents and reporting users read deflection_events"
  ON public.deflection_events;

CREATE POLICY "Agents and reporting users read deflection_events"
  ON public.deflection_events FOR SELECT TO authenticated
  USING (
    is_workspace_agent(auth.uid(), workspace_id)
    OR is_super_admin(auth.uid())
    OR has_reporting_access(auth.uid())
  );

DROP POLICY IF EXISTS "Agents and reporting users read ai_assistant_logs"
  ON public.ai_assistant_logs;

CREATE POLICY "Agents and reporting users read ai_assistant_logs"
  ON public.ai_assistant_logs FOR SELECT TO authenticated
  USING (
    is_workspace_agent(auth.uid(), workspace_id)
    OR is_super_admin(auth.uid())
    OR has_reporting_access(auth.uid())
  );

NOTIFY pgrst, 'reload schema';
