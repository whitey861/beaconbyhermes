ALTER TABLE public.requests ADD COLUMN IF NOT EXISTS matter_reference text;
ALTER TABLE public.requests ADD COLUMN IF NOT EXISTS delegation_level text;