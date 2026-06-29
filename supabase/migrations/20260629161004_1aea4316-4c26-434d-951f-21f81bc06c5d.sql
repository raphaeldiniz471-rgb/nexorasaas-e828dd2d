
CREATE TABLE IF NOT EXISTS public.design_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  category text,
  image_url text NOT NULL,
  storage_path text,
  tags text[] DEFAULT '{}',
  style_tokens jsonb DEFAULT '{}'::jsonb,
  layout_tokens jsonb DEFAULT '{}'::jsonb,
  component_tokens jsonb DEFAULT '{}'::jsonb,
  color_palette jsonb DEFAULT '{}'::jsonb,
  typography jsonb DEFAULT '{}'::jsonb,
  spacing_rules jsonb DEFAULT '{}'::jsonb,
  animation_rules jsonb DEFAULT '{}'::jsonb,
  priority int NOT NULL DEFAULT 100,
  weight numeric NOT NULL DEFAULT 1.0,
  preferred_categories text[] DEFAULT '{}',
  quality_score numeric NOT NULL DEFAULT 0.95,
  version int NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.design_references TO authenticated;
GRANT ALL ON public.design_references TO service_role;

ALTER TABLE public.design_references ENABLE ROW LEVEL SECURITY;

CREATE POLICY "design_references_read_authenticated"
  ON public.design_references FOR SELECT TO authenticated USING (true);

CREATE POLICY "design_references_admin_write"
  ON public.design_references FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS design_references_active_priority_idx
  ON public.design_references (is_active, priority DESC);

CREATE TRIGGER design_references_touch
  BEFORE UPDATE ON public.design_references
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Seed inicial: imagem de referência enviada pelo usuário (panorama de categorias Nexora)
INSERT INTO public.design_references (
  name, description, category, image_url, storage_path, tags,
  style_tokens, layout_tokens, component_tokens, color_palette, typography,
  spacing_rules, animation_rules, priority, weight, preferred_categories, quality_score
) VALUES (
  'Nexora Premium Reference v1',
  'Painel comparativo das 18 categorias Nexora. Define padrão visual premium: dark-first, cards densos, hierarquia clara, KPIs reais, dashboards profissionais, microcopy objetivo. Servir como guia de qualidade — nunca copiar literalmente.',
  'global',
  'https://norlptjumznqosyuthnx.supabase.co/storage/v1/object/public/site-media/design-references%2Fnexora-categorias-v1.png',
  'design-references/nexora-categorias-v1.png',
  ARRAY['premium','dark','dashboard','saas','ecommerce','crm','erp','marketplace','landing','enterprise'],
  '{"mood":"premium-dark","sophistication":"enterprise","density":"comfortable","visual_weight":"balanced","ui_style":"modern-minimal-bold"}'::jsonb,
  '{"grid":"12-col","sections":"cards","navigation":"sidebar-or-top","hero":"split-or-bento","content_blocks":["kpi-grid","table","chart","activity-feed","gallery","pricing"],"alignment":"left-strong"}'::jsonb,
  '{"buttons":{"shape":"rounded-lg","weight":"semibold","scale":"comfortable"},"cards":{"radius":"xl","border":"subtle","elevation":"soft-shadow"},"tables":{"density":"comfortable","zebra":false,"headers":"uppercase-muted"},"charts":["line","bar","donut"],"forms":{"density":"comfortable","labels":"top"}}'::jsonb,
  '{"primary":"#7C6CFF","accent":"#22D3EE","surface":"#0B0D14","surfaceMuted":"#141826","text":"#EEF0F5","textMuted":"#8A91A6","success":"#22C55E","danger":"#EF4444","warning":"#F59E0B"}'::jsonb,
  '{"display":"Bricolage Grotesque","body":"Inter","mono":"JetBrains Mono","scale":"1.25","weight_display":"700","weight_body":"500"}'::jsonb,
  '{"unit":4,"section_y":"clamp(48px,8vw,96px)","card_padding":"24px","gap":"16px","radius":"16px"}'::jsonb,
  '{"easing":"cubic-bezier(0.22,1,0.36,1)","duration_ms":300,"hover_lift":"translateY(-2px)","fade_in":true,"stagger_ms":60}'::jsonb,
  10, 1.0,
  ARRAY['landing','sales','institutional','portfolio','blog','saas','dashboard','crm','erp','marketplace','ecommerce','internal','webapp','members','portal','directory','microsite','api'],
  0.98
);
