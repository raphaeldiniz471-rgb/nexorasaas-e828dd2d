/**
 * NEXORA — DIRETIVA DE ARQUITETURA VISUAL.
 *
 * Traduz a PAGE_ARCHITECTURE em instrução executável para o gerador.
 * Ensina raciocínio (por que cada seção existe), não um template.
 */
import type { PageArchitecture } from "./types";

const LAYOUT_PT: Record<string, string> = {
  split_content_media: "conteúdo e mídia lado a lado",
  editorial_single_column: "coluna editorial única, muito espaço negativo",
  full_bleed_media: "mídia em largura total com texto sobreposto contido",
  cards_grid: "grade de cards comparáveis",
  alternating_rows: "linhas alternadas texto/imagem",
  stat_band: "faixa horizontal de números reais",
  gallery_mosaic: "mosaico de galeria",
  list_detail: "lista com detalhe expansível",
  centered_statement: "declaração centrada com ação única",
  media_overlay_panel: "painel sobre mídia",
};

const MEDIA_PT: Record<string, string> = {
  none: "sem imagem",
  hero: "imagem principal do negócio",
  editorial: "imagem editorial",
  product: "imagem de produto",
  environment: "imagem de ambiente",
  team: "imagem de equipe",
  gallery: "conjunto de galeria",
  context: "imagem de contexto",
  decorative: "sem imagem (decorativa proibida)",
};

export function architectureDirective(pa: PageArchitecture): string {
  const sections = pa.sections
    .map(
      (s, i) =>
        `${i + 1}. ${s.sectionType} — propósito: ${s.purpose}; papel visual: ${s.visualRole}; layout: ${
          LAYOUT_PT[s.recommendedLayout] ?? s.recommendedLayout
        }; mídia: ${MEDIA_PT[s.recommendedMedia] ?? s.recommendedMedia}; densidade ${s.density}; CTA ${s.ctaRelevance}; mobile ${s.mobileBehavior}${
          s.explicit ? " · PEDIDO EXPLÍCITO DO USUÁRIO (obrigatória)" : ""
        } · por quê: ${s.why}`,
    )
    .join("\n");

  return [
    "",
    "═══ ARQUITETURA VISUAL NEXORA (planejada antes dos componentes) ═══",
    `Negócio: ${pa.identity.niche} · posicionamento ${pa.identity.positioning} · público ${pa.identity.audience || "definido pelo negócio"}.`,
    `Objetivo: ${pa.objective.primary || pa.objective.conversion} · conversão ${pa.objective.conversion} · CTA principal "${pa.objective.ctaLabel}".`,
    `Ritmo vertical planejado: ${pa.visualRhythm.join(" → ")}.`,
    `Caminho de conversão: ${pa.conversionPath.join(" → ") || pa.objective.conversion}.`,
    "",
    "SEÇÕES (cada uma existe por um motivo de negócio; siga propósito, layout, mídia e densidade):",
    sections,
    "",
    `Rodapé: ${pa.footerStrategy.kind} — blocos ${pa.footerStrategy.blocks.join(", ")}.`,
    `Responsivo: desktop ${pa.responsive.desktop}; tablet ${pa.responsive.tablet}; mobile ${pa.responsive.mobile}.`,
    `Influência de referência: ${pa.referenceInfluence} — use apenas princípios de hierarquia, ritmo e composição. PROIBIDO copiar textos, marcas, logos, números, cores ou layout de qualquer referência.`,
    "Regras: uma única ação principal por página; imagem só com função narrativa; nunca repetir a mesma grade em seções consecutivas; nunca inventar dados.",
    `Validação da arquitetura: score ${pa.validation.score}/100 em ${pa.validation.attempts} tentativa(s)${
      pa.validation.issues.length ? ` · pendências: ${pa.validation.issues.map((i) => i.code).join(", ")}` : " · sem pendências"
    }.`,
    "═══ FIM DA ARQUITETURA VISUAL ═══",
  ].join("\n");
}
