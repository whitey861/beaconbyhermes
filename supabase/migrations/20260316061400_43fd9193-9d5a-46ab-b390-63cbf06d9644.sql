-- Allow workspace agents to manage automation_rules in their workspace
CREATE POLICY "Agents manage workspace automation_rules"
  ON public.automation_rules FOR ALL
  TO authenticated
  USING (is_workspace_agent(auth.uid(), workspace_id))
  WITH CHECK (is_workspace_agent(auth.uid(), workspace_id));

-- Allow workspace agents to manage canned_responses in their workspace
CREATE POLICY "Agents manage workspace canned_responses"
  ON public.canned_responses FOR ALL
  TO authenticated
  USING (is_workspace_agent(auth.uid(), workspace_id))
  WITH CHECK (is_workspace_agent(auth.uid(), workspace_id));

-- Allow agents to insert notifications (for creating notifications programmatically)
CREATE POLICY "Agents insert notifications"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
