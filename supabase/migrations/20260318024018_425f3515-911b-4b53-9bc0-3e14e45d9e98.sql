
-- Import tracking tables
CREATE TABLE IF NOT EXISTS public.import_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  imported_by UUID NOT NULL REFERENCES profiles(id),
  source_system TEXT DEFAULT 'manageengine',
  filename TEXT,
  total_rows INTEGER DEFAULT 0,
  imported INTEGER DEFAULT 0,
  skipped INTEGER DEFAULT 0,
  errors INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.import_row_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES import_runs(id) ON DELETE CASCADE,
  row_number INTEGER,
  source_id TEXT,
  outcome TEXT,
  request_id UUID REFERENCES requests(id),
  message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add legacy columns to requests
ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS legacy_source TEXT,
  ADD COLUMN IF NOT EXISTS legacy_id TEXT;

CREATE INDEX IF NOT EXISTS idx_requests_legacy_id ON requests(legacy_id)
  WHERE legacy_id IS NOT NULL;

-- RLS for import_runs
ALTER TABLE public.import_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super admins manage import_runs"
ON public.import_runs FOR ALL TO authenticated
USING (is_super_admin(auth.uid()))
WITH CHECK (is_super_admin(auth.uid()));

-- RLS for import_row_log
ALTER TABLE public.import_row_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super admins manage import_row_log"
ON public.import_row_log FOR ALL TO authenticated
USING (is_super_admin(auth.uid()))
WITH CHECK (is_super_admin(auth.uid()));

-- Allow super admins to insert requests with any requester_id
CREATE POLICY "Super admins insert requests"
ON public.requests FOR INSERT TO authenticated
WITH CHECK (is_super_admin(auth.uid()));
