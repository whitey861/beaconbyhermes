
-- Tighten insert policies to require profile_id match
DROP POLICY IF EXISTS "Authenticated insert deflection_events" ON public.deflection_events;
CREATE POLICY "Authenticated insert deflection_events"
  ON public.deflection_events FOR INSERT TO authenticated
  WITH CHECK (profile_id IS NULL OR profile_id = auth.uid());

DROP POLICY IF EXISTS "Authenticated update own deflection_events" ON public.deflection_events;
CREATE POLICY "Authenticated update own deflection_events"
  ON public.deflection_events FOR UPDATE TO authenticated
  USING (profile_id IS NULL OR profile_id = auth.uid());

DROP POLICY IF EXISTS "Authenticated insert ai_assistant_logs" ON public.ai_assistant_logs;
CREATE POLICY "Authenticated insert ai_assistant_logs"
  ON public.ai_assistant_logs FOR INSERT TO authenticated
  WITH CHECK (profile_id IS NULL OR profile_id = auth.uid());
