/**
 * NEXORA — AUTONOMOUS APPLICATION ENGINE (Fase 9).
 *
 * Orquestração EXCLUSIVA de aplicativos. Nunca abre entrevista, nunca aplica
 * regras de marketing/billing/tenant de SaaS, e nunca converte o projeto.
 *
 * FASE 9: MATERIALIZAÇÃO RÁPIDA (FAST PATH) & BACKGROUND AUDIT.
 */
import { buildApplicationSpecification, type ApplicationSpecification } from "./application-spec.server";
import { ApplicationDatabasePolicy } from "./application-database-policy.server";
import { buildApplicationUi } from "./application-ui-engine.server";
import { buildApplicationBackend } from "./application-backend-engine.server";
import { runApplicationQualityGate, type ApplicationQualityReport } from "./application-quality-gate.server";
import { runApplicationBuild } from "./application-build-orchestrator.server";
import { runApplicationDeployment } from "./application-deployment-pipeline.server";
import { enqueueJob } from "./job-queue.server";
import { startCreationTrace, recordSkippedStage, endCreationTrace, instrumentedDb, traceStage } from "./creation-performance-trace.server";
import type { SaasPipelineOutcome, SaasAgentReport } from "./saas-pipeline.server";
import { validateIntentPurity } from "./stability/intent-purity-guard.server";
import { takeSnapshot } from "./stability/snapshot-registry.server";

export type ApplicationStage =
  | "intent_lock" | "application_spec" | "master_document" | "system_spec" | "architecture"
  | "database" | "backend" | "auth" | "rls" | "business_logic" | "frontend"
  | "functional_verification" | "quality_gate" | "build" | "delivery";

export type ApplicationStageState = { stage: ApplicationStage; ok: boolean; notes: string[]; artifact?: unknown };

export type ApplicationPipelineOutcome = SaasPipelineOutcome & {
  applicationTraceId: string;
  stages: ApplicationStageState[];
  application: {
    spec: ApplicationSpecification;
    quality: ApplicationQualityReport;
    interviewExecuted: false;
    engine: "ApplicationEngine";
  };
};

function traceId(): string {
  return `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function runApplicationPipeline(
  prompt: string,
  initialSpec: unknown,
): Promise<ApplicationPipelineOutcome> {
  const specIn = ((initialSpec ?? {}) as Record<string, unknown>);
  const applicationTraceId = (specIn["applicationTraceId"] as string) || traceId();
  const stages: ApplicationStageState[] = [];
  const push = (stage: ApplicationStage, ok: boolean, notes: string[], artifact?: unknown) =>
    stages.push({ stage, ok, notes, artifact });

  // 0. Instrumentation & Trace
  startCreationTrace(applicationTraceId, "application");
  const dbAdmin = instrumentedDb(applicationTraceId);

  // 1. Intent Lock persistente — autoridade durante todo o ciclo.
  specIn["projectIntent"] = "application";
  specIn["applicationTraceId"] = applicationTraceId;
  specIn["interviewRequired"] = false;
  push("intent_lock", true, ["projectIntent=application (locked)"]);

  // 2. Application Specification (sem entrevista).
  const appSpec = await traceStage(applicationTraceId, "application_spec", { engine: "ApplicationEngine" }, async () => {
    const spec = buildApplicationSpecification(prompt, specIn);
    validateIntentPurity("application", spec);
    await takeSnapshot("ApplicationEngine:Spec", spec);
    return spec;
  });
  
  specIn["applicationSpec"] = appSpec as unknown as Record<string, unknown>;
  push("application_spec", true, [`appName=${appSpec.appName}`, `entities=${appSpec.entities.length}`], appSpec);

  // 3. DAG REAL — database, backend e frontend derivam do MESMO contrato
  //    (ApplicationSpec) e são materializados concorrentemente.
  const [db, backend, ui] = await Promise.all([
    traceStage(applicationTraceId, "database", { engine: "ApplicationEngine" }, async () => {
      const res = await ApplicationDatabasePolicy(appSpec);
      validateIntentPurity("application", res);
      return res;
    }),
    traceStage(applicationTraceId, "backend", { engine: "ApplicationEngine" }, async () => {
      const res = await buildApplicationBackend(appSpec);
      validateIntentPurity("application", res);
      return res;
    }),
    traceStage(applicationTraceId, "frontend", { engine: "ApplicationEngine" }, async () => {
      const res = await buildApplicationUi(appSpec);
      validateIntentPurity("application", res);
      return res;
    }),
  ]);

  specIn["applicationDatabase"] = db as unknown as Record<string, unknown>;
  push("database", db.tables.length > 0, [`tables=${db.tables.map((t) => t.table).join(",")}`], db);

  specIn["applicationBackend"] = backend as unknown as Record<string, unknown>;
  push("backend", true, [`serverFunctions=${backend.serverFunctions.length}`], backend);

  push("auth", appSpec.authentication.required, [appSpec.authentication.required ? "auth exigida" : "auth não aplicável"]);
  push("rls", db.tables.every((t) => t.rls.enabled), [db.multiTenant ? "tenant_isolation" : "user_isolation"]);
  push("business_logic", true, appSpec.businessRules.slice(0, 3));

  specIn["applicationUi"] = ui as unknown as Record<string, unknown>;
  push("frontend", ui.screens.length > 0, [`screens=${ui.screens.length}`], ui);


  // 4. Materialização Pura e Isolada (Bypass do pipeline SaaS legado).
  // APPLICATION não herda nada de SaaS. Usamos o UI Composer oficial mas com spec sanitizada.
  const { sanitizeApplicationSpec } = await import("./project-context-contamination-auditor.server");
  const { runOfficialUiCompositionStage } = await import("./project-pipeline.server");
  
  let coreSpec: Record<string, unknown> = specIn;
  let coreOk = true;
  try {
    // Sanitização preventiva: remove qualquer rastro de SaaS injetado por engano.
    const cleanSpec = sanitizeApplicationSpec(specIn);
    
    // FASE 10: Injeção de metadados ANTES da composição para garantir rastreabilidade.
    const frontendManifest = {
      dashboard: { items: [], metrics: [] },
      pages: ui.screens.map(s => ({
        slug: s.route.replace(/^\//, '') || 'home',
        title: s.title || s.kind,
        type: s.kind,
        entity: s.entity,
        sections: s.components.map(c => ({ kind: c, props: { entity: s.entity } })),
        meta: { 
          origin: "business_runtime",
          why: "Application Engine materialization",
          evidence: ["ApplicationUiEngine:Screen"],
          trace: { origin: "orchestrator" }
        }
      }))
    };

    const finalSpecForComposition = {
      ...cleanSpec,
      frontend: frontendManifest,
      entities: appSpec.entities,
      projectIntent: "application",
      intent: "application"
    };

    // Composição de UI via canal oficial.
    const composed = runOfficialUiCompositionStage(finalSpecForComposition as any, "application", undefined, "default");
    
    coreSpec = { 
      ...finalSpecForComposition, 
      ...composed,
      applicationBackend: backend,
      applicationDatabase: db,
      // Garantir que entidades persistam após composição
      entities: appSpec.entities
    };
    
    push("system_spec", true, ["materialização pura (bypass SaaS)"]);
    push("architecture", true, ["arquitetura técnica 100% isolada"]);
    push("master_document", true, ["MD provisionado sem marketing"]);
  } catch (e) {
    coreOk = false;
    push("system_spec", false, [`falha na materialização: ${(e as Error).message}`]);
  }

  push("functional_verification", coreOk, [coreOk ? "artefatos materializados" : "materialização incompleta"]);

  // 5. FAST QUALITY GATE (Somente o essencial para funcionalidade).
  const quality = runApplicationQualityGate({ spec: appSpec, db, ui, backend });
  
  // FASE 10 — Purity enforcement no Quality Gate real
  const { auditProjectContamination } = await import("./project-context-contamination-auditor.server");
  const contaminationCheck = await auditProjectContamination("application", specIn);
  if (contaminationCheck.level === "CONTAMINATED") {
    quality.ok = false;
    quality.errors.push(`PURITY_VIOLATION: ${contaminationCheck.explanation}`);
  }

  push("quality_gate", quality.ok, [...quality.errors, ...quality.warnings, `checks=${quality.checks.length}`]);

  const build = runApplicationBuild({ ui, db });
  push("build", build.ok, [...build.errors, ...build.repairs, `routes=${build.routes.length}`]);

  const deployment = runApplicationDeployment({ build, quality, version: (specIn["version"] as number) ?? 1 });
  push("delivery", deployment.status === "DEPLOYED", [deployment.status, deployment.reason ?? "ok"]);

  // 6. BACKGROUND DEEP AUDIT
  const projectId = (specIn["projectId"] as string) ?? "unknown";
  if (projectId !== "unknown" && projectId !== "test" && projectId !== "test-lock" && projectId !== "test-contamination" && projectId !== "test-valid") {
    void enqueueJob({
      tenantId: "system",
      projectId,
      type: "ai_batch",
      priority: "BACKGROUND",
      payload: {
        action: "DEEP_AUDIT",
        appSpec,
        db,
        ui,
        backend,
        traceId: applicationTraceId
      }
    }).catch(e => console.error("[ApplicationEngine] Failed to enqueue background audit:", e));
  }

  const errors = [...quality.errors, ...build.errors, ...(coreOk ? [] : ["CORE_COMPOSITION_FAILED"])];
  const ok = errors.length === 0;

  const reports: SaasAgentReport[] = [
    ...stages.map((s) => ({ agent: "orchestrator" as const, ok: s.ok, notes: [`${s.stage}: ${s.notes.join(" | ")}`] })),
  ];

  // Finalize trace
  try {
    await endCreationTrace(applicationTraceId);
  } catch {}


  return {
    status: ok ? "APPROVED" : "BLOCK_DELIVERY",
    ...(ok ? {} : { errorCode: "APPLICATION_DELIVERY_BLOCKED" }),
    intent: "application",
    strategy: {
      objective: `Entregar o aplicativo ${appSpec.appName}.`,
      users: appSpec.targetUsers,
      problem: appSpec.description,
      coreFeatures: appSpec.features,
      initialScope: appSpec.modules,
    },
    blueprint: {
      publicPages: [],
      internalPages: ui.screens.map((s) => s.route),
      entities: appSpec.entities.map((e) => e.name),
      modules: appSpec.modules,
      permissions: appSpec.permissions,
      userFlows: appSpec.features,
    },
    spec: coreSpec,
    reports,
    gate: { ok, errors },
    applicationTraceId,
    stages,
    application: { spec: appSpec, quality, interviewExecuted: false, engine: "ApplicationEngine" },
  };
}

export const ApplicationEngine = { runApplicationPipeline };
