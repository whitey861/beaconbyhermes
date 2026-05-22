-- Tighten KB article visibility RLS.
--
-- The previous "Staff read published articles" policy had two problems:
--   1. The 'agents' branch used is_any_workspace_agent(auth.uid()), so any
--      agent in any workspace could read another workspace's agent-only
--      articles (HR agents reading IT-only KB, etc).
--   2. There was no branch for visibility = 'public', so articles marked
--      public were unreadable by everyone — including the anon role on the
--      staff portal.
--
-- This migration drops and recreates that policy with proper workspace
-- scoping for 'agents' and an explicit 'public' branch for authenticated
-- users, then adds a separate policy on the anon role so unauthenticated
-- visitors can read published public articles.

DROP POLICY IF EXISTS "Staff read published articles" ON public.kb_articles;

CREATE POLICY "Staff read published articles" ON public.kb_articles
  FOR SELECT TO authenticated
  USING (
    (visibility = 'all_staff' AND status = 'published')
    OR (
      visibility = 'agents'
      AND status = 'published'
      AND public.is_workspace_agent(auth.uid(), workspace_id)
    )
    OR (visibility = 'public' AND status = 'published')
    OR public.is_super_admin(auth.uid())
  );

-- Anon (unauthenticated) readers can see published public articles only.
-- The table-level SELECT grant is required for RLS to be reached at all on
-- the anon role; grant it explicitly so this isn't a no-op on environments
-- where the default privilege wasn't applied.
GRANT SELECT ON public.kb_articles TO anon;

CREATE POLICY "Anon read public articles" ON public.kb_articles
  FOR SELECT TO anon
  USING (visibility = 'public' AND status = 'published');

-- Refresh PostgREST so the new policies are visible via REST.
NOTIFY pgrst, 'reload schema';
