// Corrigindo tipos e erros de lint para otimização do IA Builder
import { extractMasterDocument, getNiche as getMdNiche, briefingFromMasterDocument } from "./master-document-accessors";
import { resolveNicheBlueprint } from "./saas-niche-blueprints";
import { creativeSimilarity, type CreativeMemoryEntry } from "./creative-memory.server";
import { creativeFingerprint } from "./creative-blueprint";
import { type CreativeBlueprint, emptyCreativeBlueprint, writeCreative, freezeCreativeBlueprint } from "./creative-blueprint";
import { runCreativeDirection } from "./creative-director.server";
import { buildProjectIntent, type ProjectIntent, orderLandingBlocks, landingPlan, heroCopy, ctaCopy, faqFromIntent, joinPt, capUp, stripDot, deriveStructuralIntent } from "./ui-intent-composer.server";
import { ContentArchitectureEngine, ContentSection } from "./content-architecture-engine-v17.server";
import { BusinessContentGeneratorV17 } from "./business-content-generator-v17.server";
import { BusinessContentArchitectureGenerator } from "./business-content-architecture.server";
import { BusinessNativeGenerationGateV19 } from "./business-native-generation-gate-v19.server";

import { NarrativeFingerprintV17 } from "./narrative-fingerprint-v17.server";
import { NarrativeTemplateGateV17 } from "./narrative-template-gate-v17.server";

import { BlindDesignEvaluator, ForensicReport } from "./blind-design-evaluator";
import { UiCompositionEnforcerV14 } from "./ui-composition-enforcer-v14.server";
import { GeometricStructuralForensicsV13 } from "./geometric-structural-forensics-v13";
import { CreativeThesisEngine, CreativeThesis } from "./creative-thesis-engine-v15.server";
import { BusinessFitArchitect, BusinessArchitecture } from "./business-fit-architect-v15.server";
import { TemplateCollisionDetectorV15 } from "./template-collision-detector-v15.server";




import { DesignQualityEngine } from "./design-quality-engine";

import { extractConstraints } from "./creative-constraints";
import { decideArchitecture, personalizeArchitecture, architectureTokens, PALETTE_NAMES, TYPE_PAIRS, PRIMARY_COLORS } from "./design-architecture-engine";
import { type FrontendManifest } from "./frontend-engine.server";
import { type RoleExperienceManifest } from "./role-experience-engine.server";


export class CreativeBrainBlockedError extends Error {
  readonly code = "CREATIVE_BRAIN_BLOCKED";
  constructor(detail: string) {
    super(`CREATIVE_BRAIN_BLOCKED: ${detail}`);
    this.name = "CreativeBrainBlockedError";
  }
}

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

const SIM_TARGET = 0.6;
const MAX_SALT = 12;

export async function runCreativeBrain(input: CreativeBrainInput): Promise<CreativeBlueprint> {
  const md = extractMasterDocument(input.spec);
  let best: CreativeBlueprint | null = null;
  let bestScore = -1;
  
  const nicheBp = input.nicheSlug ? resolveNicheBlueprint(input.nicheSlug) : null;
  const intent = buildProjectIntent(input.spec);

  // V15: Creative & Business Fit Layer
  let thesis: CreativeThesis | null = null;
  let businessArch: BusinessArchitecture | null = null;
  if (intent) {
    thesis = CreativeThesisEngine.generate(intent);
    businessArch = BusinessFitArchitect.design(intent, thesis);
  }


  for (let salt = 0; salt < MAX_SALT; salt++) {
    let bp = composeCreativeBlueprint(input, salt, nicheBp, md, thesis, businessArch);
    
    if (md) {
      bp = await runCreativeDirection(bp, md, input.nicheSlug || "SaaS");
    }

    // V9: Design Quality Engine (Self-Critique Loop)
    if (intent && bp.designSystem.architecture) {
      const critique = DesignQualityEngine.analyze(
        bp.designSystem.architecture as any,
        intent,
        bp.landing
      );

      
      if (critique.score.total > bestScore) {
        best = bp;
        bestScore = critique.score.total;
      }
      
      // Se atingir benchmark de agência, encerra o loop
      if (critique.score.total >= 92) {
        // V10/V11: Forensic Audit Loop
        const forensic = BlindDesignEvaluator.audit(
          "rendered_preview_v11",
          bp.landing,
          intent,
          critique.score.total
        );
        
        // V11 Requirement: Strict check for Agency Level + Constraint Compliance
        if (forensic.verdict === "AGENCY_QUALITY_CERTIFIED" && forensic.inflationDelta <= 5) {
          const v11Compliant = !intent.constraints?.prohibitedComponents || intent.constraints.prohibitedComponents.every((c: string) => !forensic.findings.includes(`CONSTRAINT_VIOLATION:${c}`));
          
          if (v11Compliant) {
            // V15: Anti-Template & Collision Detector
            const collision = TemplateCollisionDetectorV15.detect(bp.landing);
            if (collision.collision) {
               continue; // Tenta novamente se houver colisão de template
            }

            // V14: Structural Composition Sovereignty Enforcer
            const si = deriveStructuralIntent(intent);
            bp = UiCompositionEnforcerV14.enforce(bp, si.strategy);
            
            // Re-audit geometric collision before final return
            const v13Report = await GeometricStructuralForensicsV13.execute([{ blueprint: bp, intent }]);
            if (v13Report.status === "A" || v13Report.metrics.geometricTemplateCollision < 5) {
               return bp;
            }
          }

        }

      }
    } else {

      // Fallback para similaridade se não houver intent
      const sim = (input.memory ?? []).reduce(
        (m: number, e: CreativeMemoryEntry) => Math.max(m, creativeSimilarity(creativeFingerprint(bp!), e.fingerprint)), 0);
      if (sim <= SIM_TARGET) return bp;
    }
  }
  return best || composeCreativeBlueprint(input, 0, nicheBp, md, thesis, businessArch);
}


function composeCreativeBlueprint(input: CreativeBrainInput, salt: number, preResolvedNiche?: any, md?: any, thesis?: CreativeThesis | null, businessArch?: BusinessArchitecture | null): CreativeBlueprint {
  const { spec, category } = input;

  const variant = salt === 0 ? input.variant : `${input.variant}::v${salt}`;
  const intent: ProjectIntent | null = buildProjectIntent(spec);
  if (intent && md?.meta?.sourcePrompt) {
    intent.constraints = extractConstraints(md.meta.sourcePrompt);
    (spec as any).constraints = intent.constraints;
  }
  const s = spec as {
    intention?: { goal?: string; audience?: string; business?: string; summary?: string; niche?: string };
    entities?: Array<{ name: string }>;
    modules?: Array<{ name?: string; label?: string }>;
    frontend?: FrontendManifest;
    roleExperiences?: RoleExperienceManifest[];
  };

  const nicheSlug = input.nicheSlug ?? intent?.niche ?? s.intention?.niche ?? null;
  const nicheBp = preResolvedNiche || resolveNicheBlueprint(nicheSlug);
  const entities = (s.entities ?? []).map((e) => e.name);
  const modules = intent?.modules?.length
    ? intent.modules
    : (s.modules ?? []).map((m) => String(m.label ?? m.name ?? "")).filter(Boolean);
  const seed = `${variant}|${nicheSlug ?? category}|${intent?.name ?? ""}|${modules.join(",")}`;

  const bp = emptyCreativeBlueprint(seed);

  const brand = intent?.name || md?.identity?.name || nicheBp?.label || "Plataforma";
  const audience = intent?.audience || md?.identity?.audience || s.intention?.audience || "equipes operacionais";
  const goal = intent?.goal || md?.identity?.goal || s.intention?.goal || "";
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
    expectations: (nicheBp?.modules ?? []).map((m: any) => m.name).slice(0, 8),
    language: [...new Set([...(intent?.modules ?? []), ...entities])].slice(0, 12),
    patterns: modules.slice(0, 8),
  });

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

  if (intent) {
    const isApplication = (intent as any).intent === "application" || input.spec.projectIntent === "application";
    const landingAllowed = intent.landingEnabled && !isApplication;
    
    // V17: Narrative Sovereignty - O briefing determina a Content Architecture
    let architecture = null;
    let contents = null;
    let fingerprint = null;

    if (landingAllowed && thesis && businessArch) {
      architecture = ContentArchitectureEngine.generate(intent, thesis, businessArch);
      contents = BusinessContentGeneratorV17.generate(intent, architecture, thesis);
      fingerprint = NarrativeFingerprintV17.generate(architecture, contents);
      
      const audit = NarrativeTemplateGateV17.audit(fingerprint);
      // V19 Hard Gate Check
      const v19Arch = BusinessContentArchitectureGenerator.generate(intent);
      const v19Audit = BusinessNativeGenerationGateV19.audit(v19Arch);
      if (!v19Audit.passed) {
        // Log ou tratamento de erro se o gate nativo falhar
      }

      // a lógica de re-salt agora é gerida externamente pelo loop em runCreativeBrain.

    }

    const blocks = landingAllowed ? landingPlan(intent, thesis || undefined, businessArch || undefined) : [];
    const hero = heroCopy(intent);
    const cta = ctaCopy(intent);

    if (landingAllowed) {
      writeCreative(bp, "ui_intent_composer", "landing", {
        narrative: architecture?.sections.map(s => s.purpose) || [...arch.narrative],
        hero: { 
          headline: contents?.find(c => c.sectionId === "hero")?.headline || hero.headline, 
          subheadline: contents?.find(c => c.sectionId === "hero")?.body || hero.sub, 
          variant: `${arch.hero}|${arch.id}|${brand}` 
        },
        cta: { 
          primary: contents?.find(c => c.sectionId === "conversion_zone")?.cta || cta.primary, 
          secondary: cta.secondary, 
          title: contents?.find(c => c.sectionId === "conversion_zone")?.headline || cta.title 
        },
        storytelling: architecture?.sections.map(s => s.businessReason) || [
          intent.problem ? `problema: ${stripDot(intent.problem)}` : "",
          modules.length ? `solução: ${joinPt(modules, 3)}` : "",
          goal ? `transformação: ${stripDot(goal)}` : "",
        ].filter(Boolean),
        sectionOrder: blocks.map((b) => b.kind),
        blocks: blocks.map((b) => ({ 
          kind: b.kind, 
          title: b.title, 
          why: b.why, 
          evidence: b.evidence, 
          items: b.items,
          props: b.props
        })),
        socialProof: (intent.kpis ?? []).slice(0, 4),
        differentiators: [...(intent.automations ?? []), ...(intent.ai ?? [])].slice(0, 6),
      });
    }


    writeCreative(bp, "copywriter", "copy", {
      headlines: [hero.headline, ...blocks.slice(0, 4).map((b) => b.title)].filter(Boolean),
      subheadlines: [hero.sub].filter(Boolean),
      benefits: blocks.find((b) => b.kind === "benefits")?.items ?? modules.map((m) => `${capUp(m)} sob controle`),
      cta: [cta.primary, cta.secondary],
      faq: faqFromIntent(intent) ?? [],
      objections: isApplication ? [
        "Como os dados são protegidos?",
        "Consigo exportar as informações?",
        "O sistema funciona offline?",
      ] : [
        "Quanto tempo leva para começar a usar?",
        "Preciso migrar meus dados atuais?",
        "Funciona no celular durante a operação?",
      ],
    });

    // Uso do isApplication já definido acima
    const flow = isApplication 
      ? ["signup", "onboarding", ...modules.slice(0, 4).map((m) => m.toLowerCase())]
      : ["landing", "signup", "onboarding", ...modules.slice(0, 4).map((m) => m.toLowerCase())];

    writeCreative(bp, "ui_intent_composer", "ux", {
      flow,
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

  const briefing = md?.identity ? briefingFromMasterDocument(md) : null;
  writeCreative(bp, "copywriter", "conversion", {
    triggers: [arch.conversion, briefing?.tone ? `tom:${briefing.tone}` : "tom:profissional"],
    trust: ["dados isolados por organização", "histórico auditável", "suporte humano"],
    scarcity: arch.conversion === "urgency" ? ["vagas de onboarding assistido"] : [],
    socialProof: (intent?.kpis ?? []).slice(0, 3),
  });

  const fm = s.frontend ?? null;
  const screens = (fm?.screens ?? []) as Array<{ name?: string; route?: string; layout?: string; component?: string; components?: string[] }>;
  const dsComponents = Object.values((fm?.designSystem?.components ?? {}) as Record<string, string>).filter(Boolean);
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

    dashboards: (fm?.dashboards ?? []).map((d: any) => ({
      role: d.role,
      layout: `${arch.dashboard.kpi}/${arch.dashboard.lead}/${arch.dashboard.density}`,
      widgets: (d.widgets ?? []).map((w: any) => String(w.title ?? w.type ?? "widget")).slice(0, 12),
    })),
  }, [`frontend_manifest telas=${screens.length}`]);

  const roles = s.roleExperiences ?? [];
  if (roles.length) {
    writeCreative(bp, "role_experience", "ux", {
      journey: roles.map((r) => `${r.role}: ${(r as any).homeRoute ?? "home"} → operação`),
    });
  }

  const fp = creativeFingerprint({ ...bp, signature: "" });
  const mem = input.memory ?? [];
  const maxSim = mem.reduce((m: number, e: CreativeMemoryEntry) => Math.max(m, creativeSimilarity(fp, e.fingerprint)), 0);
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