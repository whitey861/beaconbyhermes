-- Storage bucket for knowledge base article images (screenshots, diagrams,
-- and images pasted in when migrating approved solutions from ManageEngine).
--
-- The bucket is public-read because article bodies are stored as HTML with
-- <img src="..."> tags rendered directly in the portal; signed URLs would
-- expire and break stored articles. Object paths are
-- `${workspace_id}/${uuid}.${ext}`, so URLs are unguessable.
--
-- Writes are scoped to agents of the workspace named in the first path
-- segment (mirroring the "Agents manage workspace kb_articles" policy) or
-- super admins, so an HR agent can't write images into the IT workspace's
-- folder.

INSERT INTO storage.buckets (id, name, public) VALUES ('kb-images', 'kb-images', true) ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Workspace agents upload kb images') THEN
    CREATE POLICY "Workspace agents upload kb images" ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'kb-images' AND (
          public.is_super_admin(auth.uid())
          OR public.is_workspace_agent(auth.uid(), (storage.foldername(name))[1]::uuid)
        )
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Workspace agents update kb images') THEN
    CREATE POLICY "Workspace agents update kb images" ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'kb-images' AND (
          public.is_super_admin(auth.uid())
          OR public.is_workspace_agent(auth.uid(), (storage.foldername(name))[1]::uuid)
        )
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Workspace agents delete kb images') THEN
    CREATE POLICY "Workspace agents delete kb images" ON storage.objects FOR DELETE TO authenticated
      USING (
        bucket_id = 'kb-images' AND (
          public.is_super_admin(auth.uid())
          OR public.is_workspace_agent(auth.uid(), (storage.foldername(name))[1]::uuid)
        )
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Anyone can view kb images') THEN
    CREATE POLICY "Anyone can view kb images" ON storage.objects FOR SELECT TO authenticated, anon
      USING (bucket_id = 'kb-images');
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
