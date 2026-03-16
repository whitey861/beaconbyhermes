-- Allow agents to manage KB articles in their workspace
CREATE POLICY "Agents manage workspace kb_articles"
ON public.kb_articles FOR ALL TO authenticated
USING (is_workspace_agent(auth.uid(), workspace_id))
WITH CHECK (is_workspace_agent(auth.uid(), workspace_id));

-- Allow agents to manage KB categories in their workspace  
CREATE POLICY "Agents manage workspace kb_categories"
ON public.kb_categories FOR ALL TO authenticated
USING (is_workspace_agent(auth.uid(), workspace_id))
WITH CHECK (is_workspace_agent(auth.uid(), workspace_id));

-- Allow agents to manage workspace announcements
CREATE POLICY "Agents manage workspace announcements"
ON public.announcements FOR ALL TO authenticated
USING (is_workspace_agent(auth.uid(), workspace_id))
WITH CHECK (is_workspace_agent(auth.uid(), workspace_id));