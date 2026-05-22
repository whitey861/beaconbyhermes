-- Bug fixes for the Change Management workflow:
--   1. Junction table itil_change_requests for many-to-many linking between changes and requests
--   2. Trigger to block changes leaving 'draft' without valid planned_start / planned_end


-- ============================================================
-- 1. Junction table: itil_change_requests
-- ============================================================
CREATE TABLE public.itil_change_requests (
  change_id UUID NOT NULL REFERENCES itil_changes(id) ON DELETE CASCADE,
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  linked_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (change_id, request_id)
);

CREATE INDEX itil_change_requests_request_idx ON public.itil_change_requests (request_id);

ALTER TABLE public.itil_change_requests ENABLE ROW LEVEL SECURITY;

-- Mirror itil_problem_requests: any authenticated user can read; only workspace IT agents
-- (those who can see the underlying change) can insert/delete.
CREATE POLICY "IT agents see change_requests" ON public.itil_change_requests
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "IT agents insert change_requests" ON public.itil_change_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM itil_changes c
      WHERE c.id = itil_change_requests.change_id
      AND (is_workspace_agent(auth.uid(), c.workspace_id) OR is_super_admin(auth.uid()))
    )
  );

CREATE POLICY "IT agents delete change_requests" ON public.itil_change_requests
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM itil_changes c
      WHERE c.id = itil_change_requests.change_id
      AND (is_workspace_agent(auth.uid(), c.workspace_id) OR is_super_admin(auth.uid()))
    )
  );


-- ============================================================
-- 2. Planned-dates guard on itil_changes
--
-- Block transitions out of 'draft' unless planned_start and planned_end
-- are populated and ordered. Only fires on the transition itself so existing
-- non-draft rows with legacy NULLs remain editable.
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_change_planned_dates()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Cancellation is always allowed (drafts can be abandoned without scheduling).
  IF NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  -- On INSERT, only enforce if the row is created outside draft.
  IF TG_OP = 'INSERT' AND NEW.status <> 'draft' THEN
    IF NEW.planned_start IS NULL
       OR NEW.planned_end IS NULL
       OR NEW.planned_end <= NEW.planned_start THEN
      RAISE EXCEPTION 'Scheduled start and end dates are required (end must be after start) before a change can leave draft status'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  -- On UPDATE, enforce on the draft -> non-draft transition.
  IF TG_OP = 'UPDATE' AND OLD.status = 'draft' AND NEW.status <> 'draft' THEN
    IF NEW.planned_start IS NULL
       OR NEW.planned_end IS NULL
       OR NEW.planned_end <= NEW.planned_start THEN
      RAISE EXCEPTION 'Scheduled start and end dates are required (end must be after start) before a change can leave draft status'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_change_planned_dates_trigger
  BEFORE INSERT OR UPDATE OF status, planned_start, planned_end
  ON public.itil_changes
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_change_planned_dates();


-- Refresh PostgREST so the new table and policies are visible via REST.
NOTIFY pgrst, 'reload schema';
