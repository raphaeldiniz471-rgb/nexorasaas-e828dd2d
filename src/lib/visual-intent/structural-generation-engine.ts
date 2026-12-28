/**
 * NEXORA — STRUCTURAL GENERATION ENGINE.
 *
 * A estrutura NASCE da intenção. Não existe ordem canônica, não existe hero
 * obrigatório, não existe lista fixa de seções. Só entra na página o bloco que
 * tem justificativa (why) + evidência do prompt (ou decisão explícita da
 * inteligência quando o prompt é genérico).
 */
import { candidatesFor, chooseVariant, pickBySeed } from "./component-variants";
import { findConstraint, isUnderdetermined } from "./constraint-priority";
import type {
  ComposedSection,
  CreativeDirection,
  Evidence,
  ExperienceArchitecture,
  OpeningKind,
  PromptInterpretation,
  SectionWidth,
} from "./types";

function evOf(intent: PromptInterpretation, field: string): Evidence[] {
  return intent.evidence.filter((e) => e.field === field || e.field.startsWith(field));
}

/** V6 — abertura escolhida jamais pode contrariar composição proibida. */
const OPENING_COMPOSITION: Partial<Record<OpeningKind, string>> = {
  editorial: "editorial",
  immersive: "immersive",
  hero: "centered",
};
const OPENING_FALLBACK: OpeningKind[] = ["statement", "image", "product", "commercial", "gallery", "interface", "hero"];

function guardOpening(opening: OpeningKind, intent: PromptInterpretation): OpeningKind {
  const forbidden = intent.visualConstraints?.composition?.forbidden ?? [];
  const clashes = (k: OpeningKind) => {
    const c = OPENING_COMPOSITION[k];
    return !!c && forbidden.includes(c);
  };
  if (!clashes(opening)) return opening;
  return OPENING_FALLBACK.find((k) => !clashes(k)) ?? "statement";
}

function decideOpening(intent: PromptInterpretation, direction: CreativeDirection, seed: string): OpeningKind {
  const raw = ((): OpeningKind => {
    if (intent.openingHint) return intent.openingHint;
    if (findConstraint(intent, "require", "fullscreen")) return "immersive";
    if (findConstraint(intent, "forbid", "images")) return "statement";
    if (direction.hierarchy === "image-dominant") return intent.features.includes("galeria") ? "gallery" : "image";
    if (direction.hierarchy === "product-dominant") return "product";
    if (intent.features.includes("dashboard") || intent.features.includes("login")) return "interface";
    if (intent.styles.includes("editorial")) return "editorial";
    if (intent.styles.includes("cinematografico") || intent.styles.includes("imersivo")) return "immersive";
    if (intent.emotions.includes("urgencia") || intent.cta.strategy === "purchase") return "commercial";
    if (isUnderdetermined(intent))
      return pickBySeed(["hero", "statement", "editorial", "image", "product"] as const, seed, "opening");
    return "hero";
  })();
  return guardOpening(raw, intent);
}


/** Modelo de prioridade — densidade nunca remove o que o usuário pediu. */
export const SECTION_PRIORITY = {
  EXPLICIT: 100,
  STRONG_INTENT: 80,
  CONVERSION: 70,
  SEMANTIC: 50,
  DEFAULT: 20,
} as const;

/** Pedido explícito (vocabulário semântico) → seção do motor. */
const EXPLICIT_TO_SECTION: Record<string, { kind: string; role: string; family: string }> = {
  services: { kind: "offer", role: "o que é entregue", family: "features" },
  experience: { kind: "story", role: "experiência do negócio", family: "content" },
  gallery: { kind: "gallery", role: "prova visual do trabalho", family: "gallery" },
  team: { kind: "people", role: "quem faz", family: "content" },
  social_proof: { kind: "proof", role: "prova social", family: "testimonials" },
  location: { kind: "location", role: "onde estamos", family: "content" },
  faq: { kind: "faq", role: "objeções", family: "faq" },
  pricing: { kind: "pricing", role: "valores", family: "pricing" },
  scheduling: { kind: "scheduling", role: "agendamento/reserva", family: "cta" },
  catalog: { kind: "catalog", role: "catálogo/produtos", family: "features" },
  blog: { kind: "editorialFeed", role: "conteúdo publicado", family: "content" },
  contact: { kind: "contact", role: "contato real", family: "cta" },
  about: { kind: "story", role: "narrativa/contexto", family: "content" },
  benefits: { kind: "value", role: "proposta de valor", family: "content" },
};

/** Seções candidatas com justificativa — só entram as que a intenção sustenta. */
function planSections(
  intent: PromptInterpretation,
  direction: CreativeDirection,
  seed: string,
): ComposedSection[] {
  const out: ComposedSection[] = [];
  const cards = direction.componentStyle.cards;
  const width = (w: SectionWidth): SectionWidth => (direction.composition === "immersive" ? "full" : w);
  const asym = direction.composition === "asymmetric" || direction.composition === "editorial";
  const explicit = intent.explicitSectionRequests ?? [];
  const explicitKinds = new Set(explicit.map((k) => EXPLICIT_TO_SECTION[k]?.kind).filter(Boolean));

  const add = (
    kind: string,
    role: string,
    family: Parameters<typeof candidatesFor>[0],
    why: string,
    field: string,
    opts?: Partial<ComposedSection>,
  ) => {
    if (out.some((s) => s.kind === kind)) return;
    const isExplicit = explicitKinds.has(kind);
    out.push({
      kind,
      role,
      variant: chooseVariant(family, candidatesFor(family, intent, direction), `${seed}:${kind}`),
      width: opts?.width ?? width("contained"),
      columns: opts?.columns ?? (cards ? 3 : 1),
      asymmetric: opts?.asymmetric ?? asym,
      overlap: opts?.overlap ?? (direction.rhythm === "cinematic" || direction.composition === "immersive"),
      emphasis: opts?.emphasis ?? (isExplicit ? "high" : "medium"),
      priority: isExplicit ? SECTION_PRIORITY.EXPLICIT : (opts?.priority ?? SECTION_PRIORITY.SEMANTIC),
      why: isExplicit ? `${why} (pedido explícito do usuário)` : why,
      evidence: evOf(intent, field),
    });
  };

  // Substância do negócio (sempre há um bloco de proposta de valor).
  add("value", "proposta de valor", "content", "explicar o que é e para quem, conforme objetivo lido no prompt", "goal", {
    emphasis: "high",
  });

  if (intent.features.includes("galeria") || direction.hierarchy === "image-dominant")
    add("gallery", "prova visual do trabalho", "gallery", "usuário pediu galeria/portfólio ou o visual é protagonista", "features", {
      width: width("wide"),
      columns: 3,
    });

  if (intent.features.length || intent.contentVolume !== "sparse")
    add("offer", "o que é entregue", "features", "traduzir funcionalidades/serviços declarados em blocos navegáveis", "features", {
      columns: cards ? 3 : 2,
    });

  if (intent.features.includes("catalogo") || intent.features.includes("checkout"))
    add("catalog", "catálogo/produtos", "features", "usuário pediu produtos, loja, menu ou cardápio", "features", { columns: cards ? 3 : 2 });

  if (intent.features.includes("agendamento") || intent.features.includes("reserva"))
    add("scheduling", "agendamento/reserva", "cta", "usuário pediu agendamento ou reserva como ação central", "features", {
      emphasis: "high",
    });

  if (intent.contentVolume === "rich" || direction.rhythm === "flowing" || intent.styles.includes("editorial"))
    add("story", "narrativa/contexto", "content", "prompt pede profundidade de conteúdo ou ritmo narrativo", "goal");

  if (intent.features.includes("equipe"))
    add("people", "quem faz", "content", "usuário citou equipe/quem somos", "features");

  if (intent.features.includes("depoimentos") || intent.emotions.includes("confianca"))
    add("proof", "prova social", "testimonials", "confiança é parte da intenção lida no prompt", "emotions");

  if (intent.features.includes("precos") && !findConstraint(intent, "forbid", "pricing"))
    add("pricing", "valores", "pricing", "usuário pediu preços/planos", "features");

  if (intent.features.includes("faq"))
    add("faq", "objeções", "faq", "usuário pediu dúvidas frequentes", "features");

  if (intent.features.includes("blog"))
    add("editorialFeed", "conteúdo publicado", "content", "usuário pediu blog/artigos", "features");

  if (intent.features.includes("mapa") || intent.features.includes("formulario") || intent.features.includes("whatsapp"))
    add("contact", "contato real", "cta", "canais de contato citados no prompt", "features");

  // PRIORIDADE ABSOLUTA: tudo que o usuário pediu explicitamente existe na página.
  for (const key of explicit) {
    const map = EXPLICIT_TO_SECTION[key];
    if (!map) continue;
    add(map.kind, map.role, map.family as Parameters<typeof candidatesFor>[0], `solicitado explicitamente: ${key}`, "explicitSectionRequests", {
      emphasis: "high",
      priority: SECTION_PRIORITY.EXPLICIT,
    });
  }

  // Quantidade pedida explicitamente ("crie 8 seções") tem prioridade sobre densidade.
  const target = intent.requestedSectionCount ?? 0;
  if (target > out.length + 1) {
    const pool: Array<[string, string, Parameters<typeof candidatesFor>[0]]> = [
      ["story", "narrativa/contexto", "content"],
      ["people", "quem faz", "content"],
      ["gallery", "prova visual do trabalho", "gallery"],
      ["proof", "prova social", "testimonials"],
      ["differentiators", "o que diferencia", "features"],
      ["process", "como funciona", "content"],
      ["contact", "contato real", "cta"],
      ["faq", "objeções", "faq"],
    ];
    const ordered = pickBySeed([pool, [...pool].reverse()] as const, seed, "fill");
    for (const [kind, role, family] of ordered) {
      if (out.length + 1 >= target) break;
      add(kind, role, family, `usuário pediu ${target} seções — profundidade adicional coerente com o contexto`, "goal", {
        priority: SECTION_PRIORITY.STRONG_INTENT,
      });
    }
  }

  // Fechamento de conversão coerente com a estratégia.
  add("conversion", "fechamento", "cta", `estratégia de conversão ${direction.ctaStrategy.strategy}`, "features", {
    width: direction.ctaStrategy.intensity === "aggressive" ? width("full") : width("contained"),
    emphasis: "high",
    priority: SECTION_PRIORITY.CONVERSION,
  });

  // Restrições negativas removem seções não pedidas explicitamente.
  const blocked = new Set(
    (intent.negativeStructureHints ?? [])
      .map((h) => /^(.+)-as-mandatory-section$/.exec(h)?.[1] ?? "")
      .map((k) => EXPLICIT_TO_SECTION[k]?.kind ?? "")
      .filter(Boolean),
  );
  const kept = out.filter((s) => !blocked.has(s.kind) || explicitKinds.has(s.kind));

  // SOFT CAP: densidade controla APRESENTAÇÃO, nunca a existência do que foi pedido.
  const preferred =
    intent.contentVolume === "sparse" ? 4 : intent.density === "ultra-low" ? 5 : intent.contentVolume === "rich" ? 12 : 8;
  const mandatory = kept.filter((s) => s.priority >= SECTION_PRIORITY.CONVERSION).length;
  const cap = Math.max(preferred, mandatory, intent.requestedSectionCount ?? 0);

  let trimmed = kept;
  if (kept.length > cap) {
    const removable = [...kept]
      .filter((s) => s.priority < SECTION_PRIORITY.CONVERSION)
      .sort((a, b) => a.priority - b.priority)
      .slice(0, kept.length - cap);
    const drop = new Set(removable);
    trimmed = kept.filter((s) => !drop.has(s));
  }

  // Ordem por intenção (não canônica): prioridades do usuário sobem.
  const priority = new Set(intent.priorities);
  return trimmed.sort((a, b) => {
    if (a.kind === "conversion") return 1;
    if (b.kind === "conversion") return -1;
    const pa = a.priority + (priority.has(a.kind) ? 5 : 0);
    const pb = b.priority + (priority.has(b.kind) ? 5 : 0);
    return pb - pa;
  });
}

export function buildExperienceArchitecture(
  intent: PromptInterpretation,
  direction: CreativeDirection,
  seed: string,
): ExperienceArchitecture {
  const opening = decideOpening(intent, direction, seed);
  const sections = planSections(intent, direction, seed);
  const navVariant = chooseVariant("nav", candidatesFor("nav", intent, direction), seed);
  const footerVariant = chooseVariant("footer", candidatesFor("footer", intent, direction), seed) as
    | "minimal"
    | "columns"
    | "bold"
    | "split";

  return {
    opening,
    hasHero: opening === "hero" || opening === "image" || opening === "commercial",
    navigation: navVariant === "hidden" ? "none" : intent.navigation,
    sections,
    container: {
      maxWidth: direction.composition === "immersive" ? 1440 : direction.density === "ultra-low" ? 1080 : 1200,
      gutter: direction.density === "high" ? "tight" : direction.density === "ultra-low" ? "generous" : "normal",
    },
    storytelling: sections.some((s) => s.kind === "story"),
    gallery: sections.some((s) => s.kind === "gallery"),
    cardsAllowed: direction.componentStyle.cards,
    footer: intent.contentVolume === "sparse" && direction.density !== "high" ? "minimal" : footerVariant,
    sectionCount: sections.length,
  };
}
