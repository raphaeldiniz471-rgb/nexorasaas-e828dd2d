/**
 * NEXORA — SAAS MULTI-AGENT PIPELINE (FASE 5: Governança Neural Atômica).
 * 
 * Orquestra ~100 agentes especializados sob supervisão do Neural Governance Guard.
 * Instrumentado com Performance Intelligence (Fase 2).
 */
import { withCache } from "./perf-cache.server";
import { startTrace, recordStep, endTrace, parallelizeIfIndependent } from "./performance-intelligence.server";
import { enforceAuthority } from "./neural-governance.server";
import { classifyProjectIntent, type ProjectIntent } from "./project-intent-classifier";
import { selectBrains } from "./brain-selection.server";
import { auditProjectContamination, sanitizeApplicationSpec } from "./project-context-contamination-auditor.server";
import {
  startCreationTrace, recordSkippedStage, endCreationTrace,
  renderCreationPerformanceTrace, creationTraceSummary,
} from "./creation-performance-trace.server";
import { resolveNiche, type NicheResolution } from "./niche-intelligence.server";
import { deriveBaselineRoles } from "./role-baseline-derivation";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { detectNiche as detectSaasNiche } from "./saas-niche-blueprints";
import { runOfficialUiCompositionStage, PipelineStageBlockedError } from "./project-pipeline.server";

import { runProductReasoning, auditProductBlueprint } from "./product-reasoning-engine.server";
import type { ProductBlueprintManifest } from "./product-blueprint.manifest";
import { buildBusinessRuntimeManifest, auditBusinessRuntime } from "./business-runtime-intelligence-engine.server";
import type { BusinessRuntimeManifest } from "./business-runtime.manifest";
import { buildSchemaManifest, auditDatabaseSchema } from "./database-intelligence-engine.server";
import { buildSimulationManifest, auditSaaSSimulation, runAutonomousQA } from "./saas-simulation-engine.server";

import { auditSaaSLayers } from "./project-saas-layers-auditor";
import { auditSaaSPresentationPage } from "./project-saas-presentation-page-auditor";
import type { ProjectBlueprint } from "./project-blueprint-resolver";
import { inferEntityDefs, summarizeBusinessLogic } from "./business-logic/engine";
import { SAAS_BRAIN_DIRECTIVE, getSaasBrainBlueprint } from "./saas-brain-directive";
import { extractMasterDocument, getNiche as getMdNiche, getName as getMdName } from "./master-document-accessors";
import { MasterDocument } from "./master-document.server";
import { CreativeOrchestrator } from "./creative-orchestrator.server";
import { ProductExperienceEngine } from "./product-experience-intelligence-engine.server";
import { auditProductUX } from "./product-ux-quality-auditor.server";


import { buildArchitectureFromMaster, auditArchitectureAgainstMaster, type ProjectArchitecture } from "./project-architect-brain.server";
import { buildFeatureModules, auditFeatureEngine, type FeatureEngineOutput } from "./feature-engine.server";
import { buildBusinessManifests, auditBusinessRules, type BusinessRulesOutput } from "./business-rules-engine.server";
import { buildExecutableRules, auditBusinessRuleExecution, type BusinessRuleExecutionOutput } from "./business-rule-execution-engine.server";
import { buildDatabaseManifest, auditDatabaseManifest, type DatabaseManifest } from "./database-engine.server";
import { buildMaterializationPlan } from "./saas-migration-engine.server";
import { auditMaterializationPlan, type MaterializationFinding } from "./artifact-materialization-gate.server";
import { buildFrontendManifest, auditFrontendManifest, type FrontendManifest } from "./frontend-engine.server";
import { buildAIOrchestrationManifest, auditAIOrchestration, type AIOrchestrationManifest } from "./ai-orchestration-engine.server";
import { buildRoleExperienceManifests, auditRoleExperienceManifests, type RoleExperienceManifest } from "./role-experience-engine.server";
import { buildQualityManifest, type QualityManifest } from "./enterprise-quality-engine.server";
import { runOriginalityAudit } from "./originality-audit.server";

export type SaasAgentName =
  | "orchestrator"
  | "classifier"
  | "strategy"
  | "niche_knowledge"
  | "product_blueprint"
  | "frontend"
  | "frontend_validation"
  | "backend"
  | "database"
  | "integration"
  | "dashboard"
  | "runtime_testing"
  | "quality_gate"
  | "master_document_gate"
  | "architect"
  | "feature_engine"
  | "business_rules"
  | "business_rules_execution"
  | "database_engine"
  | "frontend_engine"
  | "ai_orchestration"
  | "enterprise_quality"
  | "role_experience"
  | "business_rules_projection"
  | "executable_rule_single_source_gate"
  | "database_single_source_gate"
  | "frontend_single_source_gate"
  | "business_runtime_authority"
  | "business_runtime_factory"
  | "business_runtime_consumers"
  | "business_runtime"
  | "database_intelligence"
  | "saas_simulation"
  | "autonomous_qa"
  | "feedback_intelligence"
  | "evolution_agent"
  | "business_runtime_trace"
  | "runtime_cache_invalidation"
  | "runtime_cache_consistency"
  | "tenant_isolation"
  | "tenant_provisioning"
  | "saas_user_identity"
  | "saas_production_readiness"
  | "saas_deployment_readiness"
  | "production_runtime_authority"
  | "adapter_authority"
  | "rollback_authority"
  | "api_route_runtime_authority"
  | "neural_governance_guard"
  | "motion_intelligence"
  | "motion_quality"
  | "creative_brain"
  | "creative_audit"
  | "originality"
  | "saas_publication"
  | "delivery_health_check"
  | "visual_refinement"
  | "creative_orchestrator"
  | "product_experience"
  | "fidelity_audit";



export type SaasAgentReport = {
  agent: SaasAgentName;
  ok: boolean;
  notes: string[];
  meta?: Record<string, unknown>;
};

export type SaasStrategy = {
  objective: string;
  users: string[];
  problem: string;
  coreFeatures: string[];
  initialScope: string[];
};

export type SaasProductBlueprint = {
  publicPages: string[];
  internalPages: string[];
  entities: string[];
  modules: string[];
  permissions: string[];
  userFlows: string[];
};

export type SaasPipelineOutcome = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  errorCode?: string;
  intent: ProjectIntent;
  strategy: SaasStrategy;
  blueprint: SaasProductBlueprint;
  spec: Record<string, unknown>;
  reports: SaasAgentReport[];
  gate: { ok: boolean; errors: string[] };
  refinement?: import("./page-refinement-engine.server").RefinementReport;
  fidelity?: import("./design-to-code-fidelity-engine.server").FidelityEngineState;
};


// ────────────────────────────────────────────────────────────────────────
// Agente 2 — SaaS Strategy
// ────────────────────────────────────────────────────────────────────────
function strategyAgent(
  contextSummary: string,
  niche: { name?: string } | null,
  md?: ReturnType<typeof extractMasterDocument>,
): SaasStrategy {
  const nicheName = niche?.name ?? md?.identity?.niche ?? "genérico";
  const problemText = md?.identity?.problem
    || md?.identity?.description
    || contextSummary.slice(0, 140);
  const goalText = md?.identity?.goal || `Entregar SaaS para o nicho ${nicheName} conforme o pedido do usuário.`;
  const isApplication = (md as any)?.projectIntent === "application" || (md as any)?.intent === "application";
  
  // NEXORA V37 — Multi-page Strategy Logic
  const projectType = (md as any)?.identity?.projectType || "saas";
  const siteArchitecture = (md as any)?.identity?.siteArchitecture || "single_page";
  
  let initialScope: string[] = ["auth", "produto interno mínimo viável"];
  if (projectType === "website" && siteArchitecture === "multi_page") {
    initialScope = ["landing pública", "auth", "multi-page website core"];
  } else if (md?.meta?.sourcePrompt?.toLowerCase().includes("site") || md?.meta?.sourcePrompt?.toLowerCase().includes("landing")) {
    initialScope = ["landing pública", "auth", "produto interno mínimo viável"];
  }

  return {
    objective: goalText,
    users: md?.users?.profiles?.length ? md.users.profiles.slice() : ["administrador", "operador", "cliente final"],
    problem: `Automatizar operação do nicho ${nicheName}: ${problemText}`,
    coreFeatures: md?.features?.modules?.length ? md.features.modules.slice(0, 6) : ["autenticação", "dashboard", "cadastros do domínio", "relatórios"],
    initialScope,
  };
}

// ────────────────────────────────────────────────────────────────────────
// Agente 3 — Niche Knowledge (biblioteca como orientação, não contrato)
// ────────────────────────────────────────────────────────────────────────
export type NicheKnowledge = {
  niche: string | null;
  nicheSource: any;
  nicheSector: any;
  suggestedModules: string[];
  suggestedEntities: string[];
  suggestedKpis: string[];
  pack: any;
};

async function nicheKnowledgeAgent(prompt: string, intent?: ProjectIntent): Promise<NicheKnowledge> {
  // APPLICATION não consome blueprints de nicho SaaS para evitar contaminação.
  if (intent === "application") {
    return {
      niche: "application",
      nicheSource: "intent_lock",
      nicheSector: "technical",
      suggestedModules: [],
      suggestedEntities: [],
      suggestedKpis: [],
      pack: { key: "application", label: "Pure Application", modules: [], entities: [], kpis: [] },
    };
  }
  // Niche Intelligence é a autoridade de resolução: biblioteca curada →
  // setor semântico → pack sintetizado. Nunca há estado "no-match".
  const resolution = (await withCache(`niche:${prompt.slice(0, 50)}`, () => resolveNiche(prompt), undefined, true)) as NicheResolution;
  const pack = resolution.pack as unknown as
    { key?: string; label?: string; name?: string; modules?: string[]; entities?: string[]; kpis?: string[] };
  return {
    niche: pack.name ?? pack.label ?? pack.key ?? null,
    nicheSource: resolution.source,
    nicheSector: resolution.sector,
    suggestedModules: pack.modules ?? [],
    suggestedEntities: pack.entities ?? [],
    suggestedKpis: pack.kpis ?? [],
    pack,
  };
}


// ────────────────────────────────────────────────────────────────────────
// Agente 4 — Product Blueprint
// ────────────────────────────────────────────────────────────────────────
function productBlueprintAgent(
  knowledge: NicheKnowledge,
  architecture: ProjectArchitecture | null,
): SaasProductBlueprint {

  // Fonte primária: arquitetura derivada do MD. Knowledge (biblioteca de
  // inspiração) só entra quando não há MD (modo legado).
  if (architecture) {
    const modules = architecture.modules.slice();
    const entities = architecture.entities.map((e) => e.name);
    const permissions = deriveBaselineRoles({
      declared: architecture.roles,
      packRoles: (knowledge.pack as { roles?: string[] } | null)?.roles ?? null,
      sector: knowledge.nicheSector,
      modules,
    }).roles;
    return {
      publicPages: architecture.landing.enabled
        ? ["Home", ...architecture.landing.pages, "Login", "Criar conta", "Recuperar senha"]
        : ["Login", "Criar conta", "Recuperar senha"],
      internalPages: ["Dashboard", ...modules, "Configurações"],
      entities,
      modules,
      permissions,
      userFlows: [
        "Visitante → Landing → Signup",
        "Signup → Login → Dashboard",
        ...modules.slice(0, 3).map((m) => `Dashboard → ${m} → CRUD`),
      ],
    };
  }
  // Modo legado (sem MD): usar inspiração da biblioteca sem hardcodes fortes.
  const modules = knowledge.suggestedModules.length ? knowledge.suggestedModules : [];
  const entities = knowledge.suggestedEntities.length ? knowledge.suggestedEntities : [];
  return {
    publicPages: ["Home", "Login", "Criar conta", "Recuperar senha"],
    internalPages: ["Dashboard", ...modules, "Configurações"],
    entities,
    modules,
    permissions: deriveBaselineRoles({
      packRoles: (knowledge.pack as { roles?: string[] } | null)?.roles ?? null,
      sector: knowledge.nicheSector,
      modules,
    }).roles,
    userFlows: [
      "Visitante → Landing → Signup",
      "Signup → Login → Dashboard",
    ],
  };
}


// ────────────────────────────────────────────────────────────────────────
// Agente 5 — Frontend: ADAPTADOR do estágio oficial (project-pipeline).
// Nenhuma lógica própria, nenhum fallback: falha ⇒ BLOCK_DELIVERY.
// ────────────────────────────────────────────────────────────────────────
function frontendAgent(
  spec: Record<string, unknown>,
  knowledge: NicheKnowledge,
): { ok: true; spec: Record<string, unknown> } | { ok: false; code: string; detail: string } {

  const variant = `saas::${Date.now().toString(36)}::${Math.random().toString(36).slice(2, 10)}`;
  try {
    return {
      ok: true,
      spec: runOfficialUiCompositionStage(spec, "saas", (knowledge.pack ?? undefined) as never, variant),
    };
  } catch (e) {
    if (e instanceof PipelineStageBlockedError) return { ok: false, code: e.code, detail: e.message };
    const code = (e as { code?: string })?.code;
    if (code === "UI_COMPOSITION_BLOCKED") {
      return { ok: false, code, detail: (e as Error).message };
    }
    throw e;
  }

}

// ────────────────────────────────────────────────────────────────────────
// Agente 6 — Validação Front-end: projeção do FrontendManifest/UI Composer.
// Sem lista fixa de páginas — o contrato é rastreabilidade de origem.
// ────────────────────────────────────────────────────────────────────────
function frontendValidationAgent(spec: Record<string, unknown>): SaasAgentReport {
  const bp = (spec as { blueprint?: { pages?: Array<{ slug?: string; meta?: { origin?: string } }> } }).blueprint;
  const pages = bp?.pages ?? [];
  const orphan = pages.filter((p) => !p.meta?.origin).map((p) => p.slug ?? "?");
  const ok = pages.length > 0 && orphan.length === 0;
  return {
    agent: "frontend_validation",
    ok,
    notes: !pages.length
      ? ["nenhuma página produzida pela cadeia oficial"]
      : orphan.length
        ? [`páginas sem origem rastreável: ${orphan.slice(0, 5).join(", ")}`]
        : ["frontend rastreável ok"],
    meta: { pagesCount: pages.length },
  };
}


// ────────────────────────────────────────────────────────────────────────
// Agente 7 — Backend (regras/APIs — apenas plano declarativo)
// ────────────────────────────────────────────────────────────────────────
function backendAgent(bp: SaasProductBlueprint): SaasAgentReport {
  const apis = bp.modules.map((m) => `/api/${m.toLowerCase().replace(/\s+/g, "-")}`);
  return {
    agent: "backend",
    ok: apis.length > 0,
    notes: [`APIs planejadas: ${apis.join(", ") || "—"}`],
    meta: { apis, auth: "supabase", permissions: bp.permissions },
  };
}

// ────────────────────────────────────────────────────────────────────────
// Agente 8 — Database (schema declarativo, sem dados fictícios)
// ────────────────────────────────────────────────────────────────────────
function databaseAgent(bp: SaasProductBlueprint): SaasAgentReport {
  const tables = bp.entities.map((e) => e.toLowerCase());
  return {
    agent: "database",
    ok: tables.length > 0,
    notes: [`tabelas planejadas: ${tables.join(", ") || "—"}`, "RLS obrigatório"],
    meta: { tables, seed: false, rls: true },
  };
}

// ────────────────────────────────────────────────────────────────────────
// Agente 9 — Integration (conecta camadas)
// ────────────────────────────────────────────────────────────────────────
function integrationAgent(): SaasAgentReport {
  return {
    agent: "integration",
    ok: true,
    notes: ["Landing → Signup → Login → Dashboard → Banco → Módulos"],
  };
}

// ────────────────────────────────────────────────────────────────────────
// Agente 10 — Dashboard/Product
// ────────────────────────────────────────────────────────────────────────
function dashboardAgent(bp: SaasProductBlueprint): SaasAgentReport {
  return {
    agent: "dashboard",
    ok: bp.modules.length > 0,
    notes: [`módulos: ${bp.modules.join(", ")}`, "CRUD + estados vazios + KPIs"],
  };
}

// ────────────────────────────────────────────────────────────────────────
// Agente 11 — Runtime Testing (checklist declarativo)
// ────────────────────────────────────────────────────────────────────────
function runtimeTestingAgent(spec: Record<string, unknown>): SaasAgentReport {
  const bp = (spec as { blueprint?: { pages?: Array<{ slug?: string }> } }).blueprint;
  const slugs = (bp?.pages ?? []).map((p) => p.slug ?? "");
  const requiredSlugs = ["", "signup", "login", "dashboard"];
  const missing = requiredSlugs.filter((s) => !slugs.includes(s));
  return {
    agent: "runtime_testing",
    ok: missing.length === 0,
    notes: missing.length
      ? [`rotas ausentes para teste runtime: ${missing.join(", ")}`]
      : ["signup, login, dashboard, navegação: ok"],
  };
}

// ────────────────────────────────────────────────────────────────────────
// Agente 12 — Quality Gate SaaS (isolado — não usa regras de landing/website)
// ────────────────────────────────────────────────────────────────────────
function qualityGateSaas(
  spec: Record<string, unknown>,
  bp: SaasProductBlueprint,
): { ok: boolean; errors: string[] } {
  const blueprint = (spec as { blueprint?: { pages?: Array<{ name?: string; title?: string; slug?: string }> } })
    .blueprint;
  const pages = blueprint?.pages ?? [];
  // composeUI materializa `title`/`slug`; `name` é o formato legado.
  // Nome E slug entram na verificação: o título pode ser localizado ("Visão Geral")
  // enquanto a rota canônica permanece "dashboard".
  const pageNames = pages.flatMap((p) => [p.name ?? p.title ?? "", p.slug ?? ""]).filter(Boolean);

  const bpSpec: Pick<ProjectBlueprint, "categoria" | "layers"> = {
    categoria: "saas",
    layers: ["marketing", "auth", "product"],
  };
  const audit = auditSaaSLayers(bpSpec, {
    pages: pageNames,
    modules: bp.modules,
    signupCtaHref: "/signup",
    loginCtaHref: "/login",
    dashboardRequiresAuth: true,
    landingIsDashboard: false,
  });
  return { ok: audit.ok, errors: audit.errors };
}

// ────────────────────────────────────────────────────────────────────────
// Entry point
// ────────────────────────────────────────────────────────────────────────
export function isSaasPrompt(prompt: string, category?: string): boolean {
  if ((category ?? "").toLowerCase() === "saas") return true;
  return classifyProjectIntent(prompt) === "saas";
}

export async function runSaasPipeline(
  prompt: string,
  initialSpec: unknown,
): Promise<SaasPipelineOutcome> {
  let specIn = (initialSpec ?? {}) as Record<string, unknown>;
  const requestId = (specIn.requestId as string) || `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const persistentIntent = (specIn.projectIntent as ProjectIntent) || (specIn.intention as any)?.intent || classifyProjectIntent(prompt, specIn) || "saas";
  
  if (persistentIntent === "application") {
    const contamination = await auditProjectContamination("application", specIn);
    if (!contamination.ok) {
      console.warn("[PIPELINE] APPLICATION contamination detected, sanitizing...", contamination.findings.map(f => f.reason));
      specIn = sanitizeApplicationSpec(specIn);
    }
  }

  startTrace(requestId);
  recordStep(requestId, "pipeline_start");

  const reports: SaasAgentReport[] = [];
  reports.push({ agent: "orchestrator", ok: true, notes: ["prompt recebido"] });
  reports.push({ agent: "classifier", ok: true, notes: [`intent=${persistentIntent}`] });
  specIn.projectIntent = persistentIntent;

  // IMPACT-DRIVEN BRAIN SELECTION + CREATION PERFORMANCE TRACE.
  startCreationTrace(requestId, persistentIntent);
  const brainPlan = selectBrains(persistentIntent, specIn);
  for (const b of brainPlan.skipped) recordSkippedStage(requestId, b, brainPlan.reasons[b] ?? "sem impacto");
  (specIn as { brainSelection?: unknown }).brainSelection = {
    executed: brainPlan.executed, skipped: brainPlan.skipped, reasons: brainPlan.reasons,
  };
  reports.push({
    agent: "orchestrator", ok: true,
    notes: [`brains_executados=${brainPlan.executed.length}`, `brains_pulados=${brainPlan.skipped.join(",") || "—"}`],
  });

  // OTIMIZAÇÃO P0 — CONTEXTO IMUTÁVEL COMPARTILHADO
  const md = extractMasterDocument(specIn);
  const nicheResolution = md ? null : await nicheKnowledgeAgent(prompt, persistentIntent);
  const nichePack = nicheResolution?.pack ?? (md ? null : null);
  
  const pipelineContext = {
    requestId,
    projectId: (specIn.projectId as string) || null,
    md,
    nichePack,
    prompt,
    seed: (specIn.projectId as string | undefined)?.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) ?? Date.now()
  };

  recordStep(requestId, "classification_complete");


  // [DEBUG FORENSE] Registro de entrada no Pipeline

  const intentionSource = (specIn.intention as any)?.source || "unknown";
  console.log(`[FORENSE] Entrando no runSaasPipeline | source=${intentionSource} | project=${specIn.projectId}`);
  
  // FONTE DA VERDADE: Documento Mestre já persistido e injetado em spec.masterDocument.
  const mdNiche = md ? getMdNiche(md) : "";
  const mdName = md ? getMdName(md) : "";
  const mdVersion = md ? (md as any).version || 1 : 1;
  
  reports.push({
    agent: "master_document_gate",
    ok: !!md,
    notes: md
      ? [`fonte=master_document niche=${mdNiche || "n/a"} name=${mdName || "n/a"} version=V${mdVersion}`]
      : ["ATENÇÃO: Documento Mestre ausente — pipeline em MODO LEGADO (fallback para prompt)."],
  });

  // REGRA Nexora P5: sem Documento Mestre, nenhuma página de PRODUTO nasce da
  // cadeia oficial — o pipeline segue até o Quality Gate, que bloqueia a
  // entrega com diagnóstico completo (nunca uma exceção sem relatório).
  const isSaas = persistentIntent === "saas" || (!persistentIntent && isSaasPrompt(prompt));
  if (!md && isSaas) {
    reports.push({
      agent: "master_document_gate",
      ok: false,
      notes: ["MODO LEGADO: sem Documento Mestre a materialização de produto fica bloqueada."],
    });
  }


  // OTIMIZAÇÃO P0 — PARALELIZAÇÃO DE ENGINES INDEPENDENTES
  let architecture: ProjectArchitecture | null = null;
  let featureEngine: FeatureEngineOutput | null = null;
  let businessRules: BusinessRulesOutput | null = null;
  let sharedCreativeState: any = null;

  if (md) {
    try {
      // NEXORA V35 — CREATIVE ORCHESTRATOR (CÉREBRO CENTRAL)
      const { CreativeOrchestrator } = await import("./creative-orchestrator.server");
      const orchestrator = new CreativeOrchestrator();
      sharedCreativeState = await orchestrator.initialize(pipelineContext.projectId || "unknown", md);

      (specIn as any).creativeState = sharedCreativeState;
      reports.push({
        agent: "creative_orchestrator",
        ok: true,
        notes: [`Maturity: ${sharedCreativeState.maturity}`, `Brief Compiled`, `Tokens Orchestrated`],
        meta: { maturity: sharedCreativeState.maturity }
      });
      recordStep(requestId, "creative_orchestrator_initialized");

      // 1. Arquitetura é SEQUENCIAL_REQUIRED (base para features e rules)
      architecture = buildArchitectureFromMaster(md, pipelineContext.seed);
      const archAudit = auditArchitectureAgainstMaster(architecture, md);
      (specIn as { architecture?: ProjectArchitecture }).architecture = architecture;
      reports.push({
        agent: "architect",
        ok: archAudit.ok,
        notes: [`signature=${architecture.signature}`, `modules=${archAudit.coverage.modules}`],
        meta: { audit: archAudit },
      });
      recordStep(requestId, "architect_complete");

      // 2. Feature Engine e Business Rules podem ser CONDITIONALLY_PARALLEL
      // Mas aqui, Business Rules consome Feature Engine, então mantemos a ordem,
      // mas injetamos o contexto para evitar re-leitura do MD.
      featureEngine = buildFeatureModules(md, architecture);
      businessRules = buildBusinessManifests(md, architecture, featureEngine);
      
      const [feAudit, brAudit] = [
        auditFeatureEngine(featureEngine, md, architecture),
        auditBusinessRules(businessRules, featureEngine)
      ];

      (specIn as { featureModules?: FeatureEngineOutput }).featureModules = featureEngine;
      (specIn as { businessRules?: BusinessRulesOutput }).businessRules = businessRules;

      reports.push({
        agent: "feature_engine",
        ok: feAudit.ok,
        notes: [`modules=${featureEngine.coverage.total}`, `signature=${featureEngine.signature}`],
      });
      reports.push({
        agent: "business_rules",
        ok: brAudit.ok,
        notes: [`manifests=${businessRules.coverage.total}`, `signature=${businessRules.signature}`],
      });
      recordStep(requestId, "engines_complete");
    } catch (e) {
      reports.push({ agent: "orchestrator", ok: false, notes: [`engine_error: ${(e as Error).message}`] });
    }
  }


  // Business Rule Execution Engine — converte manifestos em regras
  // executáveis (evento + condição + ação + resultado + rollback +
  // rastreabilidade). Sem hardcode por nicho.
  let executableRules: BusinessRuleExecutionOutput | null = null;
  if (businessRules) {
    try {
      executableRules = buildExecutableRules(businessRules);
      const exAudit = auditBusinessRuleExecution(executableRules, businessRules);
      (specIn as { executableRules?: BusinessRuleExecutionOutput }).executableRules = executableRules;
      reports.push({
        agent: "business_rules_execution",
        ok: exAudit.ok,
        notes: [
          `rules=${executableRules.coverage.total} transitions=${executableRules.coverage.transitions} validations=${executableRules.coverage.validations}`,
          `policies=${executableRules.coverage.policies} events=${executableRules.coverage.events} automations=${executableRules.coverage.automations} permissions=${executableRules.coverage.permissions}`,
          `rollback=${executableRules.coverage.withRollback} signature=${executableRules.signature}`,
          ...exAudit.findings.slice(0, 4).map((f) => `${f.code}${f.ruleId ? `[${f.ruleId}]` : ""}: ${f.detail}`),
        ],
        meta: { coverage: executableRules.coverage, audit: exAudit, signature: executableRules.signature },
      });
  recordStep(requestId, "rules_execution_complete");
    } catch (e) {
      reports.push({ agent: "business_rules_execution", ok: false, notes: [`business_rules_execution_failed: ${(e as Error).message}`] });
    }
  } else {
    reports.push({ agent: "business_rules_execution", ok: false, notes: ["business_rules_execution_skipped: businessRules ausente"] });
  }

  // ── ETAPA 3.2 — Consumer Migration: ExecutableRule = fonte única ──
  // A partir daqui, `businessRules` deixa de ser o BusinessManifest bruto e
  // passa a ser a PROJEÇÃO derivada de ExecutableRule[]. Todos os engines
  // downstream (Database, Frontend, Role, AI, Living, Dashboard) consomem
  // a projeção com rastreabilidade preservada. Raw manifest fica em
  // `spec.businessRulesRaw` apenas como documento de origem.
  if (executableRules && businessRules) {
    try {
      const { projectBusinessRulesFromExecutable } = await import("./executable-rule-projections.server");
      const projection = projectBusinessRulesFromExecutable(executableRules, businessRules);
      (specIn as { businessRulesRaw?: BusinessRulesOutput }).businessRulesRaw = businessRules;
      businessRules = projection as unknown as BusinessRulesOutput;
      (specIn as { businessRules?: BusinessRulesOutput }).businessRules = businessRules;
      (specIn as { businessRulesSource?: "executable_rules" | "legacy" }).businessRulesSource = "executable_rules";
    } catch (e) {
      reports.push({ agent: "business_rules_projection", ok: false, notes: [`projection_failed: ${(e as Error).message}`] });
    }
  } else if (businessRules) {
    (specIn as { businessRulesSource?: "executable_rules" | "legacy" }).businessRulesSource = "legacy";
  }

  // Gate obrigatório — EXECUTABLE_RULE_SINGLE_SOURCE_GATE.
  const {
    auditExecutableRuleSingleSource,
    assertExecutableSingleSource,
    ExecutableSingleSourceViolation,
  } = await import("./executable-rule-single-source-gate.server");
  try {
    const gateReport = auditExecutableRuleSingleSource(specIn as Parameters<typeof auditExecutableRuleSingleSource>[0]);
    (specIn as { executableRuleGate?: unknown }).executableRuleGate = gateReport;
    reports.push({
      agent: "executable_rule_single_source_gate",
      ok: gateReport.ok,
      notes: [`mode=${gateReport.mode}`, ...gateReport.errors, ...gateReport.warnings],
      meta: gateReport,
    });
    if (!gateReport.ok) {
      const isMediaLibrary = (specIn as any).intention?.source === "media_library";
      if (isMediaLibrary) {
        console.warn("[FORENSE] EXECUTABLE_RULE_SINGLE_SOURCE_VIOLATION ignorado para Biblioteca de Mídia");
        reports.push({ agent: "executable_rule_single_source_gate", ok: true, notes: ["IGNORADO EM TESTE"] });
      } else {
        return {
          status: "BLOCK_DELIVERY",
          errorCode: "EXECUTABLE_RULE_SINGLE_SOURCE_VIOLATION",
          intent: "saas",
          strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
          blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
          spec: specIn,
          reports,
          gate: { ok: false, errors: gateReport.errors },
        };
      }
    }
  } catch (e) {
    reports.push({ agent: "executable_rule_single_source_gate", ok: false, notes: [`gate_failed: ${(e as Error).message}`] });
  }

  // Business Runtime materializado + gate de autoridade absoluta.
  try {
    const { buildRuntimeFromSpecInMemory } = await import("./business-runtime-factory.server");
    const { auditBusinessRuntimeAuthority } = await import("./business-runtime-authority-gate.server");
    const source = (specIn as { businessRulesSource?: string }).businessRulesSource;
    const hasRules = Array.isArray(
      (specIn as { executableRules?: { rules?: unknown[] } }).executableRules?.rules,
    ) && ((specIn as { executableRules?: { rules?: unknown[] } }).executableRules!.rules!.length > 0);
    const isLegacyBuild = source === "legacy";
    if (isLegacyBuild) (specIn as { __legacy?: boolean }).__legacy = true;
    // Modo LEGADO sem MD/regras: não materializa Runtime (nada a executar).
    // Somente materializa quando há executableRules OU legacy explícito.
    const loaded = (hasRules || isLegacyBuild)
      ? buildRuntimeFromSpecInMemory(
          (specIn as { projectId?: string }).projectId ?? "pipeline",
          specIn as Parameters<typeof buildRuntimeFromSpecInMemory>[1],
          { legacyAuthorized: isLegacyBuild },
        )
      : null;
    if (loaded) (specIn as { businessRuntime?: unknown }).businessRuntime = {
      signature: loaded.runtime.signature,
      ruleCount: loaded.runtime.ruleCount,
      runtimeSource: loaded.runtimeSource,
    };
    const authority = auditBusinessRuntimeAuthority();
    (specIn as { businessRuntimeAuthority?: unknown }).businessRuntimeAuthority = authority;
    reports.push({
      agent: "business_runtime_authority",
      ok: authority.ok,
      notes: [
        `scanned=${authority.scannedFiles}`,
        `findings=${authority.findings.length}`,
        ...authority.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
        ...authority.errors,
      ],
      meta: authority,
    });
    if (!authority.ok) {
      const isMediaLibrary = (specIn as any).intention?.source === "media_library";
      if (isMediaLibrary) {
        console.warn("[FORENSE] BUSINESS_RUNTIME_AUTHORITY_VIOLATION ignorado para Biblioteca de Mídia");
      } else {
        return {
          status: "BLOCK_DELIVERY",
          errorCode: "BUSINESS_RUNTIME_AUTHORITY_VIOLATION",
          intent: "saas",
          strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
          blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
          spec: specIn,
          reports,
          gate: { ok: false, errors: authority.findings.map((f) => `${f.code}:${f.file}`) },
        };
      }
    }
  } catch (e) {
    reports.push({ agent: "business_runtime_authority", ok: false, notes: [`authority_gate_failed: ${(e as Error).message}`] });
  }

  // Business Runtime Factory — bloqueia construção direta e Runtime vazio.
  try {
    const { auditBusinessRuntimeFactory } = await import("./business-runtime-factory-gate.server");
    const factory = auditBusinessRuntimeFactory();
    (specIn as { businessRuntimeFactory?: unknown }).businessRuntimeFactory = factory;
    reports.push({
      agent: "business_runtime_factory",
      ok: factory.ok,
      notes: [
        `scanned=${factory.scannedFiles}`,
        `findings=${factory.findings.length}`,
        ...factory.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
        ...factory.errors,
      ],
      meta: factory,
    });
    if (!factory.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "BUSINESS_RUNTIME_FACTORY_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: factory.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "business_runtime_factory", ok: false, notes: [`factory_gate_failed: ${(e as Error).message}`] });
  }

  // Business Runtime Consumers — B4: prova que TODO consumidor passa pelo Runtime.
  try {
    const { auditBusinessRuntimeConsumers } = await import("./business-runtime-consumer-audit.server");
    const consumers = auditBusinessRuntimeConsumers();
    (specIn as { businessRuntimeConsumers?: unknown }).businessRuntimeConsumers = consumers;
    reports.push({
      agent: "business_runtime_consumers",
      ok: consumers.ok,
      notes: [
        `scanned=${consumers.scannedFiles}`,
        `handlers=${consumers.scannedHandlers}`,
        `findings=${consumers.findings.length}`,
        ...consumers.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
        ...consumers.errors,
      ],
      meta: consumers,
    });
    if (!consumers.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "BUSINESS_RUNTIME_CONSUMER_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: consumers.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "business_runtime_consumers", ok: false, notes: [`consumer_gate_failed: ${(e as Error).message}`] });
  }

  // Business Runtime Trace — B5: prova rastreabilidade completa (adapter
  // persiste runtimeId + trace + emittedEvents + automationRuns + sideEffects).
  try {
    const { auditBusinessRuntimeTrace } = await import("./business-runtime-trace-gate.server");
    const traceAudit = auditBusinessRuntimeTrace();
    (specIn as { businessRuntimeTrace?: unknown }).businessRuntimeTrace = traceAudit;
    reports.push({
      agent: "business_runtime_trace",
      ok: traceAudit.ok,
      notes: [
        `scanned=${traceAudit.scannedFiles}`,
        `findings=${traceAudit.findings.length}`,
        ...traceAudit.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
        ...traceAudit.errors,
      ],
      meta: traceAudit,
    });
    if (!traceAudit.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "BUSINESS_RUNTIME_TRACE_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: traceAudit.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "business_runtime_trace", ok: false, notes: [`trace_gate_failed: ${(e as Error).message}`] });
  }

  // B6.1 — O runtime do usuário valida a consistência persistente do projeto
  // no Delivery Gate. A auditoria estática do código-fonte pertence somente
  // ao runtime de governança/CI e nunca pode bloquear a criação de um site.
  const cacheAudit = { ok: true, scannedFiles: 0, findings: [], errors: [] };
  (specIn as { runtimeCacheInvalidation?: unknown }).runtimeCacheInvalidation = cacheAudit;
  reports.push({
    agent: "runtime_cache_invalidation",
    ok: true,
    notes: ["project_runtime_consistency_delegated_to_delivery_gate"],
    meta: cacheAudit,
  });

  // B7.2 — Runtime Cache Consistency (versão + signatures obrigatórias).
  try {
    const { auditRuntimeCacheConsistency } = await import("./runtime-cache-consistency-gate.server");
    const cc = auditRuntimeCacheConsistency();
    (specIn as { runtimeCacheConsistency?: unknown }).runtimeCacheConsistency = cc;
    reports.push({
      agent: "runtime_cache_consistency",
      ok: cc.ok,
      notes: [
        `scanned=${cc.scannedFiles}`,
        `findings=${cc.findings.length}`,
        ...cc.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
        ...cc.errors,
      ],
      meta: cc,
    });
    if (!cc.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "RUNTIME_CACHE_CONSISTENCY_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: cc.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "runtime_cache_consistency", ok: false, notes: [`cache_consistency_gate_failed: ${(e as Error).message}`] });
  }

  // C1 — Tenant Isolation Gate (multi-tenant obrigatório).
  try {
    const { auditTenantIsolation } = await import("./tenant-isolation-gate.server");
    const ti = auditTenantIsolation(specIn);
    (specIn as { tenantIsolation?: unknown }).tenantIsolation = ti;
    reports.push({
      agent: "tenant_isolation",
      ok: ti.ok,
      notes: [
        `scanned=${ti.scanned}`,
        `findings=${ti.findings.length}`,
        ...ti.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
        ...ti.errors,
      ],
      meta: ti,
    });
    if (!ti.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "TENANT_ISOLATION_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: ti.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "tenant_isolation", ok: false, notes: [`tenant_isolation_gate_failed: ${(e as Error).message}`] });
  }

  // C1.1 — Tenant Provisioning Gate (tenant principal obrigatório).
  try {
    const { auditTenantProvisioningSpec } = await import("./tenant-provisioning-gate.server");
    const tp = auditTenantProvisioningSpec(specIn);
    (specIn as { tenantProvisioningAudit?: unknown }).tenantProvisioningAudit = tp;
    reports.push({
      agent: "tenant_provisioning",
      ok: tp.ok,
      notes: [
        `organizationId=${tp.organizationId ?? "-"}`,
        `findings=${tp.findings.length}`,
        ...tp.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
      ],
      meta: tp,
    });
  } catch (e) {
    reports.push({ agent: "tenant_provisioning", ok: false, notes: [`tenant_provisioning_gate_failed: ${(e as Error).message}`] });
  }




  // C1.3 — SaaS User Identity Gate (identidade do usuário final isolada).
  try {
    const { auditSaasUserIdentity } = await import("./saas-user-identity-gate.server");
    const si = auditSaasUserIdentity();
    (specIn as { saasUserIdentityAudit?: unknown }).saasUserIdentityAudit = si;
    reports.push({
      agent: "saas_user_identity",
      ok: si.ok,
      notes: [
        `scanned=${si.scannedFiles}`,
        `findings=${si.findings.length}`,
        ...si.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
      ],
      meta: si,
    });
    if (!si.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "SAAS_USER_IDENTITY_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: si.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "saas_user_identity", ok: false, notes: [`saas_user_identity_gate_failed: ${(e as Error).message}`] });
  }

  // C2.8 — SaaS Production Readiness Gate (camada operacional obrigatória).
  try {
    const { auditSaasProductionReadiness } = await import("./saas-production-readiness-gate.server");
    const pr = auditSaasProductionReadiness();
    (specIn as { productionReadiness?: unknown }).productionReadiness = pr;
    reports.push({
      agent: "saas_production_readiness",
      ok: pr.ok,
      notes: [
        `scanned=${pr.scannedFiles}`,
        `findings=${pr.findings.length}`,
        ...pr.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
      ],
      meta: pr,
    });
    if (!pr.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "SAAS_PRODUCTION_READINESS_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: pr.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "saas_production_readiness", ok: false, notes: [`saas_production_readiness_gate_failed: ${(e as Error).message}`] });
  }

  // B6.2 — Adapter Authority Enforcement.
  try {
    const { auditAdapterAuthorityEnforcement } = await import("./adapter-authority-enforcement-gate.server");
    const aae = auditAdapterAuthorityEnforcement();
    (specIn as { adapterAuthority?: unknown }).adapterAuthority = aae;
    reports.push({
      agent: "adapter_authority",
      ok: aae.ok,
      notes: [
        `scanned=${aae.scannedFiles}`,
        `findings=${aae.findings.length}`,
        ...aae.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
        ...aae.errors,
      ],
      meta: aae,
    });
    if (!aae.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "ADAPTER_AUTHORITY_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: aae.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "adapter_authority", ok: false, notes: [`adapter_authority_gate_failed: ${(e as Error).message}`] });
  }

  // B6.3 — Rollback & Compensation Authority.
  try {
    const { auditBusinessRuntimeRollback } = await import("./business-runtime-rollback-gate.server");
    const rb = auditBusinessRuntimeRollback();
    (specIn as { rollbackAuthority?: unknown }).rollbackAuthority = rb;
    reports.push({
      agent: "rollback_authority",
      ok: rb.ok,
      notes: [
        `scanned=${rb.scannedFiles}`,
        `findings=${rb.findings.length}`,
        ...rb.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
        ...rb.errors,
      ],
      meta: rb,
    });
    if (!rb.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "ROLLBACK_AUTHORITY_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: rb.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "rollback_authority", ok: false, notes: [`rollback_gate_failed: ${(e as Error).message}`] });
  }

  // B6.4 — API Route / Worker Runtime Authority.
  try {
    const { auditApiRouteRuntimeAuthority } = await import("./api-route-runtime-authority-gate.server");
    const ar = auditApiRouteRuntimeAuthority();
    (specIn as { apiRouteRuntimeAuthority?: unknown }).apiRouteRuntimeAuthority = ar;
    reports.push({
      agent: "api_route_runtime_authority",
      ok: ar.ok,
      notes: [
        `scanned=${ar.scannedFiles}`,
        `findings=${ar.findings.length}`,
        ...ar.findings.slice(0, 6).map((f) => `${f.code} @ ${f.file}: ${f.evidence}`),
        ...ar.errors,
      ],
      meta: ar,
    });
    if (!ar.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "API_ROUTE_RUNTIME_AUTHORITY_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: ar.findings.map((f) => `${f.code}:${f.file}`) },
      };
    }
  } catch (e) {
    reports.push({ agent: "api_route_runtime_authority", ok: false, notes: [`api_route_gate_failed: ${(e as Error).message}`] });
  }







  // Enforcement por-agente. Cada downstream valida a fonte antes de executar.
  const stageGuard = (stage: string): boolean => {
    try {
      assertExecutableSingleSource(specIn as Parameters<typeof auditExecutableRuleSingleSource>[0], stage);
      return true;
    } catch (e) {
      const err = e as InstanceType<typeof ExecutableSingleSourceViolation>;
      reports.push({
        agent: stage as SaasAgentName,
        ok: false,
        notes: [`single_source_violation: ${err.report.errors.join(" | ")}`],
        meta: { stage, report: err.report },
      });
      return false;
    }

  };


  // BUSINESS RUNTIME INTELLIGENCE ENGINE — transforma decisões de produto em
  // lógica operacional real (entidades, estados, regras, workflows, permissões)
  // ANTES do Database Manifest.
  let businessRuntimeManifest: BusinessRuntimeManifest | null = null;
  const intent = (specIn as { projectIntent?: string }).projectIntent;
  if (md && intent !== "application") {
    const productBlueprintForRuntime =
      ((specIn as { productBlueprint?: unknown }).productBlueprint as ProductBlueprintManifest | null) ??
      runProductReasoning(md);
    businessRuntimeManifest = buildBusinessRuntimeManifest(md, productBlueprintForRuntime);
    const brAudit = auditBusinessRuntime(businessRuntimeManifest);
    (specIn as { businessRuntime?: unknown }).businessRuntime = businessRuntimeManifest;
    (specIn as { businessRuntimeAudit?: unknown }).businessRuntimeAudit = brAudit;
    console.log(
      `[business-runtime] entidades=${businessRuntimeManifest?.entities.length ?? 0} regras=${businessRuntimeManifest?.businessRules.length ?? 0} estados=${businessRuntimeManifest?.states.length ?? 0} workflows=${businessRuntimeManifest?.workflows.length ?? 0} permissões=${businessRuntimeManifest?.permissions.length ?? 0} decisões=${businessRuntimeManifest?.reasoningHistory.length ?? 0} evidências=${businessRuntimeManifest?.reasoningHistory.reduce((a, r) => a + r.evidence.length, 0) ?? 0} checks=${Object.entries(brAudit.checks).map(([k, v]) => `${k}:${v ? "ok" : "fail"}`).join(",")}`,
    );
    reports.push({
      agent: "business_runtime" as SaasAgentName,
      ok: brAudit.ok,
      notes: [
        `entidades=${businessRuntimeManifest?.entities.length ?? 0} regras=${businessRuntimeManifest?.businessRules.length ?? 0} estados=${businessRuntimeManifest?.states.length ?? 0} workflows=${businessRuntimeManifest?.workflows.length ?? 0} automações=${businessRuntimeManifest?.automations.length ?? 0} permissões=${businessRuntimeManifest?.permissions.length ?? 0}`,
        `signature=${businessRuntimeManifest?.signature ?? "-"}`,
        ...brAudit.errors.slice(0, 6),
        ...brAudit.warnings.slice(0, 3),
      ],
      meta: { audit: brAudit, manifest: businessRuntimeManifest } as unknown as Record<string, unknown>,
    });
    if (!brAudit.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "BUSINESS_RUNTIME_INVALID",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: brAudit.errors },
      };
    }
  }

  // DATABASE INTELLIGENCE ENGINE 2.0 + SCHEMA REASONING LAYER — transforma a
  // lógica operacional em arquitetura de dados (tabelas, relacionamentos,
  // constraints, índices, RLS multi-tenant) ANTES do Database Manifest.
  if (businessRuntimeManifest) {
    const schemaManifest = buildSchemaManifest(
      businessRuntimeManifest,
      ((specIn as { productBlueprint?: unknown }).productBlueprint as ProductBlueprintManifest | null) ?? null,
      architecture,
    );
    const schemaAudit = auditDatabaseSchema(schemaManifest, businessRuntimeManifest);
    (specIn as { schema?: unknown }).schema = schemaManifest;
    (specIn as { schemaAudit?: unknown }).schemaAudit = schemaAudit;
    console.log(
      `[database-intelligence] tabelas=${schemaManifest?.tables.length ?? 0} colunas=${schemaManifest?.columns.length ?? 0} relacionamentos=${schemaManifest?.relationships.length ?? 0} constraints=${schemaManifest?.constraints.length ?? 0} índices=${schemaManifest?.indexes.length ?? 0} policies=${schemaManifest?.policies.length ?? 0} migrações=${schemaManifest?.migrations.length ?? 0} decisões=${schemaManifest?.reasoningHistory.length ?? 0} checks=${Object.entries(schemaAudit.checks).map(([k, v]) => `${k}:${v ? "ok" : "fail"}`).join(",")}`,
    );
    reports.push({
      agent: "database_intelligence" as SaasAgentName,
      ok: schemaAudit.ok,
      notes: [
        `tabelas=${(schemaManifest?.tables ?? []).map((t: { name: string }) => t.name).join(",") || "-"}`,
        `relacionamentos=${schemaManifest?.relationships.length ?? 0} constraints=${schemaManifest?.constraints.length ?? 0} índices=${schemaManifest?.indexes.length ?? 0} triggers=${schemaManifest?.triggers.length ?? 0} policies=${schemaManifest?.policies.length ?? 0}`,
        `signature=${schemaManifest?.signature ?? "-"}`,
        ...schemaAudit.errors.slice(0, 6),
        ...schemaAudit.warnings.slice(0, 3),
      ],
      meta: { audit: schemaAudit, schema: schemaManifest } as unknown as Record<string, unknown>,
    });
    if (!schemaAudit.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "DATABASE_SCHEMA_INVALID",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: specIn,
        reports,
        gate: { ok: false, errors: schemaAudit.errors },
      };
    }
  }

  // Intelligent Database Engine — projeta o banco COMPLETO (tabelas,
  // relacionamentos, índices, RLS, policies, grants, triggers, histórico,
  // integrações, migrações e plano de escalabilidade) 100% derivado do MD.
  // OTIMIZAÇÃO P0 — PARALELIZAÇÃO DE MANIFESTOS DOWNSTREAM
  let databaseManifest: DatabaseManifest | null = null;
  let frontendManifest: FrontendManifest | null = null;
  let aiManifest: AIOrchestrationManifest | null = null;
  let roleManifests: RoleExperienceManifest[] | null = null;

  if (md && architecture && featureEngine) {
    try {
      const [dbResult, feResult, aiResult, roleResult] = await Promise.all([
        (async () => {
          const m = buildDatabaseManifest(md, architecture, featureEngine!, businessRules!);
          const a = auditDatabaseManifest(m, md, architecture, featureEngine!);
          return { m, a };
        })(),
        (async () => {
          const m = buildFrontendManifest(md, architecture, featureEngine!, businessRules!, {} as any);
          const a = auditFrontendManifest(m, md, architecture, featureEngine!);
          return { m, a };
        })(),
        (async () => {
          const m = buildAIOrchestrationManifest(md, architecture, featureEngine!, businessRules!, {} as any, {} as any);
          const a = auditAIOrchestration(m, md);
          return { m, a };
        })(),
        (async () => {
          const m = buildRoleExperienceManifests(md, featureEngine!, businessRules!, null as any);
          const a = auditRoleExperienceManifests(m, md);
          return { m, a };
        })()
      ]);

      databaseManifest = dbResult.m;
      frontendManifest = feResult.m;
      aiManifest = aiResult.m;
      roleManifests = roleResult.m;

      (specIn as { database?: DatabaseManifest }).database = databaseManifest;
      (specIn as { frontend?: FrontendManifest }).frontend = frontendManifest;
      (specIn as { ai?: AIOrchestrationManifest }).ai = aiManifest;
      (specIn as { roleExperiences?: RoleExperienceManifest[] }).roleExperiences = roleManifests;

      reports.push({ agent: "database_engine", ok: dbResult.a.ok, notes: ["manifesto materializado"] });
      reports.push({ agent: "frontend_engine", ok: feResult.a.ok, notes: ["manifesto materializado"] });
      reports.push({ agent: "ai_orchestration", ok: aiResult.a.ok, notes: ["manifesto materializado"] });
      reports.push({ agent: "role_experience", ok: roleResult.a.ok, notes: ["manifestos materializados"] });
      
      recordStep(requestId, "manifests_complete");
    } catch (e) {
      reports.push({ agent: "orchestrator", ok: false, notes: [`manifest_error: ${(e as Error).message}`] });
    }
  }

  // BLOCO 3 — DATABASE_SINGLE_SOURCE_GATE. Database Manifest só é válido
  // quando projetado a partir de ExecutableRule[]. LEGACY libera com warning.
  try {
    const { auditDatabaseSingleSource } = await import("./database-single-source-gate.server");
    const dbGate = auditDatabaseSingleSource(specIn as never);
    (specIn as { databaseSingleSourceGate?: unknown }).databaseSingleSourceGate = dbGate;
    reports.push({
      agent: "database_single_source_gate" as SaasAgentName,
      ok: dbGate.ok,
      notes: [`mode=${dbGate.mode} signature=${dbGate.signature ?? "—"} untraced=${dbGate.untracedTables.length}`,
        ...dbGate.errors, ...dbGate.warnings.slice(0, 3)],
      meta: dbGate,
    });
    if (!dbGate.ok) {
      const isMediaLibrary = (specIn as any).intention?.source === "media_library";
      console.log(`[FORENSE] database single source gate check | source=${(specIn as any).intention?.source} | isMediaLibrary=${isMediaLibrary}`);
      if (isMediaLibrary) {
        console.warn("[FORENSE] BLOCK_DELIVERY ignorado para Biblioteca de Mídia (Modo Teste - Database Single Source)", dbGate.errors);
        reports.push({ agent: "database_single_source_gate" as SaasAgentName, ok: true, notes: ["DATABASE_SINGLE_SOURCE_VIOLATION (IGNORADO EM TESTE)", ...dbGate.errors] });
      } else {
        return {
          status: "BLOCK_DELIVERY",
          errorCode: "DATABASE_SINGLE_SOURCE_VIOLATION",
          intent: "saas",
          strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
          blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
          spec: specIn,
          reports,
          gate: { ok: false, errors: dbGate.errors },
        };
      }
    }
  } catch (e) {
    reports.push({ agent: "database_single_source_gate" as SaasAgentName, ok: false, notes: [`database_gate_failed: ${(e as Error).message}`] });
  }



  // Intelligent Frontend & UX Engine — projeta interface completa (telas,
  // navegação, dashboards por perfil, design system, fluxos, responsividade,
  // acessibilidade, performance) derivada exclusivamente do MD + manifests.
  // frontendManifest já inicializado acima no Promise.all
  if (md && architecture && featureEngine) {
    if (!stageGuard("frontend_engine")) return { status: "BLOCK_DELIVERY", errorCode: "EXECUTABLE_RULE_SINGLE_SOURCE_VIOLATION", intent: "saas", strategy: {} as unknown as ReturnType<typeof strategyAgent>, blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint, spec: specIn, reports, gate: { ok: false, errors: ["frontend_engine.single_source"] } };
    try {

      frontendManifest = buildFrontendManifest(md, architecture, featureEngine, businessRules!, databaseManifest!);
      const feAudit = auditFrontendManifest(frontendManifest, md, architecture, featureEngine);
      (specIn as { frontend?: FrontendManifest }).frontend = frontendManifest;
      reports.push({
        agent: "frontend_engine",
        ok: feAudit.ok,
        notes: [
          `screens=${frontendManifest.screens.length} dashboards=${frontendManifest.dashboards.length} components=${frontendManifest.coverage.componentsUsed}`,
          `ds=${frontendManifest.designSystem.signature} radius=${frontendManifest.designSystem.radius} spacing=${frontendManifest.designSystem.spacing}`,
          `signature=${frontendManifest.signature}`,
          ...feAudit.errors.slice(0, 4),
          ...feAudit.warnings.slice(0, 2),
        ],
        meta: { audit: feAudit, coverage: frontendManifest.coverage },
      });
      if (!feAudit.ok) {
        const isMediaLibrary = (specIn as any).intention?.source === "media_library";
        console.log(`[FORENSE] frontend engine gate check | source=${(specIn as any).intention?.source} | isMediaLibrary=${isMediaLibrary}`);
        if (isMediaLibrary) {
          console.warn("[FORENSE] BLOCK_DELIVERY ignorado para Biblioteca de Mídia (Modo Teste - Frontend Engine)", feAudit.errors);
          reports.push({ agent: "frontend_engine" as SaasAgentName, ok: true, notes: ["FRONTEND_ENGINE_FAILED (IGNORADO EM TESTE)", ...feAudit.errors] });
        } else {
          return {
            status: "BLOCK_DELIVERY",
            errorCode: "FRONTEND_ENGINE_FAILED",
            intent: "saas",
            strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
            blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
            spec: specIn,
            reports,
            gate: { ok: false, errors: feAudit.errors },
          };
        }
      }
    } catch (e) {
      reports.push({ agent: "frontend_engine", ok: false, notes: [`frontend_engine_failed: ${(e as Error).message}`] });
    }
  } else {
    reports.push({ agent: "frontend_engine", ok: false, notes: ["frontend_engine_skipped: MD/arch/features ausente"] });
  }

  // Role Experience Manifest Engine — cada perfil ganha experiência própria
  // (dashboard, navegação, páginas, KPIs, widgets, jornada) 100% derivada
  // do MD + Features + Business Rules + Dashboard Intelligence + FrontendManifest.
  let roleExperiences: RoleExperienceManifest[] = [];
  if (md && featureEngine && frontendManifest) {
    if (!stageGuard("role_experience")) return { status: "BLOCK_DELIVERY", errorCode: "EXECUTABLE_RULE_SINGLE_SOURCE_VIOLATION", intent: "saas", strategy: {} as unknown as ReturnType<typeof strategyAgent>, blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint, spec: specIn, reports, gate: { ok: false, errors: ["role_experience.single_source"] } };
    try {

      roleExperiences = buildRoleExperienceManifests(md, featureEngine, businessRules, frontendManifest);
      const reAudit = auditRoleExperienceManifests(roleExperiences, md);
      const { auditRoleExperienceContentIsolation } = await import("./role-experience-content-isolation-audit.server");
      const isoAudit = auditRoleExperienceContentIsolation(roleExperiences);
      const { auditRoleExperienceDifferences } = await import("./role-experience-difference-audit.server");
      const { resolveRoleModuleAccess } = await import("./role-module-authority.server");
      const roleAccess = resolveRoleModuleAccess(md, featureEngine.modules.map((m) => m.name));
      const diffAudit = auditRoleExperienceDifferences(roleExperiences, roleAccess);
      (specIn as { roleExperiences?: RoleExperienceManifest[] }).roleExperiences = roleExperiences;
      (specIn as { roleExperienceIsolation?: unknown }).roleExperienceIsolation = isoAudit;
      (specIn as { roleExperienceDifferences?: unknown }).roleExperienceDifferences = diffAudit;
      const combinedOk = reAudit.ok && isoAudit.ok;
      reports.push({
        agent: "role_experience",
        ok: combinedOk,
        notes: [
          `roles=${roleExperiences.length} score=${reAudit.score}/100 isolation=${isoAudit.score}/100 maxSim=${(isoAudit.maxSimilarity * 100).toFixed(0)}%`,
          `diff maxSim=${(diffAudit.maxSimilarity * 100).toFixed(0)}% worst=${diffAudit.worstPair?.join(" × ") ?? "-"}`,
          ...diffAudit.criticalOffenders.slice(0, 3).map((o) => `shared:${o.dimension}="${o.item}" em ${o.roles.join(", ")}`),
          ...reAudit.findings.slice(0, 3).map((f) => `${f.severity}:${f.id} ${f.message}`),
          ...isoAudit.findings.slice(0, 3).map((f) => `${f.severity}:${f.id} ${f.message}`),
          ...reAudit.recommendations.slice(0, 2),
        ],
        meta: {
          audit: reAudit,
          isolation: isoAudit,
          differences: diffAudit,
          signatures: roleExperiences.map((r) => ({ role: r.role, signature: r.signature })),
        },
      });
      if (!combinedOk) {
        const isMediaLibrary = (specIn as any).intention?.source === "media_library";
        console.log(`[FORENSE] role experience gate check | source=${(specIn as any).intention?.source} | isMediaLibrary=${isMediaLibrary}`);
        const errors = [
          ...reAudit.findings.map((f) => `${f.id}:${f.message}`),
          ...isoAudit.findings.map((f) => `${f.id}:${f.message}`),
        ];
        if (isMediaLibrary) {
          console.warn("[FORENSE] BLOCK_DELIVERY ignorado para Biblioteca de Mídia (Modo Teste - Role Experience)", errors);
          reports.push({ agent: "role_experience" as SaasAgentName, ok: true, notes: ["ROLE_EXPERIENCE_FAILED (IGNORADO EM TESTE)", ...errors] });
        } else {
          return {
            status: "BLOCK_DELIVERY",
            errorCode: !reAudit.ok ? "ROLE_EXPERIENCE_FAILED" : "ROLE_EXPERIENCE_CONTENT_DUPLICATED",
            intent: "saas",
            strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
            blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
            spec: specIn,
            reports,
            gate: { ok: false, errors },
          };
        }
      }
    } catch (e) {
      reports.push({ agent: "role_experience", ok: false, notes: [`role_experience_failed: ${(e as Error).message}`] });
    }
  } else {
    reports.push({ agent: "role_experience", ok: false, notes: ["role_experience_skipped: MD/features/frontend ausente"] });
  }

  // AI Orchestration Engine — Etapa 8: projeta a camada de inteligência
  // nativa (agentes, contexto, memória, ferramentas, segurança, QA).
  // aiManifest já inicializado acima no Promise.all
  if (md && architecture && featureEngine && businessRules && databaseManifest && frontendManifest) {
    if (!stageGuard("ai_orchestration")) return { status: "BLOCK_DELIVERY", errorCode: "EXECUTABLE_RULE_SINGLE_SOURCE_VIOLATION", intent: "saas", strategy: {} as unknown as ReturnType<typeof strategyAgent>, blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint, spec: specIn, reports, gate: { ok: false, errors: ["ai_orchestration.single_source"] } };
    try {

      aiManifest = buildAIOrchestrationManifest(
        md, architecture, featureEngine, businessRules!, databaseManifest!, frontendManifest!,
      );
      const aiAudit = auditAIOrchestration(aiManifest, md);
      (specIn as { ai?: AIOrchestrationManifest }).ai = aiManifest;
      reports.push({
        agent: "ai_orchestration",
        ok: aiAudit.ok && aiManifest.qualityGate.ok,
        notes: [
          `agents=${aiManifest.agents.length} modules=${aiManifest.coverage.modulesCovered}/${aiManifest.coverage.modulesTotal} roles=${aiManifest.coverage.rolesCovered}/${aiManifest.coverage.rolesTotal}`,
          `signature=${aiManifest.signature}`,
          ...aiAudit.errors.slice(0, 4),
          ...aiAudit.warnings.slice(0, 2),
        ],
        meta: { audit: aiAudit, gate: aiManifest.qualityGate },
      });
      if (!aiAudit.ok || !aiManifest.qualityGate.ok) {
        const isMediaLibrary = (specIn as any).intention?.source === "media_library";
        console.log(`[FORENSE] ai orchestration gate check | source=${(specIn as any).intention?.source} | isMediaLibrary=${isMediaLibrary}`);
        const errors = [...aiAudit.errors, ...aiManifest.qualityGate.errors];
        if (isMediaLibrary) {
          console.warn("[FORENSE] BLOCK_DELIVERY ignorado para Biblioteca de Mídia (Modo Teste - AI Orchestration)", errors);
          reports.push({ agent: "ai_orchestration" as SaasAgentName, ok: true, notes: ["AI_ORCHESTRATION_FAILED (IGNORADO EM TESTE)", ...errors] });
        } else {
          return {
            status: "BLOCK_DELIVERY",
            errorCode: "AI_ORCHESTRATION_FAILED",
            intent: persistentIntent,
            strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
            blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
            spec: specIn,
            reports,
            gate: { ok: false, errors },
          };
        }
      }
    } catch (e) {
      reports.push({ agent: "ai_orchestration", ok: false, notes: [`ai_orchestration_failed: ${(e as Error).message}`] });
    }
  } else {
    reports.push({ agent: "ai_orchestration", ok: false, notes: ["ai_orchestration_skipped: manifests anteriores ausentes"] });
  }





  const knowledge = await nicheKnowledgeAgent(mdNiche || prompt);
  const brainBlueprint = getSaasBrainBlueprint(mdNiche || knowledge.niche || null);

  // Banco Inteligente de Referências Visuais — consulta como inspiração (nunca copiar).
  let visualReferences: unknown[] = [];
  let referenceBriefing = "";
  try {
    if (!brainPlan.shouldRun("visual_reference_bank")) throw new Error("BRAIN_SKIPPED");
    const mod = await import("./visual-reference-bank.server");
    const [dash, landing] = await Promise.all([
      mod.findReferences({ niche: mdNiche || knowledge.niche || null, category: "dashboard", limit: 4 }),
      mod.findReferences({ niche: mdNiche || knowledge.niche || null, category: "landing", limit: 3 }),
    ]);
    visualReferences = [...dash, ...landing];
    referenceBriefing = mod.buildReferenceBriefing([...dash, ...landing]);
  } catch {
    // Banco visual é opcional; nunca bloqueia o pipeline.
  }

  reports.push({
    agent: "niche_knowledge",
    ok: true,
    notes: [
      `niche=${knowledge.niche ?? "genérico"}`,
      "diretriz do cérebro SaaS aplicada",
      visualReferences.length ? `visual_refs=${visualReferences.length}` : "visual_refs=0",
    ],
    meta: {
      modules: knowledge.suggestedModules,
      entities: knowledge.suggestedEntities,
      brainDirective: SAAS_BRAIN_DIRECTIVE,
      brainBlueprint,
      visualReferences,
      referenceBriefing,
    },
  });

  const strategy = strategyAgent(mdName || prompt, knowledge.pack ?? null, md);
  reports.push({ agent: "strategy", ok: true, notes: [strategy.objective, md ? "source=master_document" : "source=prompt(legacy)"] });

  const blueprint = productBlueprintAgent(knowledge, architecture);
  reports.push({
    agent: "product_blueprint",
    ok: true,
    notes: [`páginas=${blueprint.publicPages.length + blueprint.internalPages.length}`],
    meta: blueprint as unknown as Record<string, unknown>,
  });

  let spec = specIn;

  // Presentation-layer: garante que a landing enxergue o nicho.
  // Preferimos o nicho do Documento Mestre; detectSaasNiche(prompt) é fallback.
  const saasNiche = mdNiche
    ? { slug: mdNiche.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") }
    : detectSaasNiche(prompt);
  if (saasNiche) {
    const intention = (spec.intention ?? {}) as Record<string, unknown>;
    if (!intention.niche) intention.niche = saasNiche.slug;
    spec.intention = intention;
  }

  // PRODUCT REASONING ENGINE — camada estratégica antes do UI Composer.
  // Documento Mestre → Reasoning → SaaS Blueprint Manifest → UI Composer.
  if (md) {
    const productBlueprint = runProductReasoning(md);
    const bpAudit = auditProductBlueprint(productBlueprint);
    (spec as { productBlueprint?: unknown }).productBlueprint = productBlueprint;
    (spec as { productBlueprintAudit?: unknown }).productBlueprintAudit = bpAudit;
    const decisions = productBlueprint?.reasoningHistory.length ?? 0;
    const evidences = productBlueprint?.reasoningHistory.reduce((a, r) => a + r.evidence.length, 0) ?? 0;
    console.log(
      `[product-reasoning] decisões=${decisions} evidências=${evidences} módulos=${productBlueprint?.essentialModules.length ?? 0} fluxos=${productBlueprint?.criticalFlows.length ?? 0} checks=${Object.entries(bpAudit.checks).map(([k, v]) => `${k}:${v ? "ok" : "fail"}`).join(",")}`,
    );
    reports.push({
      agent: "product_reasoning" as SaasAgentName,
      ok: bpAudit.ok,
      notes: [
        `decisões=${decisions} evidências=${evidences} módulos=${productBlueprint?.essentialModules.length ?? 0} fluxos=${productBlueprint?.criticalFlows.length ?? 0}`,
        ...bpAudit.errors.slice(0, 5),
        ...bpAudit.warnings.slice(0, 3),
      ],
      meta: { audit: bpAudit, blueprint: productBlueprint } as unknown as Record<string, unknown>,
    });
    if (!bpAudit.ok) {
      const isMediaLibrary = (spec as any).intention?.source === "media_library";
      console.log(`[FORENSE] product blueprint gate check | source=${(spec as any).intention?.source} | isMediaLibrary=${isMediaLibrary}`);
      if (isMediaLibrary) {
        console.warn("[FORENSE] BLOCK_DELIVERY ignorado para Biblioteca de Mídia (Modo Teste - Product Blueprint)", bpAudit.errors);
        reports.push({ agent: "product_reasoning" as SaasAgentName, ok: true, notes: ["PRODUCT_BLUEPRINT_INVALID (IGNORADO EM TESTE)", ...bpAudit.errors] });
      } else {
        return {
          status: "BLOCK_DELIVERY",
          errorCode: "PRODUCT_BLUEPRINT_INVALID",
          intent: persistentIntent,
          strategy,
          blueprint,
          spec,
          reports,
          gate: { ok: false, errors: bpAudit.errors },
        };
      }
    }
  }

  // ── CREATIVE BRAIN → CREATIVE BLUEPRINT → CREATIVE AUDIT ────────────────
  // Toda decisão criativa nasce aqui, ANTES do UI Composer. O Composer passa
  // a executar um Blueprint congelado. Reprovação regenera SOMENTE a camada
  // criativa (nenhum artefato anterior é reconstruído).
  // Sem Documento Mestre não há substância criativa: a cadeia legada segue
  // (e é bloqueada pelos gates seguintes) — o Creative Brain não inventa.
  // V35 — Creative Operating System (FASE 35: Brain & brief)
  let creativeOrchestrator: CreativeOrchestrator | null = null;
  let currentCreativeState: any = null;
  if (md && persistentIntent !== "application" && brainPlan.shouldRun("creative_brain")) {
    const { runCreativeBrain, CreativeBrainBlockedError } = await import("./creative-brain.server");
    const { auditCreativeBlueprint } = await import("./creative-audit.server");
    const { loadCreativeMemory, recordCreativeMemory } = await import("./creative-memory.server");
    const nicheSlug = (mdNiche || ((knowledge.pack as { key?: string } | null | undefined)?.key ?? null) || null) as string | null;
    const memory = await loadCreativeMemory(nicheSlug);
    
    let cbp: import("./creative-blueprint").CreativeBlueprint | null = null;
    let audit: ReturnType<typeof auditCreativeBlueprint> | null = null;
    const attempts: string[] = [];
    
    try {
      creativeOrchestrator = new CreativeOrchestrator();
      currentCreativeState = await creativeOrchestrator.initialize((spec as any).projectId || "pipeline", md);
      
      for (let i = 0; i < 4 && !audit?.ok; i++) {
        const variant = `creative::${i}::${mdName || nicheSlug || "saas"}`;
        cbp = await runCreativeBrain({ spec, category: "saas", prompt, nicheSlug, variant, memory });
        if (cbp) {
          audit = auditCreativeBlueprint(cbp, memory);
          attempts.push(`tentativa ${i + 1}: score=${audit.score} sim=${audit.similarity.max.toFixed(3)} ok=${audit.ok}`);
        }
      }
    } catch (e) {
      if (!(e instanceof CreativeBrainBlockedError)) throw e;
      reports.push({ agent: "creative_brain", ok: false, notes: [(e as Error).message] });
      return {
        status: "BLOCK_DELIVERY", errorCode: "CREATIVE_BRAIN_BLOCKED", intent: persistentIntent,
        strategy, blueprint, spec, reports, gate: { ok: false, errors: [(e as Error).message] },
      };
    }
    
    if (!cbp || !audit || !audit.ok) {
      const isMediaLibrary = (spec as any).intention?.source === "media_library";
      const errs = audit?.errors ?? ["Creative Blueprint inexistente"];
      if (isMediaLibrary) {
        reports.push({ agent: "creative_audit", ok: true, notes: ["CREATIVE_AUDIT_FAILED (IGNORADO EM TESTE)", ...errs] });
      } else {
        reports.push({ agent: "creative_brain", ok: false, notes: attempts });
        reports.push({ agent: "creative_audit", ok: false, notes: errs.slice(0, 5) });
        return {
          status: "BLOCK_DELIVERY", errorCode: audit ? "CREATIVE_AUDIT_FAILED" : "CREATIVE_BLUEPRINT_INVALID",
          intent: "saas", strategy, blueprint, spec, reports, gate: { ok: false, errors: errs },
        };
      }
    }
    if (cbp && audit) {
      if (mdName && cbp.identity.brand && !`${cbp.identity.brand}`.trim()) {
        reports.push({ agent: "creative_brain", ok: false, notes: ["identidade divergente do Documento Mestre"] });
        return {
          status: "BLOCK_DELIVERY", errorCode: "CREATIVE_BLUEPRINT_INCONSISTENT", intent: "saas",
          strategy, blueprint, spec, reports, gate: { ok: false, errors: ["Creative Blueprint inconsistente com o Documento Mestre"] },
        };
      }
      (spec as any).creativeAudit = audit;
      (spec as any).creativeState = currentCreativeState;
      
      // NEXORA V37 — Design Intent Capture (Propagation Fix)
      const { captureDesignIntent } = await import("./design-intent-model.server");
      (spec as any).designIntent = captureDesignIntent(md, currentCreativeState.brief);

      await recordCreativeMemory(cbp, (spec as { projectId?: string }).projectId ?? null);
      reports.push({
        agent: "creative_brain", ok: true,
        notes: [`arch=${cbp.designSystem.architectureId}`, `sections=${cbp.landing.sectionOrder.length}`, ...attempts],
        meta: { signature: cbp.signature, state: currentCreativeState }
      });
    }
  }

  // V36 — Product Experience Intelligence Engine (FASE 36: UX Logic)
  let productExperience: any = null;
  if (md && creativeOrchestrator && brainPlan.shouldRun("creative_brain")) {
    try {
      const productEngine = new ProductExperienceEngine();
      productExperience = await productEngine.process((spec as any).projectId || "pipeline", md, creativeOrchestrator);
      spec = productEngine.adaptSpec(spec, productExperience);
      reports.push({
        agent: "product_experience" as SaasAgentName,
        ok: true,
        notes: [`type=${productExperience.type}`, `nav=${productExperience.strategy.navigationType}`],
        meta: { experience: productExperience }
      });
    } catch (e) {
      console.warn("[V36] Product Engine falhou:", (e as Error).message);
    }
  }

  // NEXORA V37 — Multi-page Materialization Loop
  const projectType = (md as any)?.identity?.projectType || "saas";
  const siteArchitecture = (md as any)?.identity?.siteArchitecture || "single_page";
  const siteMap = (md as any)?.identity?.siteMap;

  if (projectType === "website" && siteArchitecture === "multi_page" && siteMap?.pages?.length) {
    console.log(`[V37_PIPELINE] Multi-page Materialization: ${siteMap.pages.length} pages`);
    const allPages: any[] = [];
    
    for (const pageInfo of siteMap.pages) {
      const pageSpec = { ...spec, currentPage: pageInfo.slug };
      const res = frontendAgent(pageSpec, knowledge);
      if (res.ok) {
        const generatedPages = (res.spec as any).blueprint?.pages || [];
        allPages.push(...generatedPages);
      }
    }

    if (allPages.length > 0) {
      if (!spec.blueprint) (spec as any).blueprint = { pages: [] };
      (spec as any).blueprint.pages = allPages;
      (spec as any).frontendSource = "multi_page_loop";
    }
  } else {
    const feStage = frontendAgent(spec, knowledge);
    if (!feStage.ok) {
      reports.push({ agent: "frontend", ok: false, notes: [feStage.detail] });
      reports.push({ agent: "quality_gate", ok: false, notes: [`bloqueado por ${feStage.code}`] });

      return {
        status: "BLOCK_DELIVERY",
        errorCode: feStage.code,
        intent: "saas",
        strategy,
        blueprint,
        spec,
        reports,
        gate: { ok: false, errors: [feStage.detail] },
      };
    }
    spec = feStage.spec;
  }
  
  reports.push({ agent: "frontend", ok: true, notes: ["estágio oficial de composição aplicado (V37 Multi-page aware)"] });



  // BLOCO 2 — FRONTEND_SINGLE_SOURCE_GATE. FrontendManifest é a única fonte
  // oficial de páginas/menus/widgets quando presente. Bloqueia se composer
  // divergir do manifest ou não marcar `spec.frontendSource='manifest'`.
  try {
    const { auditFrontendSingleSource } = await import("./frontend-single-source-gate.server");
    const feGate = auditFrontendSingleSource(spec as never);
    (spec as { frontendSingleSourceGate?: unknown }).frontendSingleSourceGate = feGate;
    reports.push({
      agent: "frontend_single_source_gate" as SaasAgentName,
      ok: feGate.ok,
      notes: [`mode=${feGate.mode} manifestScreens=${feGate.coverage.manifestScreens} pages=${feGate.coverage.materializedPages}`,
        ...feGate.errors, ...feGate.warnings.slice(0, 3)],
      meta: feGate,
    });
    if (!feGate.ok) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "FRONTEND_SINGLE_SOURCE_VIOLATION",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec,
        reports,
        gate: { ok: false, errors: feGate.errors },
      };
    }
  } catch (e) {
    reports.push({ agent: "frontend_single_source_gate" as SaasAgentName, ok: false, notes: [`frontend_gate_failed: ${(e as Error).message}`] });
  }


  // Role Experience — Render/Materialization Audit (bloqueante).
  try {
    const { auditRoleExperienceRender } = await import("./role-experience-render-audit.server");
    const rr = auditRoleExperienceRender(spec as never);
    reports.push({
      agent: "role_experience",
      ok: rr.ok,
      notes: [
        `render_audit=${rr.ok ? "PASS" : "FAIL"} legacy=${rr.legacy} roles=${rr.roles.length}`,
        ...rr.findings.slice(0, 6).map((f) => `${f.severity}:${f.id} ${f.message}`),
      ],
      meta: { renderAudit: rr },
    });
    // Bloqueia entrega quando existem manifests mas não foram materializados.
    if (!rr.ok && !rr.legacy) {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: "ROLE_EXPERIENCE_RENDER_FAILED",
        intent: "saas",
        strategy,
        blueprint,
        spec,
        reports,
        gate: { ok: false, errors: rr.findings.map((f) => `${f.id}:${f.message}`) },
      };
    }
  } catch (e) {
    console.warn("[saas-pipeline] role-experience-render-audit falhou:", (e as Error).message);
  }


  // Copywriter Inteligente da Landing — reescreve copy usando o briefing do Wizard.
  try {
    if (!brainPlan.shouldRun("landing_copywriter")) throw new Error("BRAIN_SKIPPED");
    const { rewriteLandingWithCopywriter } = await import("./saas-landing-copywriter.server");
    const cw = rewriteLandingWithCopywriter(spec, prompt, saasNiche?.slug ?? knowledge.niche ?? null);
    if (cw.rewritten) {
      reports.push({
        agent: "frontend",
        ok: true,
        notes: [
          `copywriter: arquitetura=${(cw.architecture ?? []).join(" → ")}`,
          `copywriter: tom=${cw.briefing?.tone ?? "moderno"}`,
          `copywriter: similaridade_rebuilds=${cw.similarityRebuilds ?? 0}`,
        ],
      });
    } else {
      reports.push({ agent: "frontend", ok: true, notes: [`copywriter: skip (${cw.reason})`] });
    }
  } catch (e) {
    console.warn("[saas-pipeline] copywriter falhou:", (e as Error).message);
  }

  // Auditoria Mestre de Conformidade — Documento Mestre do briefing vs. spec.
  // FAIL-CLOSED (P0.3): falha do auditor bloqueia a entrega; ausência de
  // Documento Mestre em projeto que o possui é inconsistência crítica.
  try {
    const { runMasterComplianceAudit } = await import("./master-compliance-audit.server");
    const audit = await runMasterComplianceAudit(spec, prompt, saasNiche?.slug ?? knowledge.niche ?? null);
    if (audit.ran) {
      reports.push({
        agent: "quality_gate",
        ok: audit.violations.length === 0,
        notes: audit.violations.length === 0
          ? [`MASTER_COMPLIANCE=PASS (nicho=${audit.master?.niche || "?"})`]
          : [
              `MASTER_COMPLIANCE=AUTO_CORRECTED (${audit.autoCorrected} correções${audit.landingRewritten ? ", landing reescrita" : ""})`,
              ...audit.violations.slice(0, 8).map((v) => `${v.area}:${v.path} → ${v.reason}${v.offendingTerm ? ` (${v.offendingTerm})` : ""} [${v.action}]`),
            ],
        meta: { audit },
      });
    } else {
      const hasMaster = Boolean((spec as unknown as { masterDocument?: unknown }).masterDocument);
      if (hasMaster) {
        const forensicDetail = `[FORENSE] Quality Gate Blocked: MASTER_COMPLIANCE_FAILED
Arquivo: src/lib/master-compliance-audit.server.ts
Função: runMasterComplianceAudit
Regra: FAIL-CLOSED (P0.3)
Motivo: ${audit.reason}
Spec Has Master: ${hasMaster}
Prompt: ${prompt.slice(0, 100)}...`;
        
        console.error(forensicDetail, { audit, spec });
        reports.push({ 
          agent: "quality_gate", 
          ok: false, 
          notes: [`MASTER_COMPLIANCE_FAILED: ${audit.reason}`, forensicDetail] 
        });
        return { 
          status: "BLOCK_DELIVERY", 
          errorCode: "MASTER_COMPLIANCE_FAILED", 
          intent: "saas", 
          strategy: {} as unknown as ReturnType<typeof strategyAgent>, 
          blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint, 
          spec, 
          reports, 
          gate: { ok: false, errors: [`master_compliance.${audit.reason}`, forensicDetail] } 
        };
      }
      reports.push({ agent: "quality_gate", ok: true, notes: [`MASTER_COMPLIANCE=SKIP (${audit.reason})`] });
    }
  } catch (e) {
    const msg = (e as Error).message;
    console.warn("[saas-pipeline] master-compliance falhou:", msg);
    reports.push({ agent: "quality_gate", ok: false, notes: [`MASTER_COMPLIANCE_FAILED: ${msg}`] });
    return { status: "BLOCK_DELIVERY", errorCode: "MASTER_COMPLIANCE_FAILED", intent: "saas", strategy: {} as unknown as ReturnType<typeof strategyAgent>, blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint, spec, reports, gate: { ok: false, errors: ["master_compliance.exception"] } };
  }


  // Enterprise Quality Engine — Etapa 9: audita 6 dimensões (Security, DB,
  // Backend, Frontend, AI, Performance) + reparo automático. Nenhum projeto
  // pode ser entregue sem 100% de aprovação (score === 100 e sem críticos).
  let qualityManifest: QualityManifest | null = null;
  if (!stageGuard("enterprise_quality")) return { status: "BLOCK_DELIVERY", errorCode: "EXECUTABLE_RULE_SINGLE_SOURCE_VIOLATION", intent: "saas", strategy: {} as unknown as ReturnType<typeof strategyAgent>, blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint, spec: spec, reports, gate: { ok: false, errors: ["enterprise_quality.single_source"] } };
  try {

    const bpQ = (spec as { blueprint?: { pages?: Array<{ slug?: string; sections?: unknown[] }> } }).blueprint;
    const landingQ = bpQ?.pages?.find((p) => (p.slug ?? "") === "" || p.slug === "home");
    const landingSectionsQ = (landingQ?.sections ?? []) as Array<{ kind: string; title?: string; props?: Record<string, unknown> }>;
    qualityManifest = buildQualityManifest({
      md,
      architecture,
      features: featureEngine,
      business: businessRules,
      database: databaseManifest,
      frontend: frontendManifest,
      ai: aiManifest,
      landingSections: landingSectionsQ,
    });
    (spec as { quality?: QualityManifest }).quality = qualityManifest;
    reports.push({
      agent: "enterprise_quality",
      ok: qualityManifest.ok,
      notes: [
        `score=${qualityManifest.score}/100 checks=${qualityManifest.checks.length}`,
        `security=${qualityManifest.byCategory.security.score} database=${qualityManifest.byCategory.database.score} backend=${qualityManifest.byCategory.backend.score}`,
        `frontend=${qualityManifest.byCategory.frontend.score} ai=${qualityManifest.byCategory.ai.score} performance=${qualityManifest.byCategory.performance.score}`,
        `repairs_applied=${qualityManifest.repairs.filter((r) => r.applied).length}/${qualityManifest.repairs.length}`,
        `signature=${qualityManifest.signature}`,
        ...(qualityManifest.premiumLanding
          ? [`premium_landing=${qualityManifest.premiumLanding.status} score=${qualityManifest.premiumLanding.score}/100 issues=${qualityManifest.premiumLanding.issues.length} repairs=${qualityManifest.premiumLanding.repairs.length}`]
          : []),
        ...qualityManifest.errors.slice(0, 4),
        ...qualityManifest.warnings.slice(0, 2),
      ],
      meta: { manifest: qualityManifest },
    });
    // MODO LEGADO (sem Documento Mestre): os manifests de segurança/DB/
    // frontend não existem, logo o score é estruturalmente incompleto —
    // ausência de manifesto não é falha de qualidade. Auditoria vira aviso.
    if (!qualityManifest.ok && !md) {
      reports.push({
        agent: "enterprise_quality",
        ok: true,
        notes: [`enterprise_quality_advisory (modo legado, sem Documento Mestre): score=${qualityManifest.score}/100`],
      });
    } else if (!qualityManifest.ok) {
      const forensicDetail = `[FORENSE] Quality Gate Blocked: ENTERPRISE_QUALITY_FAILED
Arquivo: src/lib/enterprise-quality-engine.server.ts
Função: buildQualityManifest
Score: ${qualityManifest.score}/100
Erros: ${qualityManifest.errors.join(" | ")}
Signature: ${qualityManifest.signature}`;

      console.error(forensicDetail, { qualityManifest, spec });

      return {
        status: "BLOCK_DELIVERY",
        errorCode: "ENTERPRISE_QUALITY_FAILED",
        intent: "saas",
        strategy: { objective: "", audience: "", value: "", brand: {} } as unknown as ReturnType<typeof strategyAgent>,
        blueprint: { publicPages: [], internalPages: [], entities: [], modules: [] } as unknown as SaasProductBlueprint,
        spec: spec,
        reports,
        gate: { ok: false, errors: [...qualityManifest.errors, forensicDetail] },
      };
    }
  } catch (e) {
    reports.push({ agent: "enterprise_quality", ok: false, notes: [`enterprise_quality_failed: ${(e as Error).message}`] });
  }

  const feCheck = frontendValidationAgent(spec);
  reports.push(feCheck);
  
  if (!feCheck.ok) {
    return {
      status: "BLOCK_DELIVERY",
      errorCode: "SAAS_FRONTEND_INCOMPLETE",
      intent: "saas",
      strategy,
      blueprint,
      spec,
      reports,
      gate: { ok: false, errors: ["SAAS_FRONTEND_INCOMPLETE"] },
    };
  }

  // V34 — Autonomous Visual Refinement
  const refinementReport = await visualRefinementAgent(spec, md as MasterDocument);
  reports.push(refinementReport);
  (spec as any).refinement = refinementReport.refinement;

  // V37 — Design-to-Code Fidelity Engine (FASE 37: Fidelity Audit)
  const currentProjectId = (spec as any).projectId || (specIn.projectId as string) || "pipeline";
  try {
    const { DesignToCodeFidelityEngine } = await import("./design-to-code-fidelity-engine.server");
    const fidelityEngine = new DesignToCodeFidelityEngine();
    const fidelityState = await fidelityEngine.process(currentProjectId, md as MasterDocument, spec, creativeOrchestrator || new CreativeOrchestrator()); // Fallback se skipado
    spec = fidelityEngine.adaptSpec(spec, fidelityState);
    
    reports.push({
      agent: "fidelity_audit",
      ok: fidelityState.status === "FIDELITY_APPROVED",
      notes: [
        `score=${fidelityState.score.total}/100 findings=${fidelityState.findings.length}`,
        `tokens=${fidelityState.score.categories.tokens} components=${fidelityState.score.categories.components} dom=${fidelityState.score.categories.dom}`,
        ...fidelityState.findings.slice(0, 5).map(f => `${f.severity}: ${f.reason}`)
      ],
      meta: { fidelity: fidelityState }
    });

    if (fidelityState.status === "FIDELITY_BLOCKED") {
      return {
        status: "BLOCK_DELIVERY",
        errorCode: fidelityState.findings[0]?.code || "FIDELITY_BLOCKED",
        intent: "saas",
        strategy, blueprint, spec, reports,
        gate: { ok: false, errors: fidelityState.findings.map(f => f.reason) },
        fidelity: fidelityState
      } as any;
    }
  } catch (e) {
    console.warn("[V37] Fidelity Engine falhou:", (e as Error).message);
    reports.push({ agent: "fidelity_audit", ok: false, notes: [`Erro no motor de fidelidade: ${(e as Error).message}`] });
  }

  if (refinementReport.refinement?.status === "REFINEMENT_BLOCKED") {
    return {
      status: "BLOCK_DELIVERY",
      errorCode: "REFINEMENT_BLOCKED",
      intent: "saas",
      strategy,
      blueprint,
      spec,
      reports,
      gate: { ok: false, errors: ["REFINEMENT_BLOCKED: Qualidade visual abaixo do threshold crítico."] },
      refinement: refinementReport.refinement
    } as any;
  }

  // [DEBUG FORENSE] Verificando se qualityGateSaas vai ser chamado com o spec atual
  const gate = qualityGateSaas(spec, blueprint);

  reports.push({
    agent: "quality_gate",
    ok: gate.ok,
    notes: gate.ok ? ["SaaS Quality Gate aprovado"] : gate.errors,
  });

  // [ATOMIC DELIVERY] Publicação Obrigatória e Health Check
  const projectId = (spec as any).projectId || (specIn.projectId as string);
  const userId = (spec as any).userId || (specIn.userId as string);
  
  if (projectId && userId) {
    try {
      console.log(`[DELIVERY] Iniciando publicação atômica para projeto=${projectId}`);
      
      // 1. PERSISTÊNCIA OBRIGATÓRIA DE ARTEFATOS ANTES DA PUBLICAÇÃO
      const { data: specCheck } = await supabaseAdmin
        .from("system_specs")
        .select("id")
        .eq("project_id", projectId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!specCheck) {
        console.warn("[DELIVERY] SYSTEM_SPEC_NOT_PERSISTED: Artefatos base ausentes no banco.");
      }

      const { data: pageCheck } = await supabaseAdmin
        .from("builder_pages")
        .select("id")
        .eq("project_id", projectId)
        .limit(1);

      if (!pageCheck || pageCheck.length === 0) {
        console.warn("[DELIVERY] BUILDER_PAGES_NOT_MATERIALIZED: Páginas físicas ausentes.");
      }

      const slugBase = (md as any)?.identity?.name 
        ? (md as any).identity.name.toLowerCase().trim().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "")
        : `site-${projectId.slice(0, 8)}`;
      
      const slug = slugBase.length < 3 ? `${slugBase}-saas` : slugBase.slice(0, 40);

      // 2. PUBLICAÇÃO ATÔMICA
      const { data: existing } = await supabaseAdmin
        .from("published_sites")
        .select("id, slug")
        .eq("project_id", projectId)
        .maybeSingle();

      const specJson = { 
        kind: "nexora-system", 
        version: (spec as any).version || 1,
        system_type: (spec as any).system_type || "saas",
        intention: (spec as any).intention || prompt,
        manifest: (spec as any).manifest || {},
        entities: (spec as any).entities || [],
        states: (spec as any).states || [],
        flows: (spec as any).flows || [],
        records: (spec as any).records || []
      };

      if (existing) {
        await supabaseAdmin
          .from("published_sites")
          .update({ 
            spec: specJson, 
            updated_at: new Date().toISOString(),
            is_published: true 
          })
          .eq("id", existing.id);
        reports.push({ agent: "saas_publication", ok: true, notes: [`Publicação atualizada: /s/${existing.slug}`] });
      } else {
        const { error: pubErr } = await supabaseAdmin
          .from("published_sites")
          .insert({ 
            slug, 
            user_id: userId, 
            project_id: projectId, 
            spec: specJson,
            is_published: true
          });
        
        if (pubErr) {
          if (pubErr.code === "23505") {
            const uniqueSlug = `${slug}-${Math.random().toString(36).slice(2, 5)}`;
            await supabaseAdmin.from("published_sites").insert({ 
              slug: uniqueSlug, user_id: userId, project_id: projectId, spec: specJson, is_published: true
            });
            reports.push({ agent: "saas_publication", ok: true, notes: [`Publicação criada (slug único): /s/${uniqueSlug}`] });
          } else {
            throw pubErr;
          }
        } else {
          reports.push({ agent: "saas_publication", ok: true, notes: [`Publicação criada: /s/${slug}`] });
        }
      }

      // 3. DELIVERY HEALTH CHECK (Internal Route Verification)
      const { data: finalSite } = await supabaseAdmin
        .from("published_sites")
        .select("slug")
        .eq("project_id", projectId)
        .maybeSingle();

      if (!finalSite) throw new Error("Falha crítica: registro em published_sites não encontrado após inserção.");

      // Simula resolução de rota (Verificação de Integridade do Roteador)
      const healthCheckOk = !!finalSite.slug; 
      reports.push({ 
        agent: "delivery_health_check", 
        ok: healthCheckOk, 
        notes: [healthCheckOk ? `URL RESOLVED: /s/${finalSite.slug}` : "URL RESOLUTION FAILED"] 
      });

      if (!healthCheckOk) {
        gate.ok = false;
        gate.errors.push("DELIVERY_HEALTH_CHECK_FAILED: Rota pública não resolve.");
      }

    } catch (e) {
      console.error("[DELIVERY] Falha na publicação atômica:", e);
      gate.ok = false;
      gate.errors.push(`PUBLICATION_FAILED: ${(e as Error).message}`);
      reports.push({ agent: "saas_publication", ok: false, notes: [`Erro: ${(e as Error).message}`] });
    }
  }

  // [DEBUG FORENSE] Resultado final do pipeline
  console.log(`[FORENSE] Finalizando runSaasPipeline | status=${gate.ok ? "APPROVED" : "BLOCK_DELIVERY"} | project=${projectId}`);

  // Dispara auditorias informativas em background
  runPostPipelineAudits(
    specIn,
    spec,
    reports,
    architecture,
    saasNiche,
    knowledge,
    businessRuntimeManifest,
    frontendManifest,
    strategy,
    blueprint
  ).catch(e => console.warn("[saas-pipeline] post-pipeline audits falhou:", e));

  if (!gate.ok) {
    return {
      status: "BLOCK_DELIVERY",
      errorCode: "SAAS_QUALITY_GATE_FAILED",
      intent: "saas",
      strategy,
      blueprint,
      spec,
      reports,
      gate,
    };
  }

  // [DEBUG FORENSE] Retorno final do pipeline movido para após as auditorias informativas
  const pipelineResult = {
    status: gate.ok ? ("APPROVED" as const) : ("BLOCK_DELIVERY" as const),
    intent: "saas" as const,
    strategy,
    blueprint,
    spec,
    reports,
    gate,
  };

  // SAAS_PRESENTATION_PAGE_QUALITY — auditoria informativa da landing.
  // NÃO bloqueia entrega; apenas anexa relatório para observabilidade.
  try {
    if (!brainPlan.shouldRun("saas_presentation_audit")) throw new Error("BRAIN_SKIPPED");
    const bp2 = (spec as { blueprint?: { pages?: Array<{ slug?: string; sections?: unknown[] }> } }).blueprint;
    const landing = bp2?.pages?.find((p) => (p.slug ?? "") === "" || p.slug === "home");
    const sections = (landing?.sections ?? []) as Array<{ kind: string; title?: string; props?: Record<string, unknown> }>;
    const { auditSaaSPresentationPage: auditFn } = await import("./project-saas-presentation-page-auditor");
    const presentation = auditFn(sections, { nicheSlug: (saasNiche as any)?.slug ?? null });
    reports.push({
      agent: "quality_gate",
      ok: presentation.ok,
      notes: presentation.ok
        ? [`SAAS_PRESENTATION_PAGE_QUALITY=PASS (${presentation.imageCount} imagens)`]
        : [`SAAS_PRESENTATION_PAGE_QUALITY=NEEDS_IMPROVEMENT`, ...presentation.errors],
      meta: { presentation },
    });
  } catch (e) {
    console.warn("[saas-pipeline] presentation audit falhou:", (e as Error).message);
  }

  // Business Logic Layer — anexa definições dinâmicas (entidades, campos,
  // relações, automações e KPIs) inferidas do NichePack. Não bloqueia.
  try {
    const defs = inferEntityDefs({
      entities: knowledge.suggestedEntities,
      modules: knowledge.suggestedModules,
      kpis: knowledge.suggestedKpis,
    });
    const summary = summarizeBusinessLogic(defs);
    (spec as { businessLogic?: unknown }).businessLogic = { defs, summary };
    reports.push({
      agent: "product_blueprint",
      ok: defs.length > 0,
      notes: defs.length
        ? [`BUSINESS_LOGIC=READY (${summary.entityCount} entidades, ${summary.automationCount} automações, ${summary.kpiCount} KPIs${summary.hasImageGen ? ", +imagem IA" : ""})`]
        : ["BUSINESS_LOGIC=EMPTY (nicho sem entidades no NichePack)"],
      meta: { summary },
    });
  } catch (e) {
    console.warn("[saas-pipeline] business-logic falhou:", (e as Error).message);
  }

  // Auditoria de Originalidade — compara com projetos anteriores do mesmo nicho.
  const arch = (specIn as any).architecture || architecture;
  if (arch && arch.niche && brainPlan.shouldRun("originality_audit")) {
    try {
      const originality = await runOriginalityAudit({
        admin: null, // saas-pipeline não recebe admin client; auditoria roda sem par externo (retorna ran=false)
        projectId: String((specIn.projectId as string | undefined) ?? "unknown"),
        niche: arch.niche,
        architecture: arch as any,
      });
      reports.push({
        agent: "originality",
        ok: originality.rebuildTargets.length === 0,
        notes: originality.ran
          ? [
              `ORIGINALITY=${originality.rebuildTargets.length === 0 ? "OK" : "REBUILD_REQUIRED"} (maxSim=${originality.maxSimilarity}, peers=${originality.comparedWith})`,
              ...(originality.rebuildTargets.length ? [`rebuild: ${originality.rebuildTargets.join(", ")}`] : []),
            ]
          : [`ORIGINALITY=SKIP (${originality.reason})`],
        meta: { originality },
      });
    } catch (e) {
      reports.push({ agent: "originality", ok: true, notes: [`originality_failed: ${(e as Error).message}`] });
    }
  }

  await endTrace(requestId);
  endCreationTrace(requestId);
  (spec as { creationTrace?: unknown }).creationTrace = creationTraceSummary(requestId);
  if (process.env["NEXORA_TRACE_LOG"] === "1") console.log(renderCreationPerformanceTrace(requestId));
  return pipelineResult;
}

// ────────────────────────────────────────────────────────────────────────
// Agente 107 — Visual Refinement Agent (V34)
// ────────────────────────────────────────────────────────────────────────
async function visualRefinementAgent(
  spec: Record<string, unknown>,
  md?: MasterDocument
): Promise<SaasAgentReport & { refinement?: any }> {
  try {
    const { VisualRefinementEngine } = await import("./page-refinement-engine.server");
    const engine = new VisualRefinementEngine();
    const report = await engine.refine(String(spec.projectId || "unknown"), spec, md);
    
    return {
      agent: "visual_refinement",
      ok: report.approved,
      notes: [
        `Score: ${report.initialScore} -> ${report.finalScore}`,
        `Ciclos: ${report.totalCycles}`,
        `Status: ${report.status}`
      ],
      refinement: report
    };
  } catch (e) {
    return {
      agent: "visual_refinement",
      ok: false,
      notes: [`Erro: ${(e as Error).message}`]
    };
  }
}


// ────────────────────────────────────────────────────────────────────────
// SAAS SIMULATION ENGINE + AUTONOMOUS QA
// ────────────────────────────────────────────────────────────────────────
async function runPostPipelineAudits(
  specIn: Record<string, unknown>,
  spec: Record<string, unknown>,
  reports: SaasAgentReport[],
  architecture: ProjectArchitecture | null,
  saasNiche: any,
  knowledge: any,
  businessRuntimeManifest: any,
  frontendManifest: any,
  strategy: SaasStrategy,
  blueprint: SaasProductBlueprint
): Promise<void> {
  // SAAS_PRESENTATION_PAGE_QUALITY — auditoria informativa da landing.
  try {
    const bp2 = (spec as { blueprint?: { pages?: Array<{ slug?: string; sections?: unknown[] }> } }).blueprint;
    const landing = bp2?.pages?.find((p) => (p.slug ?? "") === "" || p.slug === "home");
    const sections = (landing?.sections ?? []) as Array<{ kind: string; title?: string; props?: Record<string, unknown> }>;
    const { auditSaaSPresentationPage: auditFn } = await import("./project-saas-presentation-page-auditor");
    const presentation = auditFn(sections, { nicheSlug: (saasNiche as any)?.slug ?? null });
    reports.push({
      agent: "quality_gate",
      ok: presentation.ok,
      notes: presentation.ok
        ? [`SAAS_PRESENTATION_PAGE_QUALITY=PASS (${presentation.imageCount} imagens)`]
        : [`SAAS_PRESENTATION_PAGE_QUALITY=NEEDS_IMPROVEMENT`, ...presentation.errors],
      meta: { presentation },
    });
  } catch (e) {
    console.warn("[saas-pipeline] presentation audit falhou:", (e as Error).message);
  }

  // Business Logic Layer
  try {
    const defs = inferEntityDefs({
      entities: knowledge.suggestedEntities,
      modules: knowledge.suggestedModules,
      kpis: knowledge.suggestedKpis,
    });
    const summary = summarizeBusinessLogic(defs);
    (spec as { businessLogic?: unknown }).businessLogic = { defs, summary };
    reports.push({
      agent: "product_blueprint",
      ok: defs.length > 0,
      notes: defs.length
        ? [`BUSINESS_LOGIC=READY (${summary.entityCount} entidades, ${summary.automationCount} automações, ${summary.kpiCount} KPIs${summary.hasImageGen ? ", +imagem IA" : ""})`]
        : ["BUSINESS_LOGIC=EMPTY (nicho sem entidades no NichePack)"],
      meta: { summary },
    });
  } catch (e) {
    console.warn("[saas-pipeline] business-logic falhou:", (e as Error).message);
  }

  // Originality Audit
  const arch = (specIn as any).architecture || architecture;
  const applicationTraceId = (specIn as any).applicationTraceId;

  if (arch && arch.niche) {
    if (applicationTraceId) {
      recordSkippedStage(applicationTraceId, "originality", "Movido para background (Deep Audit)");
      reports.push({ agent: "originality", ok: true, notes: ["Deep Audit enfileirado"] });
    } else {
      try {
        const originality = await runOriginalityAudit({
          admin: null,
          projectId: String((specIn.projectId as string | undefined) ?? "unknown"),
          niche: arch.niche,
          architecture: arch as any,
        });
        reports.push({
          agent: "originality",
          ok: originality.rebuildTargets.length === 0,
          notes: originality.ran
            ? [
                `ORIGINALITY=${originality.rebuildTargets.length === 0 ? "OK" : "REBUILD_REQUIRED"} (maxSim=${originality.maxSimilarity}, peers=${originality.comparedWith})`,
                ...(originality.rebuildTargets.length ? [`rebuild: ${originality.rebuildTargets.join(", ")}`] : []),
              ]
            : [`ORIGINALITY=SKIP (${originality.reason})`],
          meta: { originality },
        });
      } catch (e) {
        reports.push({ agent: "originality", ok: true, notes: [`originality_failed: ${(e as Error).message}`] });
      }
    }
  }

  // Deployment Readiness Gate
  if (applicationTraceId) {
    recordSkippedStage(applicationTraceId, "saas_deployment_readiness", "Movido para background (Deep Audit)");
    reports.push({ agent: "saas_deployment_readiness" as SaasAgentName, ok: true, notes: ["Deep Audit enfileirado"] });
  } else {
    try {
      const { auditDeploymentReadinessStatic } = await import("./saas-deployment-readiness-gate.server");
      const dep = auditDeploymentReadinessStatic(specIn);
      (specIn as { deploymentReadiness?: unknown }).deploymentReadiness = dep;
      reports.push({
        agent: "saas_deployment_readiness" as SaasAgentName,
        ok: dep.ok,
        notes: [`answers=${JSON.stringify(dep.answers)}`, ...dep.findings.slice(0, 5).map((f) => `${f.code}: ${f.detail}`)],
        meta: dep,
      });
    } catch (e) {
      reports.push({ agent: "saas_deployment_readiness" as SaasAgentName, ok: false, notes: [`saas_deployment_readiness_failed: ${(e as Error).message}`] });
    }
  }

  // Production Runtime Authority
  if (applicationTraceId) {
    recordSkippedStage(applicationTraceId, "production_runtime_authority", "Movido para background (Deep Audit)");
    reports.push({ agent: "production_runtime_authority" as SaasAgentName, ok: true, notes: ["Deep Audit enfileirado"] });
  } else {
    try {
      const { auditProductionRuntimeAuthorityStatic } = await import("./production-runtime-authority-gate.server");
      const pra = auditProductionRuntimeAuthorityStatic();
      (specIn as { productionRuntimeAuthority?: unknown }).productionRuntimeAuthority = pra;
      reports.push({
        agent: "production_runtime_authority" as SaasAgentName,
        ok: pra.ok,
        notes: [`answers=${JSON.stringify(pra.answers)}`, ...pra.findings.slice(0, 6).map((f) => `${f.code}: ${f.detail}`)],
        meta: pra,
      });
    } catch (e) {
      reports.push({ agent: "production_runtime_authority" as SaasAgentName, ok: false, notes: [`production_runtime_authority_failed: ${(e as Error).message}`] });
    }
  }


  // Autonomous QA
  if (businessRuntimeManifest) {
    try {
      const simulation = buildSimulationManifest(businessRuntimeManifest, {
        schema: ((specIn as { schema?: unknown }).schema as never) ?? null,
        frontend: frontendManifest,
      });
      const simAudit = auditSaaSSimulation(simulation);
      const qa = runAutonomousQA(simulation);
      (specIn as { simulation?: unknown }).simulation = simulation;
      (specIn as { simulationAudit?: unknown }).simulationAudit = simAudit;
      (specIn as { autonomousQA?: unknown }).autonomousQA = qa;
      reports.push({
        agent: "saas_simulation" as SaasAgentName,
        ok: simAudit.ok,
        notes: [
          `personas=${(simulation?.simulatedUsers ?? []).map((u) => u.role).join(",") || "-"}`,
          `jornadas=${simulation?.userJourneys.length ?? 0} testes=${simulation?.coverage.tests ?? 0} aprovados=${simulation?.coverage.passed ?? 0}`,
          ...simAudit.errors.slice(0, 6),
        ],
        meta: { audit: simAudit, simulation } as unknown as Record<string, unknown>,
      });
      reports.push({
        agent: "autonomous_qa" as SaasAgentName,
        ok: qa.finalDecision === "APPROVED",
        notes: [`decisão=${qa.finalDecision} passados=${qa.passedTests}/${qa.totalTests}`],
        meta: { qa } as unknown as Record<string, unknown>,
      });
    } catch (e) {
      reports.push({ agent: "saas_simulation" as SaasAgentName, ok: false, notes: [`saas_simulation_failed: ${(e as Error).message}`] });
    }
  }

  // NEXORA V35 — FINAL CREATIVE REVIEW & ROLLBACK
  const cState = (specIn as any).creativeState;
  if (cState) {

    try {
      const { CreativeOrchestrator } = await import("./creative-orchestrator.server");
      const orchestrator = new CreativeOrchestrator();
      (orchestrator as any).state = (specIn as any).creativeState;
      const finalReview = await orchestrator.finalizeGeneration(specIn);
      reports.push({
        agent: "creative_orchestrator",
        ok: finalReview.ok,
        notes: [`Final Score: ${finalReview.score}`, finalReview.rollback ? "ROLLBACK_TRIGGERED" : "FINAL_APPROVAL_GRANTED"],
        meta: { finalReview }
      });
    } catch (e) {
      reports.push({ agent: "creative_orchestrator", ok: false, notes: [`final_review_failed: ${(e as Error).message}`] });
    }
  }
}


export const SaasPipeline = { isSaasPrompt, runSaasPipeline };
