-- Tighten storage RLS on the legal-documents bucket.
--
-- The original policies in 20260331005752 used is_any_workspace_agent(), which
-- granted read/write/delete access to anyone who was an agent of *any*
-- workspace. That allowed e.g. an HR or IT agent to read every legal document
-- in S3. The legal team's documents must be scoped to legal-workspace agents
-- (and super admins) only.
--
-- legal_matter_documents.storage_path follows the convention
-- `${matter_id}/${timestamp}_${filename}` (see src/pages/LegalMatterDetailPage.tsx).
-- We use the first path segment to look up the matter and check that the
-- caller is an agent of the matter's workspace. On INSERT the document row
-- does not exist yet, so we must derive workspace from the path rather than
-- joining through legal_matter_documents.

DROP POLICY IF EXISTS "Legal agents upload documents" ON storage.objects;
DROP POLICY IF EXISTS "Legal agents read documents" ON storage.objects;
DROP POLICY IF EXISTS "Legal agents delete documents" ON storage.objects;

CREATE POLICY "Legal workspace agents upload documents"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'legal-documents' AND (
      is_super_admin(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.legal_matters lm
        WHERE lm.id::text = split_part(storage.objects.name, '/', 1)
          AND is_workspace_agent(auth.uid(), lm.workspace_id)
      )
    )
  );

CREATE POLICY "Legal workspace agents read documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'legal-documents' AND (
      is_super_admin(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.legal_matters lm
        WHERE lm.id::text = split_part(storage.objects.name, '/', 1)
          AND is_workspace_agent(auth.uid(), lm.workspace_id)
      )
    )
  );

CREATE POLICY "Legal workspace agents delete documents"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'legal-documents' AND (
      is_super_admin(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.legal_matters lm
        WHERE lm.id::text = split_part(storage.objects.name, '/', 1)
          AND is_workspace_agent(auth.uid(), lm.workspace_id)
      )
    )
  );

NOTIFY pgrst, 'reload schema';
