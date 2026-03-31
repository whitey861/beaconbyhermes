
-- Legal matter register
CREATE TABLE IF NOT EXISTS public.legal_matters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  matter_number TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  matter_type TEXT NOT NULL CHECK (matter_type IN (
    'contract','legal_advice','employment','planning','foi_gipa',
    'litigation','compliance','property','insurance','procurement','governance','other'
  )),
  status TEXT NOT NULL DEFAULT 'intake' CHECK (status IN (
    'intake','active','pending_external','pending_client','under_review','resolved','closed','exported'
  )),
  priority TEXT DEFAULT 'medium' CHECK (priority IN ('critical','high','medium','low')),
  origin TEXT DEFAULT 'manual' CHECK (origin IN ('manual', 'beacon_request')),
  source_request_id UUID REFERENCES requests(id),
  assigned_to_id UUID NOT NULL REFERENCES profiles(id),
  requesting_department_id UUID REFERENCES org_departments(id),
  requesting_contact_id UUID REFERENCES profiles(id),
  received_date DATE DEFAULT CURRENT_DATE,
  target_completion_date DATE,
  actual_completion_date DATE,
  statutory_deadline DATE,
  statutory_deadline_type TEXT,
  outcome TEXT CHECK (outcome IN (
    'advice_provided','contract_executed','contract_declined','resolved_negotiation',
    'resolved_litigation','foi_released','foi_refused','foi_partial',
    'no_action_required','referred_external','withdrawn','other'
  )),
  outcome_summary TEXT,
  is_confidential BOOLEAN DEFAULT true,
  is_privileged BOOLEAN DEFAULT false,
  trim_export_requested_at TIMESTAMPTZ,
  trim_export_completed_at TIMESTAMPTZ,
  trim_export_filename TEXT,
  trim_container_reference TEXT,
  trim_classification TEXT,
  estimated_cost DECIMAL(10,2),
  actual_cost DECIMAL(10,2),
  external_counsel_engaged BOOLEAN DEFAULT false,
  external_counsel_name TEXT,
  external_counsel_firm TEXT,
  custom_fields JSONB DEFAULT '{}',
  tags TEXT[],
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sequence for matter numbers
CREATE SEQUENCE IF NOT EXISTS legal_matter_seq START 1;

-- Matter access control
CREATE TABLE IF NOT EXISTS public.legal_matter_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES profiles(id),
  access_type TEXT NOT NULL CHECK (access_type IN ('legal_officer','department','management','external')),
  external_email TEXT,
  external_token TEXT,
  external_token_expires_at TIMESTAMPTZ,
  external_name TEXT,
  can_view_documents BOOLEAN DEFAULT true,
  can_add_notes BOOLEAN DEFAULT false,
  can_view_privileged BOOLEAN DEFAULT false,
  granted_by UUID REFERENCES profiles(id),
  granted_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(matter_id, profile_id)
);

-- Matter parties
CREATE TABLE IF NOT EXISTS public.legal_matter_parties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  party_role TEXT NOT NULL CHECK (party_role IN (
    'counterparty','respondent','external_counsel','barrister','mediator',
    'insurer','other_council','state_agency','other'
  )),
  name TEXT NOT NULL,
  organisation TEXT,
  email TEXT,
  phone TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Matter documents
CREATE TABLE IF NOT EXISTS public.legal_matter_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  document_type TEXT CHECK (document_type IN (
    'contract_draft','contract_final','correspondence','advice','court_document',
    'evidence','email','minutes','policy','report','invoice','other'
  )),
  file_name TEXT NOT NULL,
  file_size INTEGER,
  mime_type TEXT,
  storage_path TEXT NOT NULL,
  version TEXT DEFAULT '1.0',
  supersedes_document_id UUID REFERENCES legal_matter_documents(id),
  is_current_version BOOLEAN DEFAULT true,
  is_privileged BOOLEAN DEFAULT false,
  email_from TEXT,
  email_to TEXT,
  email_subject TEXT,
  email_date TIMESTAMPTZ,
  email_message_id TEXT,
  trim_record_type TEXT DEFAULT 'Document',
  trim_title_override TEXT,
  trim_author TEXT,
  trim_date_created DATE,
  include_in_trim_export BOOLEAN DEFAULT true,
  uploaded_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Matter notes / activity
CREATE TABLE IF NOT EXISTS public.legal_matter_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  author_id UUID REFERENCES profiles(id),
  author_external_name TEXT,
  body TEXT NOT NULL,
  note_type TEXT DEFAULT 'general' CHECK (note_type IN (
    'general','advice','file_note','attendance_note','decision',
    'status_change','document_added','email_received','system'
  )),
  is_privileged BOOLEAN DEFAULT false,
  is_internal BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Matter milestones
CREATE TABLE IF NOT EXISTS public.legal_matter_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_date DATE NOT NULL,
  completed_date DATE,
  is_statutory BOOLEAN DEFAULT false,
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Email routing rules
CREATE TABLE IF NOT EXISTS public.legal_email_routing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  subject_pattern TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(matter_id, subject_pattern)
);

-- Storage bucket for legal matter documents
INSERT INTO storage.buckets (id, name, public) VALUES ('legal-documents', 'legal-documents', false)
ON CONFLICT (id) DO NOTHING;

-- RLS for legal_matters
ALTER TABLE public.legal_matters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Legal agents see workspace matters"
  ON public.legal_matters FOR SELECT TO authenticated
  USING (is_workspace_agent(auth.uid(), workspace_id) OR is_super_admin(auth.uid()));

CREATE POLICY "Legal agents manage workspace matters"
  ON public.legal_matters FOR ALL TO authenticated
  USING (is_workspace_agent(auth.uid(), workspace_id) OR is_super_admin(auth.uid()))
  WITH CHECK (is_workspace_agent(auth.uid(), workspace_id) OR is_super_admin(auth.uid()));

-- RLS for legal_matter_access
ALTER TABLE public.legal_matter_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Legal agents manage matter access"
  ON public.legal_matter_access FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))));

CREATE POLICY "Granted users read own access"
  ON public.legal_matter_access FOR SELECT TO authenticated
  USING (profile_id = auth.uid());

-- RLS for legal_matter_parties
ALTER TABLE public.legal_matter_parties ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Legal agents manage matter parties"
  ON public.legal_matter_parties FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))));

-- RLS for legal_matter_documents
ALTER TABLE public.legal_matter_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Legal agents manage matter documents"
  ON public.legal_matter_documents FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))));

-- RLS for legal_matter_notes
ALTER TABLE public.legal_matter_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Legal agents manage matter notes"
  ON public.legal_matter_notes FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))));

-- RLS for legal_matter_milestones
ALTER TABLE public.legal_matter_milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Legal agents manage matter milestones"
  ON public.legal_matter_milestones FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))));

-- RLS for legal_email_routing
ALTER TABLE public.legal_email_routing ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Legal agents manage email routing"
  ON public.legal_email_routing FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM legal_matters lm WHERE lm.id = matter_id AND (is_workspace_agent(auth.uid(), lm.workspace_id) OR is_super_admin(auth.uid()))));

-- Storage RLS for legal-documents bucket
CREATE POLICY "Legal agents upload documents"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'legal-documents' AND (is_any_workspace_agent(auth.uid()) OR is_super_admin(auth.uid())));

CREATE POLICY "Legal agents read documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'legal-documents' AND (is_any_workspace_agent(auth.uid()) OR is_super_admin(auth.uid())));

CREATE POLICY "Legal agents delete documents"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'legal-documents' AND (is_any_workspace_agent(auth.uid()) OR is_super_admin(auth.uid())));

-- Updated_at trigger
CREATE TRIGGER update_legal_matters_updated_at
  BEFORE UPDATE ON public.legal_matters
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
