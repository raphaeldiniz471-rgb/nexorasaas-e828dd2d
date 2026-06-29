
CREATE TABLE IF NOT EXISTS public.nexora_design_system_official (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  archetype TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  tokens JSONB NOT NULL,
  reference_image_url TEXT,
  priority INTEGER NOT NULL DEFAULT 1000,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.nexora_design_system_official TO authenticated, anon;
GRANT ALL ON public.nexora_design_system_official TO service_role;

ALTER TABLE public.nexora_design_system_official ENABLE ROW LEVEL SECURITY;

CREATE POLICY "design_system_read" ON public.nexora_design_system_official
  FOR SELECT USING (true);
CREATE POLICY "design_system_admin_write" ON public.nexora_design_system_official
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.ai_builder_projects
  ADD COLUMN IF NOT EXISTS needs_revalidation BOOLEAN NOT NULL DEFAULT false;

UPDATE public.ai_builder_projects SET needs_revalidation = true;

INSERT INTO public.nexora_design_system_official (archetype, label, tokens, reference_image_url, priority) VALUES
('global','Nexora Design System Oficial',
 '{"radius":{"sm":"10px","md":"16px","lg":"22px","xl":"28px","pill":"9999px"},"shadow":{"card":"0 8px 24px -12px rgba(0,0,0,.45)","glow":"0 0 40px -8px var(--primary-glow,#8b5cf6)","ring":"0 0 0 1px rgba(255,255,255,.06)"},"glass":{"bg":"rgba(255,255,255,.04)","border":"rgba(255,255,255,.08)","blur":"24px"},"font":{"display":"\"Sora\",\"Inter\",sans-serif","body":"\"Inter\",sans-serif","weight":{"h":"700","b":"500"}},"density":"comfortable","grid":{"gap":"20px","container":"1320px","kpiCols":4,"chartCols":12},"motion":{"ease":"cubic-bezier(.22,1,.36,1)","dur":"320ms","stagger":"60ms"},"components":{"sidebar":{"w":"240px","style":"glass-dark","activePill":true,"icons":true},"navbar":{"h":"64px","blur":true},"kpi":{"variant":"glass","delta":true,"sparkline":true},"card":{"variant":"glass","radius":"22px"},"button":{"primary":"gradient-fill","radius":"12px"},"chart":{"library":"recharts","style":"smooth-area-and-donut"},"table":{"zebra":false,"hover":"row-highlight"},"empty":"NEVER — usar dados mock plausíveis"},"rules":["Sem placeholders. Sem \"Configure esta página\". Sem áreas vazias.","Cada KPI tem valor, delta e mini-spark.","Headlines com gradiente sutil quando dark.","Cards com glass + border 1px translúcida.","Sidebar com ícone+label, item ativo em pill com glow."]}',
 '/__l5e/assets-v1/c181d57b-7401-4e58-b7f2-21b06d9fc268/nexora-design-system.png',
 1000),
('landing','Landing Page Premium',
 '{"mood":"midnight-violet","primary":"#8B5CF6","accent":"#A78BFA","surface":"#0B0A1F","surfaceMuted":"#141233","text":"#F4F2FF","textMuted":"#9B96C2","sections":["hero-rocket","benefits-4","why-it-works","testimonials","faq","cta-final","footer"],"hero":{"split":true,"image":"product/illustration-3d","cta":"gradient-pill"}}',
 NULL, 900),
('institutional','Site Institucional',
 '{"mood":"corporate-blue","primary":"#3B82F6","accent":"#60A5FA","surface":"#0E1A33","surfaceMuted":"#FFFFFF","text":"#0B1B3B","textMuted":"#5B6B86","sections":["nav","hero-split-image","metrics-strip","solutions-grid","cta-contact","footer"]}',
 NULL, 880),
('ecommerce','Loja Virtual',
 '{"mood":"fresh-green","primary":"#10B981","accent":"#34D399","surface":"#FFFFFF","surfaceMuted":"#F4FBF7","text":"#0F2A1F","textMuted":"#5C7568","sections":["topbar-search-cart","category-chip-row","hero-banner","benefits-strip","product-grid","footer"]}',
 NULL, 870),
('marketplace','Marketplace',
 '{"mood":"warm-orange","primary":"#F97316","accent":"#FB923C","surface":"#FFFFFF","surfaceMuted":"#FFF4EA","text":"#1F1410","textMuted":"#6B5448","sections":["topbar-search","category-sidebar","hero-orange-cta","stores-row","product-grid","footer"]}',
 NULL, 860),
('saas','SaaS Premium',
 '{"mood":"midnight-violet","primary":"#8B5CF6","accent":"#A78BFA","surface":"#0B0A1F","surfaceMuted":"#141233","text":"#F4F2FF","textMuted":"#9B96C2","layout":"sidebar","sections":["sidebar","topbar","kpi-grid-4","chart-area","chart-donut","tables-recent","activity-feed"]}',
 NULL, 850),
('dashboard','Dashboard Analítico',
 '{"mood":"deep-cyan","primary":"#06B6D4","accent":"#22D3EE","surface":"#08111F","surfaceMuted":"#0F1B30","text":"#EAF6FF","textMuted":"#8FA9C2","layout":"sidebar","sections":["sidebar-icons","kpi-grid-4","chart-area","chart-donut","map-region","funnel","top-list"]}',
 NULL, 850),
('crm','CRM Pipeline',
 '{"mood":"forest-emerald","primary":"#10B981","accent":"#34D399","surface":"#06140F","surfaceMuted":"#0E2018","text":"#EAFBF3","textMuted":"#8FB6A3","layout":"sidebar","sections":["sidebar","topbar","pipeline-kanban","activities-today","tasks-pending","upcoming-calendar"]}',
 NULL, 850);

CREATE OR REPLACE FUNCTION public.touch_nx_dso_updated_at() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

DROP TRIGGER IF EXISTS trg_nx_dso_updated_at ON public.nexora_design_system_official;
CREATE TRIGGER trg_nx_dso_updated_at BEFORE UPDATE ON public.nexora_design_system_official
FOR EACH ROW EXECUTE FUNCTION public.touch_nx_dso_updated_at();
