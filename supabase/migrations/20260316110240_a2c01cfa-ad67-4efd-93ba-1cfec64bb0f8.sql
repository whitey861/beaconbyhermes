
-- Notes for ITIL Changes (all notes are internal/agent-only by design)
CREATE TABLE public.itil_change_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  change_id UUID NOT NULL REFERENCES public.itil_changes(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.itil_change_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Agents read change notes" ON public.itil_change_notes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.itil_changes c
      WHERE c.id = itil_change_notes.change_id
        AND (is_workspace_agent(auth.uid(), c.workspace_id) OR is_super_admin(auth.uid()))
    )
  );

CREATE POLICY "Agents insert change notes" ON public.itil_change_notes
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.itil_changes c
      WHERE c.id = itil_change_notes.change_id
        AND (is_workspace_agent(auth.uid(), c.workspace_id) OR is_super_admin(auth.uid()))
    )
  );

-- Notes for ITIL Problems (all notes are internal/agent-only by design)
CREATE TABLE public.itil_problem_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  problem_id UUID NOT NULL REFERENCES public.itil_problems(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.itil_problem_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Agents read problem notes" ON public.itil_problem_notes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.itil_problems p
      WHERE p.id = itil_problem_notes.problem_id
        AND (is_workspace_agent(auth.uid(), p.workspace_id) OR is_super_admin(auth.uid()))
    )
  );

CREATE POLICY "Agents insert problem notes" ON public.itil_problem_notes
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.itil_problems p
      WHERE p.id = itil_problem_notes.problem_id
        AND (is_workspace_agent(auth.uid(), p.workspace_id) OR is_super_admin(auth.uid()))
    )
  );
