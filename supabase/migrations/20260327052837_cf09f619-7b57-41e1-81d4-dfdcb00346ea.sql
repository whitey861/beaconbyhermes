
-- Staff workspace access table
CREATE TABLE public.staff_workspace_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(profile_id, workspace_id)
);

ALTER TABLE public.staff_workspace_access ENABLE ROW LEVEL SECURITY;

-- Users can read their own access rows
CREATE POLICY "Users read own staff_workspace_access"
  ON public.staff_workspace_access FOR SELECT
  TO authenticated
  USING (profile_id = auth.uid());

-- Super admins can manage all rows
CREATE POLICY "Super admins manage staff_workspace_access"
  ON public.staff_workspace_access FOR ALL
  TO authenticated
  USING (is_super_admin(auth.uid()))
  WITH CHECK (is_super_admin(auth.uid()));

-- Helper function: returns workspace IDs the user can access, or NULL if unrestricted
CREATE OR REPLACE FUNCTION public.get_staff_visible_workspaces(_user_id UUID)
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.staff_workspace_access WHERE profile_id = _user_id)
    THEN (SELECT array_agg(workspace_id) FROM public.staff_workspace_access WHERE profile_id = _user_id)
    ELSE NULL
  END
$$;
