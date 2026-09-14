/**
 * NEXORA — CANONICAL BRIEF (representação estruturada ADICIONAL).
 *
 * NÃO substitui o pedido do cliente: `originalPrompt` continua íntegro e é
 * consultado junto do briefing estruturado em todas as etapas críticas.
 * Consolida numa única leitura o que antes cada etapa reextraía sozinha:
 * briefing, requisitos, especificação, direção de arte e plano mobile.
 */
import type { ArtDirection } from "./art-direction";
import { artDirectionDirective } from "./art-direction";
import type { MobilePlan } from "./mobile-composition";
import { mobileDirective } from "./mobile-composition";
import type { RequirementGraph } from "./requirement-graph";
import type { SiteSpecification } from "./specification";
import type { Briefing, Strategy } from "./types";

export type CanonicalBrief = {
  version: "NEXORA_CANONICAL_BRIEF_V1";
  /** PEDIDO ORIGINAL INTEGRAL — nunca resumido, nunca substituído. */
  originalPrompt: string;
  sessionContext: string | null;
  objective: string;
  businessType: string;
  brand: { name: string | null; positioning: Briefing["positioning"]; tone: string };
  audience: string | null;
  businessIntent: { desiredAction: string; commercialGoal: string | null; journey: string[] };
  visualIdentity: string[];
  visualDirection: ArtDirection;
  emotionalDirection: string;
  contentRequirements: Array<{ key: string; value: string }>;
  sectionRequirements: string[];
  componentRequirements: string[];
  functionalRequirements: string[];
  conversionRequirements: { ctaPrimary: string; ctaSecondary: string };
  uxRequirements: string[];
  responsiveRequirements: MobilePlan;
  seoRequirements: { title: string; description: string };
  accessibilityRequirements: string[];
  constraints: string[];
  prohibitedElements: string[];
  explicitValues: Array<{ key: string; value: string }>;
  qualityRequirements: string[];
  priorities: string[];
  inferredRequirements: Array<{ key: string; value: string }>;
  unresolvedRequirements: string[];
  /** Requisitos numerados e rastreáveis (REQ-001…). */
  specification: SiteSpecification;
};

export function buildCanonicalBrief(args: {
  prompt: string;
  sessionContext?: string;
  briefing: Briefing;
  strategy: Strategy;
  graph: RequirementGraph;
  specification: SiteSpecification;
  art: ArtDirection;
  mobile: MobilePlan;
}): CanonicalBrief {
  const { briefing: b, strategy: s, graph, specification, art, mobile } = args;

  const quality: string[] = [];
  if (art.traits.includes("premium") || art.traits.includes("luxury")) quality.push("acabamento premium: respiro, tipografia e contraste de nível comercial");
  if (art.traits.includes("cinematic")) quality.push("primeira dobra com impacto visual real, não decorativa");
  if (art.traits.includes("minimal")) quality.push("nenhum elemento sem função; nada de excesso de molduras/badges");
  quality.push("o site precisa parecer pronto para ser apresentado a um cliente");

  return {
    version: "NEXORA_CANONICAL_BRIEF_V1",
    originalPrompt: args.prompt,
    sessionContext: args.sessionContext ?? null,
    objective: s.primaryGoal,
    businessType: b.subniche ? `${b.niche} / ${b.subniche}` : b.niche,
    brand: { name: b.businessName, positioning: b.positioning, tone: b.tone },
    audience: b.audience ?? s.audience ?? null,
    businessIntent: { desiredAction: b.desiredAction, commercialGoal: b.commercialGoal, journey: s.journey },
    visualIdentity: b.visualPreferences,
    visualDirection: art,
    emotionalDirection: s.whyTheyAct,
    contentRequirements: b.factsProvided.map((f) => ({ key: f.key, value: String(f.value) })),
    sectionRequirements: specification.plan,
    componentRequirements: [art.heroVariant, art.galleryVariant, art.servicesVariant].filter((x): x is string => Boolean(x)),
    functionalRequirements: (b.interactionRules ?? []).map((r) => `${r.trigger ?? ""} ${r.behavior ?? ""}`.trim()).filter(Boolean),
    conversionRequirements: { ctaPrimary: s.ctaPrimary, ctaSecondary: s.ctaSecondary },
    uxRequirements: [
      "ação principal sempre alcançável (topo e fechamento; barra fixa no celular)",
      "leitura rápida: hierarquia clara entre título, apoio e detalhe",
      "toque mínimo de 48px em qualquer elemento acionável",
    ],
    responsiveRequirements: mobile,
    seoRequirements: {
      title: `${b.businessName ?? b.niche}`.slice(0, 60),
      description: s.valueProposition.slice(0, 155),
    },
    accessibilityRequirements: ["contraste legível em todas as seções", "toda imagem com descrição", "um único H1 por página"],
    constraints: b.constraints,
    prohibitedElements: graph.prohibitions ?? [],
    explicitValues: b.factsProvided.map((f) => ({ key: f.key, value: String(f.value) })),
    qualityRequirements: quality,
    priorities: [
      "1. requisitos explícitos e obrigatórios do cliente",
      "2. objetivo e intenção comercial",
      "3. identidade visual e direção de arte",
      "4. UX e conversão",
      "5. responsividade (celular é experiência própria)",
      "6. qualidade e refinamento",
      "7. inferências e decisões criativas (nunca contradizem o que está acima)",
    ],
    inferredRequirements: b.factsInferred.map((f) => ({ key: f.key, value: String(f.value) })),
    unresolvedRequirements: b.factsMissing,
    specification,
  };
}

/**
 * DIRETIVA CANÔNICA — o que qualquer gerador (inclusive LLM) recebe: pedido
 * original INTEGRAL + briefing canônico + direção de arte + plano mobile.
 */
export function canonicalBriefDirective(cb: CanonicalBrief): string {
  return [
    "## PEDIDO ORIGINAL DO CLIENTE (FONTE PRIMÁRIA — INTEGRAL, NÃO RESUMIDO)",
    "<!--ORIGINAL_USER_PROMPT_START-->",
    cb.originalPrompt,
    "<!--ORIGINAL_USER_PROMPT_END-->",
    "",
    "## BRIEFING CANÔNICO (REPRESENTAÇÃO ADICIONAL — NÃO SUBSTITUI O PEDIDO ACIMA)",
    `- Objetivo: ${cb.objective}`,
    `- Negócio: ${cb.businessType} | Marca: ${cb.brand.name ?? "(não informada — nunca invente)"} | Posicionamento: ${cb.brand.positioning} | Tom: ${cb.brand.tone}`,
    `- Público: ${cb.audience ?? "não informado"}`,
    `- Intenção comercial: ${cb.businessIntent.desiredAction} | Jornada: ${cb.businessIntent.journey.join(" → ")}`,
    `- Seções obrigatórias (nesta ordem): ${cb.sectionRequirements.join(" → ") || "—"}`,
    cb.componentRequirements.length ? `- Composições obrigatórias: ${cb.componentRequirements.join(", ")}` : "",
    `- Valores explícitos (use exatamente assim): ${cb.explicitValues.map((v) => `${v.key} = ${v.value}`).join(" | ") || "nenhum"}`,
    `- PROIBIDO INVENTAR (dados não informados): ${cb.unresolvedRequirements.join(", ") || "nenhum"}`,
    cb.constraints.length ? `- Restrições do cliente: ${cb.constraints.join("; ")}` : "",
    cb.prohibitedElements.length ? `- Elementos proibidos: ${cb.prohibitedElements.join("; ")}` : "",
    `- UX: ${cb.uxRequirements.join(" | ")}`,
    `- Qualidade exigida: ${cb.qualityRequirements.join(" | ")}`,
    "",
    artDirectionDirective(cb.visualDirection),
    "",
    mobileDirective(cb.responsiveRequirements),
    "",
    "## HIERARQUIA DE DECISÃO",
    ...cb.priorities.map((p) => `- ${p}`),
  ]
    .filter(Boolean)
    .join("\n");
}

/** Log seguro (sem dados sensíveis): o que foi entendido do pedido. */
export function logCanonicalBrief(cb: CanonicalBrief, phase: string): void {
  console.log(
    `[nge][canonical-brief][${phase}] promptChars=${cb.originalPrompt.length} niche=${cb.businessType} action=${cb.businessIntent.desiredAction} traits=${cb.visualDirection.traits.join("+") || "none"} heroMedia=${cb.visualDirection.heroMedia} sections=${cb.sectionRequirements.length} explicitValues=${cb.explicitValues.length} missing=${cb.unresolvedRequirements.length} mobileOrder=${cb.responsiveRequirements.order.join(">")} reqs=${cb.specification.items.length}`,
  );
}
