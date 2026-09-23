-- NEXORA OPERATIONAL KNOWLEDGE BASE (NOKB)
CREATE TABLE public.knowledge_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  objective text NOT NULL DEFAULT '',
  domain_id uuid REFERENCES public.knowledge_domains(id) ON DELETE SET NULL,
  domain_slug text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'general',
  status text NOT NULL DEFAULT 'active',
  minimum_level text NOT NULL DEFAULT 'simple',
  maximum_level text NOT NULL DEFAULT 'plus',
  complexity text NOT NULL DEFAULT 'medium',
  when_to_use text NOT NULL DEFAULT '',
  when_not_to_use text NOT NULL DEFAULT '',
  preconditions text NOT NULL DEFAULT '',
  requires_tools boolean NOT NULL DEFAULT false,
  requires_permission boolean NOT NULL DEFAULT false,
  supports_multistep boolean NOT NULL DEFAULT false,
  supports_background boolean NOT NULL DEFAULT false,
  supports_automation boolean NOT NULL DEFAULT false,
  assistant_capability text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_capabilities_domain ON public.capabilities(domain_slug);
CREATE INDEX idx_capabilities_category ON public.capabilities(category);
CREATE INDEX idx_capabilities_level ON public.capabilities(minimum_level);

CREATE TABLE public.capability_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  version integer NOT NULL,
  status text NOT NULL DEFAULT 'published',
  change_reason text NOT NULL DEFAULT '',
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (capability_slug, version)
);

CREATE TABLE public.capability_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  position integer NOT NULL,
  name text NOT NULL,
  objective text NOT NULL DEFAULT '',
  instruction text NOT NULL DEFAULT '',
  input_required text NOT NULL DEFAULT '',
  expected_output text NOT NULL DEFAULT '',
  tool_slug text,
  condition text NOT NULL DEFAULT '',
  validation text NOT NULL DEFAULT '',
  error_code text NOT NULL DEFAULT '',
  recovery text NOT NULL DEFAULT '',
  next_step text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (capability_slug, position)
);
CREATE INDEX idx_capability_steps_slug ON public.capability_steps(capability_slug);

CREATE TABLE public.capability_inputs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  name text NOT NULL,
  label text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'text',
  required boolean NOT NULL DEFAULT false,
  description text NOT NULL DEFAULT '',
  example text NOT NULL DEFAULT ''
);
CREATE INDEX idx_capability_inputs_slug ON public.capability_inputs(capability_slug);

CREATE TABLE public.capability_outputs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'text',
  description text NOT NULL DEFAULT '',
  validation text NOT NULL DEFAULT ''
);
CREATE INDEX idx_capability_outputs_slug ON public.capability_outputs(capability_slug);

CREATE TABLE public.capability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  rule_type text NOT NULL DEFAULT 'must',
  statement text NOT NULL,
  severity text NOT NULL DEFAULT 'high'
);
CREATE INDEX idx_capability_rules_slug ON public.capability_rules(capability_slug);

CREATE TABLE public.capability_validations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  code text NOT NULL,
  question text NOT NULL,
  method text NOT NULL DEFAULT '',
  blocking boolean NOT NULL DEFAULT true
);
CREATE INDEX idx_capability_validations_slug ON public.capability_validations(capability_slug);

CREATE TABLE public.capability_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL DEFAULT '',
  code text NOT NULL,
  title text NOT NULL,
  detection text NOT NULL DEFAULT '',
  severity text NOT NULL DEFAULT 'medium',
  retryable boolean NOT NULL DEFAULT false,
  max_retries integer NOT NULL DEFAULT 0,
  alternative_strategy text NOT NULL DEFAULT '',
  stop_condition text NOT NULL DEFAULT '',
  user_message text NOT NULL DEFAULT ''
);
CREATE INDEX idx_capability_errors_code ON public.capability_errors(code);

CREATE TABLE public.capability_recovery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL DEFAULT '',
  error_code text NOT NULL,
  strategy text NOT NULL,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE INDEX idx_capability_recovery_code ON public.capability_recovery(error_code);

CREATE TABLE public.capability_dependencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  depends_on_slug text NOT NULL,
  kind text NOT NULL DEFAULT 'requires',
  UNIQUE (capability_slug, depends_on_slug)
);

CREATE TABLE public.capability_tools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  tool_slug text NOT NULL,
  purpose text NOT NULL DEFAULT '',
  required boolean NOT NULL DEFAULT true,
  UNIQUE (capability_slug, tool_slug)
);

CREATE TABLE public.capability_examples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  input text NOT NULL,
  expected_output text NOT NULL,
  note text NOT NULL DEFAULT ''
);
CREATE INDEX idx_capability_examples_slug ON public.capability_examples(capability_slug);

CREATE TABLE public.capability_counterexamples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  input text NOT NULL,
  wrong_output text NOT NULL,
  classification text NOT NULL DEFAULT 'invalida',
  reason text NOT NULL DEFAULT '',
  action text NOT NULL DEFAULT 'descartar_e_regenerar'
);
CREATE INDEX idx_capability_counterexamples_slug ON public.capability_counterexamples(capability_slug);

CREATE TABLE public.capability_test_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'simple',
  scenario text NOT NULL DEFAULT '',
  input text NOT NULL DEFAULT '',
  expectation text NOT NULL DEFAULT ''
);
CREATE INDEX idx_capability_test_cases_slug ON public.capability_test_cases(capability_slug);

CREATE TABLE public.capability_level_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid NOT NULL REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  level text NOT NULL,
  allowed boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  UNIQUE (capability_slug, level)
);

CREATE TABLE public.workflow_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  min_level text NOT NULL DEFAULT 'plus',
  trigger jsonb NOT NULL DEFAULT '{}'::jsonb,
  retry_policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  timeout_seconds integer NOT NULL DEFAULT 900,
  error_policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  completion_condition text NOT NULL DEFAULT '',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.workflow_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.workflow_templates(id) ON DELETE CASCADE,
  template_slug text NOT NULL,
  position integer NOT NULL,
  name text NOT NULL,
  kind text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  depends_on text[] NOT NULL DEFAULT '{}',
  parallel boolean NOT NULL DEFAULT false,
  UNIQUE (template_slug, position)
);

CREATE TABLE public.workflow_conditions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.workflow_templates(id) ON DELETE CASCADE,
  template_slug text NOT NULL,
  step_name text NOT NULL,
  expression text NOT NULL,
  on_true text NOT NULL DEFAULT '',
  on_false text NOT NULL DEFAULT ''
);

CREATE TABLE public.tool_playbooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  when_to_use text NOT NULL DEFAULT '',
  how_to_use text NOT NULL DEFAULT '',
  inputs jsonb NOT NULL DEFAULT '[]'::jsonb,
  outputs jsonb NOT NULL DEFAULT '[]'::jsonb,
  failure_modes jsonb NOT NULL DEFAULT '[]'::jsonb,
  implementation_ref text NOT NULL DEFAULT '',
  min_level text NOT NULL DEFAULT 'simple',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.decision_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pattern text NOT NULL,
  intent text NOT NULL,
  capability_slug text NOT NULL,
  priority integer NOT NULL DEFAULT 100,
  requires_context boolean NOT NULL DEFAULT false,
  notes text NOT NULL DEFAULT ''
);
CREATE INDEX idx_decision_rules_priority ON public.decision_rules(priority);

CREATE TABLE public.execution_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  statement text NOT NULL,
  applies_to text NOT NULL DEFAULT 'all',
  blocking boolean NOT NULL DEFAULT true
);

CREATE TABLE public.knowledge_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_slug text NOT NULL,
  to_slug text NOT NULL,
  relation text NOT NULL DEFAULT 'depends_on',
  UNIQUE (from_slug, to_slug, relation)
);

CREATE TABLE public.knowledge_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id uuid REFERENCES public.capabilities(id) ON DELETE CASCADE,
  capability_slug text NOT NULL,
  tag text NOT NULL,
  UNIQUE (capability_slug, tag)
);
CREATE INDEX idx_knowledge_tags_tag ON public.knowledge_tags(tag);

CREATE TABLE public.knowledge_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_slug text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'code',
  reference text NOT NULL,
  note text NOT NULL DEFAULT ''
);

CREATE TABLE public.knowledge_change_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity text NOT NULL,
  entity_slug text NOT NULL,
  action text NOT NULL,
  change_reason text NOT NULL DEFAULT '',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_knowledge_change_log_entity ON public.knowledge_change_log(entity, entity_slug);

CREATE TABLE public.capability_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  capability_slug text NOT NULL,
  level text NOT NULL DEFAULT 'simple',
  status text NOT NULL DEFAULT 'PLANEJADO',
  request text NOT NULL DEFAULT '',
  plan jsonb NOT NULL DEFAULT '[]'::jsonb,
  validations jsonb NOT NULL DEFAULT '[]'::jsonb,
  error text NOT NULL DEFAULT '',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX idx_capability_executions_user ON public.capability_executions(user_id, started_at DESC);

-- GRANTS: conhecimento operacional é leitura para usuários autenticados; escrita só no servidor.
GRANT SELECT ON public.knowledge_domains, public.capabilities, public.capability_versions,
  public.capability_steps, public.capability_inputs, public.capability_outputs,
  public.capability_rules, public.capability_validations, public.capability_errors,
  public.capability_recovery, public.capability_dependencies, public.capability_tools,
  public.capability_examples, public.capability_counterexamples, public.capability_test_cases,
  public.capability_level_access, public.workflow_templates, public.workflow_steps,
  public.workflow_conditions, public.tool_playbooks, public.decision_rules,
  public.execution_policies, public.knowledge_relations, public.knowledge_tags,
  public.knowledge_sources TO authenticated;
GRANT SELECT ON public.capability_executions TO authenticated;
GRANT SELECT ON public.knowledge_change_log TO authenticated;
GRANT ALL ON public.knowledge_domains, public.capabilities, public.capability_versions,
  public.capability_steps, public.capability_inputs, public.capability_outputs,
  public.capability_rules, public.capability_validations, public.capability_errors,
  public.capability_recovery, public.capability_dependencies, public.capability_tools,
  public.capability_examples, public.capability_counterexamples, public.capability_test_cases,
  public.capability_level_access, public.workflow_templates, public.workflow_steps,
  public.workflow_conditions, public.tool_playbooks, public.decision_rules,
  public.execution_policies, public.knowledge_relations, public.knowledge_tags,
  public.knowledge_sources, public.knowledge_change_log, public.capability_executions TO service_role;

ALTER TABLE public.knowledge_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_inputs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_outputs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_validations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_errors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_recovery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_examples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_counterexamples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_test_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_level_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_conditions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tool_playbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decision_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.execution_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_change_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_executions ENABLE ROW LEVEL SECURITY;

CREATE POLICY nokb_read_domains ON public.knowledge_domains FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_capabilities ON public.capabilities FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_versions ON public.capability_versions FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_steps ON public.capability_steps FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_inputs ON public.capability_inputs FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_outputs ON public.capability_outputs FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_rules ON public.capability_rules FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_validations ON public.capability_validations FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_errors ON public.capability_errors FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_recovery ON public.capability_recovery FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_dependencies ON public.capability_dependencies FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_tools ON public.capability_tools FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_examples ON public.capability_examples FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_counterexamples ON public.capability_counterexamples FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_test_cases ON public.capability_test_cases FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_level_access ON public.capability_level_access FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_wf_templates ON public.workflow_templates FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_wf_steps ON public.workflow_steps FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_wf_conditions ON public.workflow_conditions FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_tool_playbooks ON public.tool_playbooks FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_decision_rules ON public.decision_rules FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_policies ON public.execution_policies FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_relations ON public.knowledge_relations FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_tags ON public.knowledge_tags FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_read_sources ON public.knowledge_sources FOR SELECT TO authenticated USING (true);
CREATE POLICY nokb_admin_change_log ON public.knowledge_change_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY nokb_own_executions ON public.capability_executions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);