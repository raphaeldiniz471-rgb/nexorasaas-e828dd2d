-- NEXORA — ARQUITETURA OFICIAL DE INTENTS, APPLICATION VS SAAS
-- Fonte persistente de verdade para o AI Builder V3.

DO $$ BEGIN
    CREATE TYPE public.architectural_intent AS ENUM ('application', 'saas', 'website');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE public.architectural_rule_level AS ENUM ('REQUIRED', 'OPTIONAL', 'FORBIDDEN', 'ALLOWED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS public.architectural_knowledge (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    version integer NOT NULL DEFAULT 1,
    intent public.architectural_intent NOT NULL,
    category text NOT NULL, -- 'database', 'ui', 'backend', 'marketing', 'security'
    rule_name text NOT NULL,
    rule_level public.architectural_rule_level NOT NULL,
    description text,
    examples jsonb DEFAULT '[]',
    constraints jsonb DEFAULT '[]',
    priority integer DEFAULT 100,
    origin text DEFAULT 'system_core',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    UNIQUE(intent, category, rule_name, version)
);

GRANT SELECT ON public.architectural_knowledge TO authenticated;
GRANT ALL ON public.architectural_knowledge TO service_role;

ALTER TABLE public.architectural_knowledge ENABLE ROW LEVEL SECURITY;

-- Idempotente: a política pode ter sido criada por uma migration anterior.
DROP POLICY IF EXISTS "Allow public read for authenticated" ON public.architectural_knowledge;
CREATE POLICY "Allow public read for authenticated" ON public.architectural_knowledge
    FOR SELECT TO authenticated USING (true);

-- SEEDING: APPLICATION CORE POLICIES
INSERT INTO public.architectural_knowledge (intent, category, rule_name, rule_level, description, examples) VALUES
('application', 'marketing', 'SaaS commercial blueprint', 'FORBIDDEN', 'Proibido herdar blueprints comerciais de SaaS em aplicativos puros.', '["landing_page", "pricing_table_commercial"]'),
('application', 'marketing', 'SaaS marketing sections', 'FORBIDDEN', 'Seções de marketing como depoimentos, vantagens comerciais e CTAs de vendas são proibidas por padrão.', '["testimonials", "sales_funnel"]'),
('application', 'database', 'functional_entities', 'REQUIRED', 'Entidades devem ser estritamente ligadas ao objetivo funcional.', '["tasks", "inventory", "appointments"]'),
('application', 'ui', 'internal_navigation', 'REQUIRED', 'Navegação deve ser focada em fluxo de trabalho interno (Admin/Dashboard).', '["sidebar", "internal_tabs"]'),
('application', 'security', 'intent_lock', 'REQUIRED', 'O intent "application" deve ser imutável durante a execução.', '["lock_at_start"]')
ON CONFLICT (intent, category, rule_name, version) DO NOTHING;

-- SEEDING: SAAS CORE POLICIES
INSERT INTO public.architectural_knowledge (intent, category, rule_name, rule_level, description, examples) VALUES
('saas', 'marketing', 'commercial_pages', 'OPTIONAL', 'Páginas de marketing e landing pages são permitidas e comuns.', '["landing", "pricing", "checkout"]'),
('saas', 'database', 'multi_tenancy', 'REQUIRED', 'Isolamento de dados via tenant_id ou organization_id é mandatório para SaaS.', '["tenant_id", "org_id"]'),
('saas', 'security', 'subscription_gate', 'OPTIONAL', 'Acesso baseado em plano ou assinatura.', '["plan_limits", "entitlements"]')
ON CONFLICT (intent, category, rule_name, version) DO NOTHING;

-- ADD VERSIONING TO PROJECTS TABLE
ALTER TABLE public.ai_builder_projects ADD COLUMN IF NOT EXISTS architectural_policy_version integer DEFAULT 3;
ALTER TABLE public.ai_builder_projects ADD COLUMN IF NOT EXISTS intent_lock_active boolean DEFAULT true;
