/**
 * NEXORA — BIBLIOTECA DE PRINCÍPIOS ARQUITETÔNICOS.
 *
 * Destilada de referências de alta qualidade. Guarda APENAS conhecimento
 * abstrato (hierarquia, ritmo, densidade, relação texto/imagem, conversão).
 * PROIBIDO guardar textos, marcas, cores, imagens ou composição pixel-perfect
 * das referências: aqui não existe template, só raciocínio de arquitetura.
 */
import type { MobileBehavior, RhythmToken, SectionPurposeSpec } from "./types";

export type ArchitecturePrinciple = {
  id: string;
  principle: string;
  /** Possibilidade arquitetônica — NUNCA sequência obrigatória. */
  optional: boolean;
};

export const ARCHITECTURE_PRINCIPLES: ArchitecturePrinciple[] = [
  { id: "hero_hierarchy", principle: "A abertura carrega uma hierarquia dominante: headline > subtítulo de apoio > ação principal.", optional: false },
  { id: "single_primary_action", principle: "Existe uma única ação principal por página; ações secundárias jamais competem visualmente com ela.", optional: false },
  { id: "trust_near_top", principle: "Elementos de confiança podem aparecer logo após a abertura, em forma leve (linha de atributos, não bloco pesado).", optional: true },
  { id: "positioning_block", principle: "Um bloco de posicionamento explica por que a marca existe antes de detalhar entregas.", optional: true },
  { id: "benefits_before_detail", principle: "Benefícios percebidos vêm antes de detalhes operacionais.", optional: true },
  { id: "cards_for_comparison", principle: "Cards só existem quando há itens comparáveis; caso contrário, use blocos editoriais.", optional: true },
  { id: "visual_feature", principle: "Uma seção de destaque visual quebra a monotonia entre blocos textuais.", optional: true },
  { id: "mid_cta", principle: "Um CTA intermediário aparece quando a página é longa, sem repetir o CTA final.", optional: true },
  { id: "stats_when_real", principle: "Estatísticas só entram quando existem dados reais fornecidos pelo usuário.", optional: true },
  { id: "closing_cta", principle: "A página fecha com uma chamada objetiva alinhada ao objetivo do negócio.", optional: false },
  { id: "organized_footer", principle: "O rodapé organiza navegação, contato e identidade em colunas legíveis.", optional: false },
  { id: "vertical_rhythm", principle: "Alternar texto, imagem, cards, destaque visual e espaço negativo evita páginas monótonas.", optional: false },
  { id: "media_has_function", principle: "Toda imagem tem função narrativa (hero, editorial, produto, ambiente, equipe, galeria, contexto).", optional: false },
  { id: "negative_space", principle: "Espaço negativo é estrutura, não sobra: densidade baixa em seções críticas.", optional: false },
  { id: "type_scale", principle: "Escala tipográfica clara: no máximo três níveis de destaque por seção.", optional: false },
  { id: "responsive_intent", principle: "Mobile é uma arquitetura própria: empilhar, colapsar, virar carrossel ou reduzir conteúdo secundário.", optional: false },
  { id: "no_grid_repetition", principle: "Não repetir a mesma grade em seções consecutivas.", optional: false },
  { id: "business_drives_structure", principle: "A arquitetura é consequência do objetivo do negócio, não de um layout preferido.", optional: false },
];

/** Padrões de propósito por tipo de seção (possibilidades, não sequência). */
export const PURPOSE_LIBRARY: Record<string, Omit<SectionPurposeSpec, "sectionType" | "explicit" | "why">> = {
  hero: p("first_impression", "brand_positioning", "critical", "low", "split_content_media", "hero", "primary", "reorder_cta_first", "TEXT_IMAGE"),
  value: p("explain_value", "qualify_visitor", "high", "low", "editorial_single_column", "none", "none", "stack", "TEXT"),
  offer: p("present_offer", "generate_interest", "high", "medium", "cards_grid", "context", "secondary", "carousel", "CARDS"),
  catalog: p("present_catalog", "generate_purchase", "high", "medium", "cards_grid", "product", "secondary", "carousel", "CARDS"),
  differentiators: p("differentiate", "reduce_objection", "medium", "medium", "alternating_rows", "context", "none", "stack", "TEXT_IMAGE"),
  story: p("build_brand", "create_affinity", "medium", "low", "editorial_single_column", "environment", "none", "stack", "TEXT"),
  experience: p("show_experience", "create_desire", "medium", "low", "full_bleed_media", "environment", "none", "stack", "VISUAL_FEATURE"),
  people: p("show_people", "build_trust", "medium", "medium", "cards_grid", "team", "none", "carousel", "CARDS"),
  process: p("explain_process", "reduce_friction", "medium", "medium", "alternating_rows", "context", "none", "stack", "TEXT"),
  gallery: p("visual_proof", "create_desire", "medium", "medium", "gallery_mosaic", "gallery", "none", "carousel", "GALLERY"),
  proof: p("social_proof", "build_trust", "medium", "medium", "cards_grid", "none", "none", "carousel", "CARDS"),
  stats: p("evidence", "build_trust", "low", "high", "stat_band", "none", "none", "collapse", "STATS"),
  pricing: p("show_pricing", "qualify_lead", "high", "medium", "cards_grid", "none", "secondary", "carousel", "CARDS"),
  faq: p("resolve_objections", "reduce_friction", "low", "medium", "list_detail", "none", "none", "collapse", "TEXT"),
  editorialFeed: p("publish_content", "build_authority", "low", "medium", "cards_grid", "editorial", "none", "carousel", "CARDS"),
  scheduling: p("enable_booking", "generate_booking", "critical", "low", "media_overlay_panel", "context", "primary", "reorder_cta_first", "CTA"),
  contact: p("enable_contact", "generate_contact", "high", "low", "split_content_media", "environment", "primary", "stack", "TEXT_IMAGE"),
  location: p("show_location", "reduce_friction", "low", "low", "split_content_media", "context", "secondary", "stack", "TEXT_IMAGE"),
  conversion: p("close", "convert", "critical", "low", "centered_statement", "none", "primary", "reorder_cta_first", "CTA"),
};

function p(
  purpose: string,
  visualRole: string,
  priority: SectionPurposeSpec["priority"],
  density: SectionPurposeSpec["density"],
  recommendedLayout: SectionPurposeSpec["recommendedLayout"],
  recommendedMedia: SectionPurposeSpec["recommendedMedia"],
  ctaRelevance: SectionPurposeSpec["ctaRelevance"],
  mobileBehavior: MobileBehavior,
  rhythm: RhythmToken,
): Omit<SectionPurposeSpec, "sectionType" | "explicit" | "why"> {
  return {
    purpose,
    businessGoal: "",
    contentRole: purpose,
    visualRole,
    priority,
    density,
    recommendedLayout,
    recommendedMedia,
    ctaRelevance,
    mobileBehavior,
    rhythm,
  };
}
