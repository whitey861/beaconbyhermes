
-- Allow IT agents to insert change approvals
CREATE POLICY "IT agents insert change_approvals" ON public.itil_change_approvals
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM itil_changes c
    WHERE c.id = itil_change_approvals.change_id
    AND is_workspace_agent(auth.uid(), c.workspace_id)
  )
);

-- Allow agents to insert problem_requests links
CREATE POLICY "IT agents insert problem_requests" ON public.itil_problem_requests
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM itil_problems p
    WHERE p.id = itil_problem_requests.problem_id
    AND is_workspace_agent(auth.uid(), p.workspace_id)
  )
);

-- Allow agents to delete problem_requests links
CREATE POLICY "IT agents delete problem_requests" ON public.itil_problem_requests
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM itil_problems p
    WHERE p.id = itil_problem_requests.problem_id
    AND is_workspace_agent(auth.uid(), p.workspace_id)
  )
);

-- Allow agents to insert request_assets links
CREATE POLICY "Agents insert request_assets" ON public.request_assets
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM requests r
    WHERE r.id = request_assets.request_id
    AND (r.workspace_id = ANY(get_agent_workspace_ids(auth.uid())))
  )
);

-- Allow agents to delete request_assets links
CREATE POLICY "Agents delete request_assets" ON public.request_assets
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM requests r
    WHERE r.id = request_assets.request_id
    AND (r.workspace_id = ANY(get_agent_workspace_ids(auth.uid())))
  )
);

-- Allow IT agents to manage assets (insert/update)
CREATE POLICY "IT agents insert assets" ON public.assets
FOR INSERT TO authenticated
WITH CHECK (is_any_workspace_agent(auth.uid()));

CREATE POLICY "IT agents update assets" ON public.assets
FOR UPDATE TO authenticated
USING (is_any_workspace_agent(auth.uid()));
