
-- Help Sections
CREATE TABLE IF NOT EXISTS public.help_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  colour TEXT,
  audience TEXT[] DEFAULT ARRAY['staff'],
  sort_order INTEGER DEFAULT 0,
  is_published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.help_sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All authenticated read help_sections"
ON public.help_sections FOR SELECT TO authenticated
USING (is_published = true);

CREATE POLICY "Super admins manage help_sections"
ON public.help_sections FOR ALL TO authenticated
USING (is_super_admin(auth.uid()));

-- Help Articles
CREATE TABLE IF NOT EXISTS public.help_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT,
  content TEXT NOT NULL,
  section_id UUID REFERENCES help_sections(id),
  audience TEXT[] DEFAULT ARRAY['staff'],
  sort_order INTEGER DEFAULT 0,
  is_published BOOLEAN DEFAULT true,
  is_featured BOOLEAN DEFAULT false,
  views INTEGER DEFAULT 0,
  helpful_count INTEGER DEFAULT 0,
  not_helpful_count INTEGER DEFAULT 0,
  related_article_ids UUID[] DEFAULT '{}',
  video_url TEXT,
  video_thumbnail_url TEXT,
  tags TEXT[],
  last_reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.help_articles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All authenticated read help_articles"
ON public.help_articles FOR SELECT TO authenticated
USING (is_published = true);

CREATE POLICY "Super admins manage help_articles"
ON public.help_articles FOR ALL TO authenticated
USING (is_super_admin(auth.uid()));

-- Help Tooltips
CREATE TABLE IF NOT EXISTS public.help_tooltips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  linked_article_id UUID REFERENCES help_articles(id),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.help_tooltips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All authenticated read help_tooltips"
ON public.help_tooltips FOR SELECT TO authenticated
USING (is_active = true);

CREATE POLICY "Super admins manage help_tooltips"
ON public.help_tooltips FOR ALL TO authenticated
USING (is_super_admin(auth.uid()));

-- Help Search Log
CREATE TABLE IF NOT EXISTS public.help_search_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id),
  query TEXT NOT NULL,
  results_count INTEGER DEFAULT 0,
  clicked_article_id UUID REFERENCES help_articles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.help_search_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users insert own help_search_log"
ON public.help_search_log FOR INSERT TO authenticated
WITH CHECK (profile_id = auth.uid());

CREATE POLICY "Super admins read help_search_log"
ON public.help_search_log FOR SELECT TO authenticated
USING (is_super_admin(auth.uid()));

-- Manual Downloads
CREATE TABLE IF NOT EXISTS public.manual_downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  manual_slug TEXT NOT NULL,
  downloaded_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.manual_downloads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users insert own manual_downloads"
ON public.manual_downloads FOR INSERT TO authenticated
WITH CHECK (downloaded_by = auth.uid());

CREATE POLICY "Super admins read manual_downloads"
ON public.manual_downloads FOR SELECT TO authenticated
USING (is_super_admin(auth.uid()));
