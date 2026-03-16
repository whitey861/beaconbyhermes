
-- Add label and sort_order to workflow_statuses if missing
ALTER TABLE public.workflow_statuses ADD COLUMN IF NOT EXISTS label text;
ALTER TABLE public.workflow_statuses ADD COLUMN IF NOT EXISTS sort_order integer DEFAULT 0;

-- Workspace team members junction if not exists
CREATE TABLE IF NOT EXISTS public.workspace_team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.workspace_teams(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now(),
  UNIQUE(team_id, agent_id)
);

ALTER TABLE public.workspace_team_members ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'workspace_team_members' AND policyname = 'All authenticated read team members') THEN
    CREATE POLICY "All authenticated read team members" ON public.workspace_team_members FOR SELECT TO authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'workspace_team_members' AND policyname = 'Workspace agents manage team members') THEN
    CREATE POLICY "Workspace agents manage team members" ON public.workspace_team_members FOR ALL TO authenticated
      USING (EXISTS (SELECT 1 FROM workspace_teams wt WHERE wt.id = workspace_team_members.team_id AND is_workspace_agent(auth.uid(), wt.workspace_id)))
      WITH CHECK (EXISTS (SELECT 1 FROM workspace_teams wt WHERE wt.id = workspace_team_members.team_id AND is_workspace_agent(auth.uid(), wt.workspace_id)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'workspace_team_members' AND policyname = 'Super admins manage team members') THEN
    CREATE POLICY "Super admins manage team members" ON public.workspace_team_members FOR ALL TO authenticated USING (is_super_admin(auth.uid()));
  END IF;
END $$;

-- Avatar storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true) ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Users upload own avatar') THEN
    CREATE POLICY "Users upload own avatar" ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Users update own avatar') THEN
    CREATE POLICY "Users update own avatar" ON storage.objects FOR UPDATE TO authenticated
      USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Anyone can view avatars') THEN
    CREATE POLICY "Anyone can view avatars" ON storage.objects FOR SELECT TO authenticated
      USING (bucket_id = 'avatars');
  END IF;
END $$;
