
INSERT INTO public.nexora_design_system_official (archetype, label, tokens, reference_image_url, priority, is_active)
VALUES (
  'global',
  'Nexora Master Dashboard Pattern',
  jsonb_build_object(
    'pattern_name','Nexora Master Dashboard',
    'description','Padrão visual obrigatório para TODA categoria (SaaS, landing, ecommerce, marketplace, CRM, ERP, página de vendas etc). Estrutura idêntica ao dashboard master — apenas paleta, conteúdo e textos mudam por nicho.',
    'layout', jsonb_build_object(
      'shell','sidebar-fixa-esquerda + topbar-fina + conteudo-grid',
      'sidebar', jsonb_build_object('width','248px','position','fixed-left','logo_top',true,'nav_style','icon+label, item ativo em pill com fundo elevado e glow sutil','footer_card','card de plano/upgrade no rodapé com CTA gradient'),
      'topbar', jsonb_build_object('height','64px','elements', ARRAY['search com atalho ⌘K','icone calendar','icone bell com badge','avatar+nome+plano com chevron']),
      'content_grid', jsonb_build_object('sections', ARRAY['hero-title+greeting','kpi-grid-4-cols','overview-chart-card','quick-actions-4-cols','recent-list-grid-4'],'side_rail','coluna direita ~320px com plano atual + atividades recentes')
    ),
    'components', jsonb_build_object(
      'card_radius','22px',
      'card_bg','surface elevada com glassmorphism sutil e borda 1px de baixa opacidade',
      'kpi_card', jsonb_build_object('icone_em_quadrado_colorido',true,'label_pequena',true,'valor_grande_bold',true,'delta_verde_com_seta',true),
      'chart', jsonb_build_object('tipo','area-line','grid_horizontal_pontilhado',true,'eixo_minimalista',true,'tooltip_pill',true),
      'quick_action','card com icone-quadrado + titulo + descricao em 1 linha',
      'recent_item','thumbnail + nome + status pill + url-secundaria',
      'plan_card','card destacado com badge PRO, lista de quotas com barras finas'
    ),
    'primary','#0B0B0F','surface','#15151B','surface_elev','#1B1B22','border','rgba(255,255,255,0.06)',
    'text','#F5F5F7','text_muted','#9A9AA8','accent','#E8B23A','accent_glow','rgba(232,178,58,0.25)','success','#3DDC97',
    'palette_rule','Adaptar accent ao nicho mantendo dark base. Para temas claros, inverter surface mantendo a MESMA estrutura.',
    'font', jsonb_build_object('display','Inter, Manrope, Sora','body','Inter','tracking_headings','-0.02em'),
    'grid', jsonb_build_object('container_max','1440px','gutter','24px','section_gap','24px'),
    'motion', jsonb_build_object('entrance','fade+translateY 8px stagger 60ms','hover_card','translateY -2px + glow','chart_draw','600ms ease-out'),
    'reference_source','user-uploaded master mockup — Nexora dashboard',
    'reference_asset','/__l5e/assets-v1/17ec9da0-c127-4ef7-aab3-68569e3893ab/nexora-master-dashboard.png',
    'mandatory_rules', ARRAY[
      'TODA aplicação gerada (independente da categoria) deve seguir esta ESTRUTURA: shell com sidebar fixa + topbar + grid de conteúdo com KPIs, chart, quick actions e listas recentes',
      'Páginas de vendas/landing devem reaproveitar os mesmos componentes (KPI vira destaque numérico, chart vira gráfico de prova social, recent list vira showcase) — nunca um hero genérico solto',
      'Proibido layout centralizado simples sem sidebar, proibido placeholders, proibido dashboards genéricos diferentes deste padrão',
      'Pode variar: paleta accent, textos, ícones, ordem de seções. NÃO pode variar: presença de sidebar, topbar, cards com radius 22px, KPIs com delta, side rail à direita em telas largas'
    ]
  ),
  '/__l5e/assets-v1/17ec9da0-c127-4ef7-aab3-68569e3893ab/nexora-master-dashboard.png',
  99999,
  true
)
ON CONFLICT (archetype) DO UPDATE
SET label=EXCLUDED.label, tokens=EXCLUDED.tokens, reference_image_url=EXCLUDED.reference_image_url,
    priority=EXCLUDED.priority, is_active=true, updated_at=now();

UPDATE public.ai_builder_projects SET needs_revalidation = true;
