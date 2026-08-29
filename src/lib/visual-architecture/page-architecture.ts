/**
 * NEXORA — VISUAL ARCHITECTURE ENGINE.
 *
 * PROMPT → INTENÇÃO → NEGÓCIO → PÚBLICO → OBJETIVO → **VISUAL ARCHITECTURE**
 * → SECTION PLANNING → CONTENT PLANNING → GERAÇÃO → RENDER.
 *
 * Decide COMO o site será organizado antes de qualquer componente existir.
 * Determinístico (seed), sem aleatoriedade, sem template de nicho.
 */
import { PURPOSE_LIBRARY } from "./principles";
import { CTA_BY_STRATEGY, resolveNarrative } from "./niche-narratives";
import { applyVisualRhythm, rhythmSignature } from "./rhythm";
import { validateArchitecture } from "./validator";
import type { PageArchitecture, ReferenceInfluence, SectionPurposeSpec } from "./types";

export type ArchitectureInput = {
  seed: string;
  brand: string;
  niche: string;
  business: string;
  prompt: string;
  audience: string;
  positioning: string;
  goal: string;
  conversion: string;
  ctaLabel?: string | null;
  composition: string;
  rhythm: string;
  hierarchy: string;
  density: string;
  textToImageRatio: number;
  navigation: string;
  contentVolume: "sparse" | "balanced" | "rich";
  /** Seções vindas do motor estrutural (já filtradas pela intenção). */
  plannedSections: Array<{ kind: string; priority: number; explicit?: boolean; why?: string }>;
  explicitRequests: string[];
  negativeStructureHints: string[];
  features: string[];
  hasUserStats?: boolean;
  hasUserTestimonials?: boolean;
  referenceInfluence?: ReferenceInfluence;
};

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const PRIORITY_MAP = (p: number): SectionPurposeSpec["priority"] =>
  p >= 100 ? "critical" : p >= 80 ? "high" : p >= 70 ? "critical" : p >= 50 ? "medium" : "low";

/** Constrói a representação intermediária da página (PAGE_ARCHITECTURE). */
export function buildPageArchitecture(input: ArchitectureInput): PageArchitecture {
  const narrative = resolveNarrative(input.niche, input.business, input.prompt);
  const conversion = input.conversion || narrative.conversion;
  const ctaLabel =
    input.ctaLabel?.trim() ||
    (narrative.niche !== "generico" ? narrative.ctaLabel : CTA_BY_STRATEGY[conversion] ?? narrative.ctaLabel);

  let sections = planSections(input, narrative.arc, conversion);
  sections = orderByNarrative(sections, narrative.arc, input.seed);
  sections = applyVisualRhythm(sections);

  // Validação + recomposição LOCAL antes de qualquer renderização.
  let validation = validateArchitecture({ sections, explicitRequests: input.explicitRequests, niche: narrative.niche, ctaLabel }, 1);
  for (let attempt = 2; attempt <= 3 && !validation.ok; attempt++) {
    sections = repair(sections, validation.issues.map((i) => i.code), input);
    sections = applyVisualRhythm(sections);
    validation = validateArchitecture({ sections, explicitRequests: input.explicitRequests, niche: narrative.niche, ctaLabel }, attempt);
  }

  return {
    version: "NEXORA_VISUAL_ARCHITECTURE_V1",
    identity: { brand: input.brand, niche: narrative.niche, positioning: input.positioning, audience: input.audience },
    objective: { primary: input.goal, conversion, ctaLabel },
    visualDirection: {
      composition: input.composition,
      rhythm: input.rhythm,
      hierarchy: input.hierarchy,
      density: input.density,
      textToImageRatio: input.textToImageRatio,
    },
    navigation: { strategy: input.navigation, items: navItems(sections) },
    sections,
    conversionPath: sections.filter((s) => s.ctaRelevance !== "none").map((s) => s.sectionType),
    visualRhythm: rhythmSignature(sections),
    footerStrategy: footerStrategy(input, sections),
    referenceInfluence: input.referenceInfluence ?? "moderate",
    responsive: {
      desktop: "grade completa, composição assimétrica preservada",
      tablet: "grades de 3+ colunas colapsam para 2; mídia lateral vira bloco superior",
      mobile: "empilhamento por prioridade, CTA primário antecipado, secundários colapsados ou em carrossel",
    },
    validation,
  };
}

function planSections(input: ArchitectureInput, arc: string[], conversion: string): SectionPurposeSpec[] {
  const blocked = new Set(input.negativeStructureHints.map((h) => h.replace(/-as-mandatory-section$/, "")));
  const explicit = new Set(input.explicitRequests);
  const seen = new Set<string>();
  const specs: SectionPurposeSpec[] = [];

  const push = (kind: string, priority: number, why: string, isExplicit: boolean) => {
    const base = PURPOSE_LIBRARY[kind];
    if (!base || seen.has(kind)) return;
    if (blocked.has(kind) && !isExplicit) return;
    // Seções genéricas de "espaço/experiência" e "galeria/trabalhos e
    // ambiente" só existem se o usuário pedir explicitamente.
    if ((kind === "experience" || kind === "gallery") && !isExplicit) return;
    seen.add(kind);
    specs.push({
      ...base,
      sectionType: kind,
      businessGoal: conversion,
      priority: isExplicit ? "critical" : PRIORITY_MAP(priority),
      explicit: isExplicit,
      why,
    });
  };

  // 1. Abertura sempre existe (a variante visual é decidida a jusante).
  push("hero", 100, "abertura comunica o negócio e a ação principal", false);

  // 2. Estrutura vinda da intenção do prompt (autoridade máxima).
  for (const s of input.plannedSections) {
    if (s.kind === "hero") continue;
    push(s.kind, s.priority, s.why ?? "derivado da intenção do prompt", !!s.explicit || explicit.has(s.kind));
  }

  // 3. Requisitos explícitos que ainda não entraram.
  for (const kind of input.explicitRequests) push(kind, 100, `solicitado explicitamente: ${kind}`, true);

  // 4. Complemento pela narrativa do nicho quando falta substância.
  const minimum = input.contentVolume === "sparse" ? 4 : input.contentVolume === "rich" ? 8 : 6;
  for (const kind of arc) {
    if (specs.length >= minimum) break;
    push(kind, 40, `arco natural do nicho: ${kind}`, false);
  }

  // 5. Blocos condicionais (nunca inventar dados).
  if (input.hasUserStats) push("stats", 40, "dados reais fornecidos pelo usuário", false);
  if (!input.hasUserTestimonials) {
    const i = specs.findIndex((s) => s.sectionType === "proof" && !s.explicit);
    if (i >= 0 && !input.features.includes("depoimentos")) specs.splice(i, 1);
  }

  // 6. Fechamento de conversão.
  if (!specs.some((s) => s.sectionType === "conversion" || s.sectionType === "scheduling" || s.sectionType === "contact"))
    push("conversion", 70, "fechamento alinhado ao objetivo do negócio", false);

  return specs;
}

function orderByNarrative(sections: SectionPurposeSpec[], arc: string[], seed: string): SectionPurposeSpec[] {
  const rank = (kind: string) => {
    const i = arc.indexOf(kind);
    return i < 0 ? arc.length + 5 : i;
  };
  const flip = hash(seed) % 2 === 0;
  const closing = new Set(["conversion", "scheduling", "contact", "location"]);

  const body = sections.filter((s) => s.sectionType !== "hero" && !closing.has(s.sectionType));
  const tail = sections.filter((s) => closing.has(s.sectionType));
  const hero = sections.filter((s) => s.sectionType === "hero");

  body.sort((a, b) => {
    if (a.explicit !== b.explicit) return a.explicit ? -1 : 1;
    const d = rank(a.sectionType) - rank(b.sectionType);
    return d !== 0 ? d : 0;
  });

  // Variação estrutural determinística: dois projetos do mesmo nicho podem
  // trocar a ordem do bloco de meio sem quebrar a lógica comercial.
  if (flip && body.length >= 4) {
    const mid = Math.floor(body.length / 2);
    const swap = body.splice(mid, 1)[0];
    if (swap) body.splice(Math.max(1, mid - 2), 0, swap);
  }

  tail.sort((a, b) => rank(a.sectionType) - rank(b.sectionType));
  return [...hero, ...body, ...tail];
}

function repair(sections: SectionPurposeSpec[], codes: string[], input: ArchitectureInput): SectionPurposeSpec[] {
  let out = [...sections];

  if (codes.includes("DUPLICATE_SECTION")) {
    const seen = new Set<string>();
    out = out.filter((s) => (seen.has(s.sectionType) ? false : (seen.add(s.sectionType), true)));
  }
  if (codes.includes("NO_PRIMARY_CTA")) {
    const last = out[out.length - 1];
    if (last) out[out.length - 1] = { ...last, ctaRelevance: "primary", priority: "critical" };
  }
  if (codes.includes("CTA_OVERLOAD")) {
    let kept = 0;
    out = out.map((s) =>
      s.ctaRelevance === "primary" && ++kept > 2 ? { ...s, ctaRelevance: "secondary" as const } : s,
    );
  }
  if (codes.includes("CARD_MONOTONY") || codes.includes("LOW_VARIETY")) {
    out = out.map((s, i) =>
      s.rhythm === "CARDS" && i % 2 === 1 && !s.explicit
        ? { ...s, rhythm: "TEXT_IMAGE" as const, recommendedLayout: "alternating_rows" as const }
        : s,
    );
  }
  if (codes.includes("MEDIA_OVERLOAD")) {
    let budget = Math.ceil(out.length / 2);
    out = out.map((s) =>
      s.recommendedMedia === "none" || s.priority === "critical" || budget-- > 0
        ? s
        : { ...s, recommendedMedia: "none" as const },
    );
  }
  if (codes.includes("DECORATIVE_MEDIA")) {
    out = out.map((s) => (s.recommendedMedia === "decorative" ? { ...s, recommendedMedia: "none" as const } : s));
  }
  if (codes.includes("WEAK_OPENING") && out[0]) {
    out[0] = { ...out[0], priority: "critical", ctaRelevance: "primary" };
  }
  for (const code of codes) {
    const missing = /^MISSING_EXPLICIT_(.+)$/.exec(code)?.[1];
    const base = missing ? PURPOSE_LIBRARY[missing] : undefined;
    if (missing && base && !out.some((s) => s.sectionType === missing)) {
      out.splice(Math.max(1, out.length - 1), 0, {
        ...base,
        sectionType: missing,
        businessGoal: input.conversion,
        priority: "critical",
        explicit: true,
        why: `requisito explícito restaurado pela validação: ${missing}`,
      });
    }
  }
  return out;
}

function navItems(sections: SectionPurposeSpec[]): string[] {
  return sections
    .filter((s) => s.sectionType !== "hero" && s.sectionType !== "conversion" && s.priority !== "low")
    .slice(0, 5)
    .map((s) => s.sectionType);
}

function footerStrategy(input: ArchitectureInput, sections: SectionPurposeSpec[]): PageArchitecture["footerStrategy"] {
  const blocks = ["identidade", "navegação"];
  if (sections.some((s) => s.sectionType === "contact") || input.features.includes("whatsapp")) blocks.push("contato");
  if (sections.some((s) => s.sectionType === "location")) blocks.push("endereço/horários");
  blocks.push("direitos");
  return { kind: input.contentVolume === "sparse" ? "minimal" : "columns", blocks };
}
