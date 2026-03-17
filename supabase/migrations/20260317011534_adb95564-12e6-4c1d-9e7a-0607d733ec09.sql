
-- Add reporting access flag to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS reporting_access BOOLEAN DEFAULT false;

-- Saved report configurations
CREATE TABLE IF NOT EXISTS public.saved_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  report_type TEXT NOT NULL,
  config JSONB DEFAULT '{}',
  is_shared BOOLEAN DEFAULT false,
  last_run_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.saved_reports ENABLE ROW LEVEL SECURITY;

-- Owner can do anything with their reports
CREATE POLICY "Owners manage own saved_reports"
ON public.saved_reports FOR ALL
TO authenticated
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

-- Super admins can read all
CREATE POLICY "Super admins read all saved_reports"
ON public.saved_reports FOR SELECT
TO authenticated
USING (is_super_admin(auth.uid()));

-- Reporting users can read shared reports
CREATE POLICY "Reporting users read shared saved_reports"
ON public.saved_reports FOR SELECT
TO authenticated
USING (
  is_shared = true AND (
    is_super_admin(auth.uid()) OR
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND reporting_access = true)
  )
);

-- Scheduled report deliveries
CREATE TABLE IF NOT EXISTS public.report_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  saved_report_id UUID NOT NULL REFERENCES saved_reports(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES profiles(id),
  frequency TEXT CHECK (frequency IN ('daily', 'weekly', 'fortnightly', 'monthly')),
  day_of_week INTEGER,
  day_of_month INTEGER,
  send_time TIME DEFAULT '07:00',
  recipient_ids UUID[],
  recipient_emails TEXT[],
  is_active BOOLEAN DEFAULT true,
  last_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.report_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage own report_schedules"
ON public.report_schedules FOR ALL
TO authenticated
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Super admins read all report_schedules"
ON public.report_schedules FOR SELECT
TO authenticated
USING (is_super_admin(auth.uid()));

-- Create helper function for checking reporting access
CREATE OR REPLACE FUNCTION public.has_reporting_access(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND (platform_role = 'super_admin' OR reporting_access = true)
  )
$$;
