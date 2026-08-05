/**
 * NEXORA — CREATIVE BRAIN (cérebro criativo principal).
 *
 * Coordena TODOS os cérebros criativos antes de qualquer página existir.
 * Interpreta Documento Mestre, nicho, objetivo, público, posicionamento,
 * branding e funcionalidades; distribui as decisões entre os motores
 * (Design Architecture, UI Intent, Frontend, Copywriter, Role Experience,
 * Dashboard Intelligence) e reúne tudo em UM único Creative Blueprint.
 *
 * Depois do freeze nenhum cérebro pode alterar o Blueprint — o UI Composer
 * passa a ser apenas executor.
 */
import {
  emptyCreativeBlueprint, writeCreative, freezeCreativeBlueprint,
  type CreativeBlueprint,
} from "./creative-blueprint";
import {
  decideArchitecture, personalizeArchitecture, architectureTokens,
  PALETTE_NAMES, TYPE_PAIRS, PRIMARY_COLORS,
} from "./design-architecture-engine";
import {
  buildProjectIntent, landingPlan, orderLandingBlocks, heroCopy, ctaCopy, faqFromIntent,
  joinPt, capUp, stripDot, type ProjectIntent, type UiBlock,
} from "./ui-intent-composer.server";
import { parseBriefing } from "./saas-landing-copywriter.server";
import { resolveNicheBlueprint } from "./saas-niche-blueprints";
import type { FrontendManifest } from "./frontend-engine.server";
import type { RoleExperienceManifest } from "./role-experience-engine.server";
import type { CreativeMemoryEntry } from "./creative-memory.server";
import { creativeSimilarity } from "./creative-memory.server";
import { creativeFingerprint } from "./creative-blueprint";
import { runCreativeDirection } from "./creative-director.server";
import { extractMasterDocument } from "./master-document-accessors";

export class CreativeBrainBlockedError extends Error {
  readonly code = "CREATIVE_BRAIN_BLOCKED";
  constructor(detail: string) {
    super(`CREATIVE_BRAIN_BLOCKED: ${detail}`);
    this.name = "CreativeBrainBlockedError";
  }
}

// Catálogo criativo oficial (única autoridade de cor/tipografia da Nexora).
const PALETTES = PALETTE_NAMES;
const TYPEFACES = TYPE_PAIRS;
const PRIMARIES = PRIMARY_COLORS;

function h32(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const at = <T,>(pool: readonly T[], seed: string): T => pool[h32(seed) % pool.length];

export type CreativeBrainInput = {
  spec: Record<string, unknown>;
  category: string;
  prompt?: string;
  nicheSlug?: string | null;
  variant: string;
  memory?: CreativeMemoryEntry[];
};

/** Limite de colisão criativa aceito contra a memória do nicho. */
const SIM_TARGET = 0.6;
const MAX_SALT = 12;

/**
 * Produz o Creative Blueprint final (congelado). Todos os cérebros escrevem
 * aqui — nenhum deles gera UI diretamente.
 *
 * ANTI-COLISÃO (P4): se o resultado ficar parecido demais com algum projeto
 * já criado no mesmo nicho, o cérebro re-decide com um sal determinístico
 * até encontrar um vetor criativo próprio (nunca aleatório).
 */
export async function runCreativeBrain(input: CreativeBrainInput): Promise<CreativeBlueprint> {
  let best: CreativeBlueprint | null = null;
  let bestSim = 1;
  for (let salt = 0; salt < MAX_SALT; salt++) {
    let bp = composeCreativeBlueprint(input, salt);
    
    // Novo fluxo: Direção Criativa Estratégica
    const md = extractMasterDocument(input.spec);
    if (md) {
      bp = await runCreativeDirection(bp, md, input.nicheSlug || "SaaS");
    }

    const sim = (input.memory ?? []).reduce(
      (m, e) => Math.max(m, creativeSimilarity(creativeFingerprint(bp), e.fingerprint)), 0);
    if (sim < bestSim) { best = bp; bestSim = sim; }
    if (sim <= SIM_TARGET) return bp;
  }
  return best as CreativeBlueprint;
}

function composeCreativeBlueprint(input: CreativeBrainInput, salt: number): CreativeBlueprint {
  const { spec, category } = input;
  const variant = salt === 0 ? input.variant : `${input.variant}::v${salt}`;
  const intent: ProjectIntent | null = buildProjectIntent(spec);
  const s = spec as {
    intention?: { goal?: string; audience?: string; business?: string; summary?: string; niche?: string };
    entities?: Array<{ name: string }>;
    modules?: Array<{ name?: string; label?: string }>;
    frontend?: FrontendManifest;
    roleExperiences?: RoleExperienceManifest[];
  };

  const nicheSlug = input.nicheSlug ?? intent?.niche ?? s.intention?.niche ?? null;
  const nicheBp = resolveNicheBlueprint(nicheSlug);
  const entities = (s.entities ?? []).map((e) => e.name);
  const modules = intent?.modules?.length
    ? intent.modules
    : (s.modules ?? []).map((m) => String(m.label ?? m.name ?? "")).filter(Boolean);
  const seed = `${variant}|${nicheSlug ?? category}|${intent?.name ?? ""}|${modules.join(",")}`;

  const bp = emptyCreativeBlueprint(seed);

  // ── 1. Creative Brain — identidade, posicionamento, público ─────────────
  const brand = intent?.name || nicheBp?.label || "Plataforma";
  const audience = intent?.audience || s.intention?.audience || "equipes operacionais";
  const goal = intent?.goal || s.intention?.goal || "";
  const positioning = [goal && stripDot(goal), audience && `para ${audience}`].filter(Boolean).join(" ");
  const personality = [
    at(["confiável", "preciso", "acolhedor", "direto", "sofisticado", "técnico"], `${seed}::p1`),
    at(["moderno", "sóbrio", "energético", "editorial", "clínico", "premium"], `${seed}::p2`),
  ];
  writeCreative(bp, "creative_brain", "identity", {
    brand,
    personality,
    positioning: positioning || brand,
    emotionalTone: intent?.problem ? `alívio de ${stripDot(intent.problem).toLowerCase()}` : "confiança operacional",
    language: "pt-BR",
  }, ["identidade derivada do Documento Mestre"]);

  writeCreative(bp, "creative_brain", "niche", {
    slug: nicheSlug,
    identity: nicheBp?.label ?? nicheSlug ?? category,
    expectations: (nicheBp?.modules ?? []).map((m) => m.name).slice(0, 8),
    language: [...new Set([...(intent?.modules ?? []), ...entities])].slice(0, 12),
    patterns: modules.slice(0, 8),
  });

  // ── 2. Design Architecture Engine → branding + design system + motion ───
  const decision = decideArchitecture({
    niche: nicheSlug, label: brand, audience, positioning,
    entities, modules, seed,
  });
  const arch = personalizeArchitecture(decision.arch, seed);
  const tokens = architectureTokens(arch);
  writeCreative(bp, "design_architecture_engine", "branding", {
    artDirection: arch.designLanguage,
    style: `${arch.designLanguage}/${arch.typeScale}`,
    references: [arch.id, arch.hero, arch.card, arch.nav],
    feeling: arch.motion === "kinetic" ? "dinâmico" : arch.motion === "none" ? "estático e sóbrio" : "fluido",
    maturity: arch.conversion === "premium" || arch.designLanguage === "enterprise" ? "enterprise"
      : arch.designLanguage === "editorial" ? "scaleup" : "startup",
  });
  writeCreative(bp, "design_architecture_engine", "designSystem", {
    architectureId: arch.id,
    architecture: arch,
    tokens: tokens as unknown as Record<string, string>,
    colors: {
      palette: intent?.palette || at(PALETTES, `${seed}::palette`),
      primary: at(PRIMARIES, `${seed}::primary`),
      surface: arch.designLanguage === "luxury" || arch.designLanguage === "industrial" ? "dark-first" : "light-first",
      accent: at(PRIMARIES, `${seed}::accent`),
    },
    typography: {
      family: intent?.typography || at(TYPEFACES, `${seed}::type`),
      scale: arch.typeScale,
      headingWeight: arch.typeScale === "display" ? "700" : arch.typeScale === "condensed" ? "600" : "650",
    },
    spacing: {
      rhythm: arch.rhythm,
      sectionGap: arch.rhythm === "airy" ? "clamp(6rem,10vw,9rem)" : arch.rhythm === "dense" ? "clamp(2.5rem,5vw,4rem)" : "clamp(4rem,7vw,6rem)",
      density: arch.dashboard.density,
    },
    radius: arch.radius,
    shadows: arch.card === "elevated" ? "soft-elevated" : arch.card === "brutal" ? "hard-offset" : arch.card === "glass" ? "diffuse-glass" : "flat",
    grid: arch.grid,
    motion: arch.motion,
    responsiveness: { breakpoints: ["sm", "md", "lg", "xl"], strategy: "mobile-first" },
  }, [`arquitetura=${arch.id} (${decision.reason})`]);

  writeCreative(bp, "design_architecture_engine", "microinteractions", {
    animations: arch.motion === "none" ? [] : [`entrada:${arch.motion}`, `hero:${arch.hero}`, `cards:${arch.card}`],
    hover: arch.card === "flat" ? "underline-shift" : arch.card === "glass" ? "glow" : "lift",
    loading: arch.dashboard.density === "rich" ? "skeleton-grid" : "skeleton-linear",
    feedback: ["toast-inline", "estado-vazio-narrativo", "confirmação-contextual"],
    transitions: arch.motion === "kinetic" ? "spring-240" : arch.motion === "subtle" ? "ease-160" : "ease-200",
  });

  // ── 3. UI Intent Composer → landing, narrativa, storytelling ────────────
  if (intent) {
    const blocks: UiBlock[] = orderLandingBlocks(intent, landingPlan(intent));
    const hero = heroCopy(intent);
    const cta = ctaCopy(intent);
    writeCreative(bp, "ui_intent_composer", "landing", {
      narrative: [...arch.narrative],
      hero: { headline: hero.headline, subheadline: hero.sub, variant: `${arch.hero}|${arch.id}|${brand}` },
      cta: { primary: cta.primary, secondary: cta.secondary, title: cta.title },
      storytelling: [
        intent.problem ? `problema: ${stripDot(intent.problem)}` : "",
        modules.length ? `solução: ${joinPt(modules, 3)}` : "",
        goal ? `transformação: ${stripDot(goal)}` : "",
      ].filter(Boolean),
      sectionOrder: blocks.map((b) => b.kind),
      blocks: blocks.map((b) => ({ kind: b.kind, title: b.title, why: b.why, evidence: b.evidence, items: b.items })),
      socialProof: (intent.kpis ?? []).slice(0, 4),
      differentiators: [...(intent.automations ?? []), ...(intent.ai ?? [])].slice(0, 6),
    });

    writeCreative(bp, "copywriter", "copy", {
      headlines: [hero.headline, ...blocks.slice(0, 4).map((b) => b.title)].filter(Boolean),
      subheadlines: [hero.sub].filter(Boolean),
      benefits: blocks.find((b) => b.kind === "benefits")?.items ?? modules.map((m) => `${capUp(m)} sob controle`),
      cta: [cta.primary, cta.secondary],
      faq: faqFromIntent(intent) ?? [],
      objections: [
        "Quanto tempo leva para começar a usar?",
        "Preciso migrar meus dados atuais?",
        "Funciona no celular durante a operação?",
      ],
    });

    writeCreative(bp, "ui_intent_composer", "ux", {
      flow: ["landing", "signup", "onboarding", ...modules.slice(0, 4).map((m) => m.toLowerCase())],
      informationArchitecture: modules,
      hierarchy: [intent.goal, intent.problem, ...modules.slice(0, 3)].filter(Boolean),
      onboarding: [
        "criar conta",
        modules[0] ? `configurar ${modules[0].toLowerCase()}` : "configurar operação",
        "convidar equipe",
      ],
      journey: (intent.roles ?? []).map((r) => `${r}: entrada → operação → resultado`),
    });
  }

  // ── 4. Copywriter (briefing do wizard) → tom e prova ────────────────────
  const briefing = input.prompt ? parseBriefing(input.prompt, nicheSlug) : null;
  writeCreative(bp, "copywriter", "conversion", {
    triggers: [arch.conversion, briefing?.tone ? `tom:${briefing.tone}` : "tom:profissional"],
    trust: ["dados isolados por organização", "histórico auditável", "suporte humano"],
    scarcity: arch.conversion === "urgency" ? ["vagas de onboarding assistido"] : [],
    socialProof: (intent?.kpis ?? []).slice(0, 3),
  });

  // ── 5. Frontend Engine → componentes, layouts, containers, navegação ────
  const fm = s.frontend ?? null;
  // CONTRATO ÚNICO (P0.2) — o FrontendManifest declara UM componente por tela
  // (`screen.component`). O Creative Blueprint expõe a coleção `components[]`.
  // Aceitamos ambos para telas legadas, mas a fonte oficial é `component`.
  const screens = (fm?.screens ?? []) as Array<{ name?: string; route?: string; layout?: string; component?: string; components?: string[] }>;
  const dsComponents = Object.values((fm?.designSystem?.components ?? {}) as Record<string, string>).filter(Boolean);
  // Componentes de arquitetura: cada slot visual do projeto vira um componente
  // concreto — é isto que dá identidade própria ao design system materializado.
  const archComponents = [
    `Hero_${arch.hero}`, `Nav_${arch.nav}`, `Header_${arch.header}`, `Footer_${arch.footer}`,
    `Card_${arch.card}`, `Form_${arch.form}`, `Table_${arch.table}`, `Chart_${arch.chart}`,
    `Grid_${arch.grid}`, `Motion_${arch.motion}`, `Radius_${arch.radius}`,
    `Kpi_${arch.dashboard.kpi}`, `Lead_${arch.dashboard.lead}`, `Density_${arch.dashboard.density}`,
  ];
  writeCreative(bp, "frontend_engine", "ui", {
    components: [...new Set([
      ...archComponents,
      ...screens.flatMap((sc) => [sc.component, ...(sc.components ?? [])]),
      ...dsComponents,
    ].filter((c): c is string => Boolean(c)))].slice(0, 40),
    layouts: [...new Set(screens.map((sc) => sc.layout ?? "").filter(Boolean))],
    containers: [arch.grid, arch.rhythm, arch.header],
    patterns: [`nav:${arch.nav}`, `form:${arch.form}`, `table:${arch.table}`, `chart:${arch.chart}`],
    cards: arch.card,
    menus: arch.nav,

    dashboards: (fm?.dashboards ?? []).map((d) => ({
      role: d.role,
      layout: `${arch.dashboard.kpi}/${arch.dashboard.lead}/${arch.dashboard.density}`,
      widgets: (d.widgets ?? []).map((w) => String((w as { title?: string; type?: string }).title ?? (w as { type?: string }).type ?? "widget")).slice(0, 12),
    })),
  }, [`frontend_manifest telas=${screens.length}`]);

  // ── 6. Role Experience → homes e jornadas internas ──────────────────────
  const roles = s.roleExperiences ?? [];
  if (roles.length) {
    writeCreative(bp, "role_experience", "ux", {
      journey: roles.map((r) => `${r.role}: ${(r as unknown as { homeRoute?: string }).homeRoute ?? "home"} → operação`),
    });
  }

  // ── 7. Criatividade — inovação e diversidade contra a memória ───────────
  const fp = creativeFingerprint({ ...bp, signature: "" });
  const mem = input.memory ?? [];
  const maxSim = mem.reduce((m, e) => Math.max(m, creativeSimilarity(fp, e.fingerprint)), 0);
  writeCreative(bp, "creative_brain", "creativity", {
    innovationLevel: Math.round(Math.min(100, 40 + (arch.narrative.length * 4) + (bp.ui.components.length))),
    diversityScore: Math.round((1 - maxSim) * 100),
    exclusiveElements: [
      `arquitetura:${arch.id}`, `hero:${arch.hero}`, `grid:${arch.grid}`,
      `card:${arch.card}`, `motion:${arch.motion}`, `nav:${arch.nav}`,
    ],
  });

  if (!bp.identity.brand || !bp.designSystem.architecture) {
    throw new CreativeBrainBlockedError("Documento Mestre insuficiente para decidir identidade/arquitetura visual");
  }

  return freezeCreativeBlueprint(bp);
}
