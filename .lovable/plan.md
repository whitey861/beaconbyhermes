# SAML SSO Auto-Provisioning — New Users Default to Staff

## Goal
When a user signs in via SAML for the first time, Beacon automatically:
- Creates their `profiles` row with `platform_role = 'staff'` (no agent/admin access)
- Populates `full_name`, `email`, `phone`, `job_title`, `department_id`, and `manager_id` from the AD/SAML assertion
- Leaves role elevation (agent, workspace_admin, super_admin) as a manual action in Platform Admin

You handle the EC2 Supabase SAML wiring yourself (cert, IdP metadata, attribute mapping in GoTrue). This plan covers everything Beacon-side.

---

## 1. Database changes (one migration)

Add the AD fields we don't already have, plus a manager link:

```sql
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS manager_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ad_object_id text UNIQUE,    -- AD objectGUID / immutableID
  ADD COLUMN IF NOT EXISTS ad_upn text,                 -- userPrincipalName
  ADD COLUMN IF NOT EXISTS ad_synced_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_profiles_manager_id ON public.profiles(manager_id);
CREATE INDEX IF NOT EXISTS idx_profiles_ad_object_id ON public.profiles(ad_object_id);
```

`department_id` and `job_title` already exist on `profiles`, and `location_id` is there too — we'll reuse them.

## 2. Replace `handle_new_user` trigger

Current trigger only copies email + full_name. Replace it so it:
- Reads SAML attributes from `NEW.raw_user_meta_data` (GoTrue puts the mapped assertion attributes here)
- **Always sets `platform_role = 'staff'`** for fresh rows
- Resolves `department_id` by matching `raw_user_meta_data->>'department'` against `org_departments.name` (case-insensitive)
- Resolves `manager_id` by matching `raw_user_meta_data->>'manager_email'` against an existing `profiles.email`
- Stores `ad_object_id`, `ad_upn`, `phone`, `job_title`

```sql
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
  SELECT id INTO v_dept_id
  FROM public.org_departments
  WHERE lower(name) = lower(meta->>'department')
  LIMIT 1;

  SELECT id INTO v_manager_id
  FROM public.profiles
  WHERE lower(email) = lower(meta->>'manager_email')
  LIMIT 1;

  INSERT INTO public.profiles (
    id, email, full_name, platform_role,
    phone, job_title, department_id, manager_id,
    ad_object_id, ad_upn, ad_synced_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(meta->>'full_name', meta->>'display_name', NEW.email),
    'staff',                              -- always staff on first provision
    meta->>'phone',
    meta->>'job_title',
    v_dept_id,
    v_manager_id,
    meta->>'ad_object_id',
    meta->>'upn',
    now()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
```

## 3. Re-sync on every subsequent SAML login

GoTrue updates `raw_user_meta_data` on each SAML login but does not re-run `handle_new_user`. Add a second trigger on `auth.users UPDATE` that refreshes the AD-sourced fields (but **never** touches `platform_role`):

```sql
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
    RETURN NEW;  -- nothing changed, skip
  END IF;

  SELECT id INTO v_dept_id FROM public.org_departments
    WHERE lower(name) = lower(meta->>'department') LIMIT 1;
  SELECT id INTO v_manager_id FROM public.profiles
    WHERE lower(email) = lower(meta->>'manager_email') LIMIT 1;

  UPDATE public.profiles SET
    full_name      = COALESCE(meta->>'full_name', full_name),
    phone          = COALESCE(meta->>'phone', phone),
    job_title      = COALESCE(meta->>'job_title', job_title),
    department_id  = COALESCE(v_dept_id, department_id),
    manager_id     = COALESCE(v_manager_id, manager_id),
    ad_upn         = COALESCE(meta->>'upn', ad_upn),
    ad_object_id   = COALESCE(meta->>'ad_object_id', ad_object_id),
    ad_synced_at   = now()
    -- intentionally NOT touching platform_role, reporting_access, agent assignments
  WHERE id = NEW.id;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_saml_sync
  AFTER UPDATE OF raw_user_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_from_saml();
```

> Manager resolution can fail on the first login if the manager hasn't logged in yet. The unresolved `manager_email` stays in `raw_user_meta_data`, so a nightly backfill job (optional, can be added later as an edge function on cron) can retry. Not blocking for v1.

## 4. SAML attribute → metadata mapping (you configure on EC2)

In your GoTrue SAML provider config, map these AD attributes to keys inside `raw_user_meta_data`. The trigger expects these exact keys:

| AD / SAML attribute | meta key |
|---|---|
| `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress` | (becomes `auth.users.email`) |
| `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/displayname` | `full_name` |
| `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname` + `surname` | (concat into `full_name` in IdP) |
| `http://schemas.microsoft.com/identity/claims/objectidentifier` | `ad_object_id` |
| `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/upn` | `upn` |
| `phoneNumber` / `telephoneNumber` | `phone` |
| `jobTitle` / `title` | `job_title` |
| `department` | `department` |
| `manager` (their UPN/email) | `manager_email` |

If your IdP attribute names differ I can adjust the trigger.

## 5. Frontend changes — Platform Admin user list

In `src/components/admin/UserManagementTab.tsx`:
- Show new columns: Phone, Department (from `org_departments`), Manager (from joined `profiles`), Last AD Sync.
- Keep the existing role dropdown (`staff` / `super_admin` / + `reporting_access` toggle) and the agent-assignment UI exactly as-is. Super Admins continue to elevate users manually.
- Add a small "AD" badge next to users where `ad_object_id IS NOT NULL` so admins can see which accounts are SSO-provisioned vs locally created.

In `src/pages/ProfilePage.tsx`:
- Render the AD-sourced fields as read-only when `ad_object_id` is set (source of truth is AD).
- Local accounts keep the existing editable behaviour.

## 6. Files I will touch
- New migration (schema + both triggers, replacing `handle_new_user`)
- `src/components/admin/UserManagementTab.tsx` — new columns, AD badge
- `src/pages/ProfilePage.tsx` — read-only AD fields
- `src/hooks/useAuth.tsx` — extend `Profile` interface with `phone`, `manager_id`, `ad_object_id`; add them to the `.select(...)` list
- `mem://auth/role-structure` — append "SAML-provisioned users default to staff; elevation is manual"

No edge functions and no changes to `client.ts`. Everything happens in Postgres triggers, which keeps it backend-agnostic (works the same on Lovable Cloud or your EC2 Supabase).

---

Approve to proceed and I'll run the migration first, then make the UI changes.
