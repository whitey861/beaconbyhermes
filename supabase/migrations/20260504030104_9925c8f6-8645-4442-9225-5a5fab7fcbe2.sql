ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS cpu text,
  ADD COLUMN IF NOT EXISTS ram text,
  ADD COLUMN IF NOT EXISTS cost_centre text;