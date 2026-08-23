-- ─────────────────────────────────────────────────────────────
-- NEXORA — CRIADOR DE PROJETOS · FASE 3 (blocos 51-75)
-- ─────────────────────────────────────────────────────────────

-- 66 — PERMISSION BRAIN (declarado primeiro: usado nas policies)
CREATE TABLE public.project_permissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL,
  owner_id UUID NOT NULL,
  member_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer',
  scopes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, member_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_permissions TO authenticated;
GRANT ALL ON public.project_permissions TO service_role;
ALTER TABLE public.project_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner manages project permissions" ON public.project_permissions
  FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "member reads own permission" ON public.project_permissions
  FOR SELECT TO authenticated USING (auth.uid() = member_id);

CREATE OR REPLACE FUNCTION public.nexora_can_access_project(_project_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = _project_id AND p.user_id = _user_id)
      OR EXISTS (SELECT 1 FROM public.project_permissions pp WHERE pp.project_id = _project_id AND pp.member_id = _user_id);
$$;

-- 51/52 — MONITORING + HEALTH
CREATE TABLE public.project_monitoring_checks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID NOT NULL,
  target TEXT NOT NULL,
  status TEXT NOT NULL,
  latency_ms INTEGER,
  http_status INTEGER,
  health_score INTEGER,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_pmc_project ON public.project_monitoring_checks (project_id, created_at DESC);
GRANT SELECT, INSERT ON public.project_monitoring_checks TO authenticated;
GRANT ALL ON public.project_monitoring_checks TO service_role;
ALTER TABLE public.project_monitoring_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read monitoring of accessible projects" ON public.project_monitoring_checks
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.nexora_can_access_project(project_id, auth.uid()));
CREATE POLICY "insert own monitoring" ON public.project_monitoring_checks
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- 53 — ALERT SYSTEM
CREATE TABLE public.project_alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'warning',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  fingerprint TEXT NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, fingerprint)
);
CREATE INDEX idx_palerts_status ON public.project_alerts (user_id, status, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_alerts TO authenticated;
GRANT ALL ON public.project_alerts TO service_role;
ALTER TABLE public.project_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "manage own alerts" ON public.project_alerts
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 55 — DOCUMENTATION BRAIN
CREATE TABLE public.project_documentation (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID NOT NULL,
  section TEXT NOT NULL,
  content TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_from TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, section)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_documentation TO authenticated;
GRANT ALL ON public.project_documentation TO service_role;
ALTER TABLE public.project_documentation ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read docs of accessible projects" ON public.project_documentation
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.nexora_can_access_project(project_id, auth.uid()));
CREATE POLICY "write own docs" ON public.project_documentation
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 56 — DECISION LOG
CREATE TABLE public.project_decisions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID NOT NULL,
  scope TEXT NOT NULL,
  decision TEXT NOT NULL,
  rationale TEXT NOT NULL,
  alternatives JSONB NOT NULL DEFAULT '[]'::jsonb,
  impact JSONB NOT NULL DEFAULT '{}'::jsonb,
  decided_by TEXT NOT NULL DEFAULT 'nexora',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_pdecisions_project ON public.project_decisions (project_id, created_at DESC);
GRANT SELECT, INSERT ON public.project_decisions TO authenticated;
GRANT ALL ON public.project_decisions TO service_role;
ALTER TABLE public.project_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read decisions of accessible projects" ON public.project_decisions
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.nexora_can_access_project(project_id, auth.uid()));
CREATE POLICY "insert own decisions" ON public.project_decisions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- 62 — WEBHOOK MANAGER
CREATE TABLE public.project_webhooks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  events JSONB NOT NULL DEFAULT '[]'::jsonb,
  secret TEXT NOT NULL DEFAULT encode(gen_random_bytes(24), 'hex'),
  enabled BOOLEAN NOT NULL DEFAULT true,
  max_retries INTEGER NOT NULL DEFAULT 3,
  last_status TEXT,
  last_delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_webhooks TO authenticated;
GRANT ALL ON public.project_webhooks TO service_role;
ALTER TABLE public.project_webhooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "manage own webhooks" ON public.project_webhooks
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.project_webhook_deliveries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  webhook_id UUID NOT NULL REFERENCES public.project_webhooks(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  attempt INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL,
  http_status INTEGER,
  duration_ms INTEGER,
  error TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_pwd_webhook ON public.project_webhook_deliveries (webhook_id, created_at DESC);
GRANT SELECT, INSERT ON public.project_webhook_deliveries TO authenticated;
GRANT ALL ON public.project_webhook_deliveries TO service_role;
ALTER TABLE public.project_webhook_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own deliveries" ON public.project_webhook_deliveries
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "insert own deliveries" ON public.project_webhook_deliveries
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- 63 — AUTOMATION BRAIN
CREATE TABLE public.project_automations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID,
  name TEXT NOT NULL,
  trigger TEXT NOT NULL,
  condition JSONB NOT NULL DEFAULT '{}'::jsonb,
  action JSONB NOT NULL DEFAULT '{}'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT true,
  last_run_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_automations TO authenticated;
GRANT ALL ON public.project_automations TO service_role;
ALTER TABLE public.project_automations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "manage own automations" ON public.project_automations
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.project_automation_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  automation_id UUID NOT NULL REFERENCES public.project_automations(id) ON DELETE CASCADE,
  trigger TEXT NOT NULL,
  matched BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL,
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_par_automation ON public.project_automation_runs (automation_id, created_at DESC);
GRANT SELECT, INSERT ON public.project_automation_runs TO authenticated;
GRANT ALL ON public.project_automation_runs TO service_role;
ALTER TABLE public.project_automation_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own automation runs" ON public.project_automation_runs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "insert own automation runs" ON public.project_automation_runs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- 64 — COLLABORATION
CREATE TABLE public.project_comments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID NOT NULL,
  parent_id UUID REFERENCES public.project_comments(id) ON DELETE CASCADE,
  target TEXT NOT NULL DEFAULT 'project',
  body TEXT NOT NULL,
  mentions JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'open',
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_pcomments_project ON public.project_comments (project_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_comments TO authenticated;
GRANT ALL ON public.project_comments TO service_role;
ALTER TABLE public.project_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read comments of accessible projects" ON public.project_comments
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.nexora_can_access_project(project_id, auth.uid()));
CREATE POLICY "create comments on accessible projects" ON public.project_comments
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND public.nexora_can_access_project(project_id, auth.uid()));
CREATE POLICY "update own comments" ON public.project_comments
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete own comments" ON public.project_comments
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 68 — ACTIVITY TIMELINE
CREATE TABLE public.project_activity (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID NOT NULL,
  actor TEXT NOT NULL DEFAULT 'user',
  event TEXT NOT NULL,
  area TEXT NOT NULL,
  result TEXT NOT NULL DEFAULT 'info',
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_pactivity_project ON public.project_activity (project_id, created_at DESC);
GRANT SELECT, INSERT ON public.project_activity TO authenticated;
GRANT ALL ON public.project_activity TO service_role;
ALTER TABLE public.project_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read activity of accessible projects" ON public.project_activity
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.nexora_can_access_project(project_id, auth.uid()));
CREATE POLICY "insert own activity" ON public.project_activity
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- updated_at triggers
CREATE TRIGGER trg_pperm_updated BEFORE UPDATE ON public.project_permissions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_palerts_updated BEFORE UPDATE ON public.project_alerts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_pdocs_updated BEFORE UPDATE ON public.project_documentation
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_pwebhooks_updated BEFORE UPDATE ON public.project_webhooks
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_pautomations_updated BEFORE UPDATE ON public.project_automations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_pcomments_updated BEFORE UPDATE ON public.project_comments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();