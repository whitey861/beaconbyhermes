
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS manager_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ad_object_id text,
  ADD COLUMN IF NOT EXISTS ad_upn text,
  ADD COLUMN IF NOT EXISTS ad_synced_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_ad_object_id_unique
  ON public.profiles(ad_object_id) WHERE ad_object_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_profiles_manager_id ON public.profiles(manager_id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_dept_id uuid;
  v_manager_id uuid;
BEGIN
  IF meta ? 'department' THEN
    SELECT id INTO v_dept_id
    FROM public.org_departments
    WHERE lower(name) = lower(meta->>'department')
    LIMIT 1;
  END IF;

  IF meta ? 'manager_email' THEN
    SELECT id INTO v_manager_id
    FROM public.profiles
    WHERE lower(email) = lower(meta->>'manager_email')
    LIMIT 1;
  END IF;

  INSERT INTO public.profiles (
    id, email, full_name, platform_role,
    phone, job_title, department_id, manager_id,
    ad_object_id, ad_upn, ad_synced_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(meta->>'full_name', meta->>'display_name', NEW.email),
    'staff',
    meta->>'phone',
    meta->>'job_title',
    v_dept_id,
    v_manager_id,
    meta->>'ad_object_id',
    meta->>'upn',
    CASE WHEN meta ? 'ad_object_id' THEN now() ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_profile_from_saml()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_dept_id uuid;
  v_manager_id uuid;
BEGIN
  IF meta = COALESCE(OLD.raw_user_meta_data, '{}'::jsonb) THEN
    RETURN NEW;
  END IF;

  IF NOT (meta ? 'ad_object_id' OR meta ? 'upn' OR meta ? 'department' OR meta ? 'manager_email' OR meta ? 'phone' OR meta ? 'job_title') THEN
    RETURN NEW;
  END IF;

  IF meta ? 'department' THEN
    SELECT id INTO v_dept_id FROM public.org_departments
      WHERE lower(name) = lower(meta->>'department') LIMIT 1;
  END IF;

  IF meta ? 'manager_email' THEN
    SELECT id INTO v_manager_id FROM public.profiles
      WHERE lower(email) = lower(meta->>'manager_email') LIMIT 1;
  END IF;

  UPDATE public.profiles SET
    full_name      = COALESCE(meta->>'full_name', full_name),
    phone          = COALESCE(meta->>'phone', phone),
    job_title      = COALESCE(meta->>'job_title', job_title),
    department_id  = COALESCE(v_dept_id, department_id),
    manager_id     = COALESCE(v_manager_id, manager_id),
    ad_upn         = COALESCE(meta->>'upn', ad_upn),
    ad_object_id   = COALESCE(meta->>'ad_object_id', ad_object_id),
    ad_synced_at   = now()
  WHERE id = NEW.id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_saml_sync ON auth.users;
CREATE TRIGGER on_auth_user_saml_sync
  AFTER UPDATE OF raw_user_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_from_saml();
