/**
 * NEXORA — ORQUESTRADOR CENTRAL MULTIAGENTE.
 *
 * Camada fina que coordena os motores já existentes (site-brain, brand-engine,
 * design-engine, generator, autofix) como AGENTES NOMEADOS sobre uma única
 * `ProjectSpec` (Memória do Projeto). Não reescreve pipeline; orquestra.
 *
 * Fluxo:
 *  PM → Classifier → Architect (blueprint) → Niche → UX/UI (design engine)
 *  → Content/SEO (briefing) → QA (validateAgainstBlueprint) → Validator → Publisher
 *
 * Bloqueia publicação quando a Validação Final reprovar.
 */
import {
  analyzePrompt,
  blueprintFor,
  briefingForPrompt,
  buildLibrarySkeleton,
  fetchNicheLibrary,
  sectionPlan,
  validateAgainstBlueprint,
  type NicheKey,
  type LibrarySkeleton,
  type LibraryComponent,
} from "./site-brain.server";

export type AgentName =
  | "product_manager" | "classifier" | "collector" | "architect"
  | "niche_specialist" | "ux_designer" | "ui_designer"
  | "frontend" | "backend" | "content" | "seo"
  | "performance" | "qa" | "validator" | "publisher";

export interface ProjectSpec {
  prompt: string;
  userId: string;
  /** PM */
  requirements: {
    goal: string;
    audience: string;
    city: string;
    offer: string;
    differentials: string[];
    cta: string;
    missing: string[];
  };
  /** Classifier */
  projectType: string;
  isSalesPage: boolean;
  /** Niche */
  niche: NicheKey;
  /** Architect */
  blueprint: { label: string; mustHave: string[]; forbid: string[] };
  sections: string[];
  /** UI */
  visualStyle: string;
  tone: string;
  /** Library */
  library: { components: LibraryComponent[]; references: unknown[] };
  skeleton: LibrarySkeleton;
  /** Content/SEO */
  briefing: string;
  /** Approvals */
  approvals: Partial<Record<AgentName, { ok: boolean; notes?: string }>>;
  /** Validation */
  validation?: { ok: boolean; missing: string[]; violated: string[]; score: number };
}

const log = (agent: AgentName, msg: string) =>
  console.log(`[orchestrator:${agent}] ${msg}`);

/** Constrói a Memória do Projeto rodando PM → Classifier → Architect → Niche → UX/UI → Library → Content/SEO. */
export async function buildProjectSpec(prompt: string, userId: string): Promise<ProjectSpec> {
  // AGENTE 1 — PM (interpreta) + AGENTE 2 — Classifier + Niche detection (analyzePrompt já cobre)
  log("product_manager", "analisando prompt");
  const analysis = await analyzePrompt(prompt, userId);

  // AGENTE 4 — Architect: blueprint do tipo
  const blueprint = blueprintFor(analysis.projectType);
  log("architect", `blueprint=${blueprint.label}`);

  // AGENTE 5 — Especialista no Nicho
  const sections = sectionPlan(analysis.niche);

  // AGENTE 7 — UI Designer + Library
  const library = await fetchNicheLibrary(analysis.niche);
  const skeleton = buildLibrarySkeleton(library.components, analysis.niche);
  log("ui_designer", `skeleton=${Object.values(skeleton.byCategory).filter(Boolean).length}/${skeleton.order.length}`);

  // AGENTE 10/11 — Content + SEO: briefing único compartilhado por todos os agentes
  const briefing = briefingForPrompt(analysis, library, skeleton);

  // AGENTE 3 — Collector: pergunta SOMENTE o que faltou (lista mínima)
  const missing: string[] = [];
  if (!analysis.audience) missing.push("público-alvo");
  if (!analysis.city) missing.push("cidade/região");
  if (!analysis.offer) missing.push("oferta/serviço principal");
  if (!analysis.differentials.length) missing.push("diferenciais");

  return {
    prompt,
    userId,
    requirements: {
      goal: analysis.goal,
      audience: analysis.audience,
      city: analysis.city,
      offer: analysis.offer,
      differentials: analysis.differentials,
      cta: analysis.cta,
      missing,
    },
    projectType: analysis.projectType,
    isSalesPage: analysis.isSalesPage === true,
    niche: analysis.niche,
    blueprint,
    sections,
    visualStyle: analysis.visualStyle,
    tone: analysis.tone,
    library,
    skeleton,
    briefing,
    approvals: {
      product_manager: { ok: true },
      classifier: { ok: true },
      architect: { ok: true },
      niche_specialist: { ok: true },
      ui_designer: { ok: Object.values(skeleton.byCategory).filter(Boolean).length >= 3 },
      content: { ok: true },
      seo: { ok: true },
    },
  };
}

/** AGENTE 13/14 — QA + Validador Final. Avalia HTML/texto gerado contra o blueprint. */
export function runFinalValidation(spec: ProjectSpec, generatedTextOrHtml: string) {
  const text = generatedTextOrHtml.replace(/<[^>]+>/g, " ");
  const v = validateAgainstBlueprint(text, spec.projectType as Parameters<typeof validateAgainstBlueprint>[1]);
  spec.validation = v;
  spec.approvals.qa = { ok: v.ok, notes: v.missing.join(", ") };
  spec.approvals.validator = { ok: v.ok };
  log("validator", `score=${v.score.toFixed(2)} ok=${v.ok} missing=${v.missing.length} violated=${v.violated.length}`);
  return v;
}

/** AGENTE 15 — Publisher. Lança erro se algum agente crítico reprovou. */
export function assertReadyToPublish(spec: ProjectSpec): void {
  const critical: AgentName[] = ["architect", "ui_designer", "validator"];
  const failed = critical.filter((a) => spec.approvals[a]?.ok === false);
  if (failed.length) {
    throw new Error(`ORCHESTRATOR_BLOCKED: reprovado por ${failed.join(", ")}`);
  }
  if (spec.validation && !spec.validation.ok) {
    throw new Error(
      `ORCHESTRATOR_BLOCKED: validação final reprovada (faltando: ${spec.validation.missing.join(", ") || "—"})`,
    );
  }
}

/** Reforço para retry: instrução adicional ao gerador quando o validador reprovou. */
export function reinforcementForRetry(spec: ProjectSpec): string {
  const v = spec.validation;
  if (!v || v.ok) return "";
  return [
    "REGENERAR — a entrega anterior foi REPROVADA pelo Validador Final.",
    v.missing.length ? `Seções obrigatórias FALTANDO: ${v.missing.join("; ")}.` : "",
    v.violated.length ? `Elementos PROIBIDOS detectados: ${v.violated.join("; ")}.` : "",
    `Tipo de projeto: ${spec.blueprint.label}. Cumpra integralmente a estrutura obrigatória.`,
  ].filter(Boolean).join("\n");
}

export const Orchestrator = {
  buildProjectSpec,
  runFinalValidation,
  assertReadyToPublish,
  reinforcementForRetry,
};
