/**
 * NEXORA — Autonomous Builder / Orchestrator Brain (Etapa 12 - Time Aware).
 *
 * Coordena todos os cérebros da Nexora em uma única equipe autônoma.
 * Instrumentado com Performance Intelligence (Fase 2).
 */
import { runSaasPipeline, type SaasAgentReport, type SaasPipelineOutcome } from "./saas-pipeline.server";
import { assertNoSyntheticRecords } from "./zero-fake-data-gate.server";
import { getTemporalContext } from "./time-awareness.functions";
import { startTrace, recordStep, endTrace } from "./performance-intelligence.server";



export type BrainStage =
  | "interview"
  | "master_document"
  | "parser"
  | "architect"
  | "smart_module"
  | "business_rules"
  | "business_rules_execution"
  | "database"
  | "backend"
  | "frontend"
  | "ux"
  | "landing"
  | "copywriter"
  | "ai_orchestration"
  | "enterprise_quality"
  | "originality"
  | "role_experience"
  | "master_compliance"
  | "auto_repair"
  | "reaudit"
  | "delivery";

export type BrainMessage = {
  stage: BrainStage;
  ok: boolean;
  input: string;
  decisions: string[];
  artifacts: string[];
  dependencies: BrainStage[];
  alerts: string[];
};

export type MasterComplianceCheck = {
  key:
    | "modules_complete"
    | "database_ready"
    | "backend_ready"
    | "frontend_ready"
    | "ai_configured"
    | "security_ok"
    | "originality_ok"
    | "master_document_respected"
    | "zero_fake_data"
    | "artifact_materialization"
    | "saas_deployment_readiness"
    | "production_runtime_authority"
    | "database_single_source"
    | "role_experience_ok"
    | "business_runtime_authority"
    | "business_runtime_factory"
    | "business_runtime_consumers"
    | "business_runtime_trace"
    | "runtime_cache_invalidation"
    | "runtime_cache_consistency"
    | "adapter_authority"
    | "rollback_authority"
    | "api_route_runtime_authority"
    | "tenant_isolation"
    | "tenant_provisioning"
    | "saas_user_identity"
    | "saas_production_readiness"
    | "production_ready";
  label: string;
  ok: boolean;
  reason?: string;
};

export type OrchestratorReport = {
  status: "APPROVED" | "BLOCKED";
  errorCode?: string;
  communication: BrainMessage[];
  compliance: MasterComplianceCheck[];
  outcome: SaasPipelineOutcome;
  temporal?: any;
};


// Mapa: agente do pipeline → estágio do orchestrator.
const AGENT_TO_STAGE: Record<string, BrainStage> = {
  orchestrator: "interview",
  master_document_gate: "master_document",
  classifier: "parser",
  architect: "architect",
  feature_engine: "smart_module",
  business_rules: "business_rules",
  business_rules_execution: "business_rules_execution",
  database_engine: "database",
  database_single_source_gate: "database",
  frontend_single_source_gate: "frontend",
  business_runtime_authority: "master_compliance",
  business_runtime_factory: "master_compliance",
  business_runtime_consumers: "master_compliance",
  business_runtime_trace: "master_compliance",
  runtime_cache_invalidation: "master_compliance",
  runtime_cache_consistency: "master_compliance",
  adapter_authority: "master_compliance",
  rollback_authority: "master_compliance",
  api_route_runtime_authority: "master_compliance",
  tenant_isolation: "master_compliance",
  tenant_provisioning: "master_compliance",
  saas_user_identity: "master_compliance",
  saas_production_readiness: "master_compliance",
  backend: "backend",
  frontend_engine: "frontend",
  frontend: "ux",
  frontend_validation: "ux",
  product_blueprint: "landing",
  niche_knowledge: "copywriter",
  strategy: "copywriter",
  ai_orchestration: "ai_orchestration",
  enterprise_quality: "enterprise_quality",
  originality: "originality",
  quality_gate: "master_compliance",
  database: "database",
  integration: "backend",
  dashboard: "ux",
  role_experience: "role_experience",
  runtime_testing: "reaudit",
};

const STAGE_DEPS: Record<BrainStage, BrainStage[]> = {
  interview: [],
  master_document: ["interview"],
  parser: ["master_document"],
  architect: ["parser"],
  smart_module: ["architect"],
  business_rules: ["smart_module"],
  business_rules_execution: ["business_rules"],
  database: ["business_rules_execution"],
  backend: ["database"],
  frontend: ["backend"],
  ux: ["frontend"],
  landing: ["ux"],
  copywriter: ["landing"],
  ai_orchestration: ["copywriter"],
  enterprise_quality: ["ai_orchestration"],
  originality: ["enterprise_quality"],
  role_experience: ["originality"],
  master_compliance: ["role_experience"],
  auto_repair: ["master_compliance"],
  reaudit: ["auto_repair"],
  delivery: ["reaudit"],
};

function toMessage(r: SaasAgentReport): BrainMessage {
  const stage = AGENT_TO_STAGE[r.agent] ?? "delivery";
  const meta = (r.meta ?? {}) as Record<string, unknown>;
  const artifacts: string[] = [];
  for (const k of Object.keys(meta)) artifacts.push(k);
  return {
    stage,
    ok: r.ok,
    input: `agent=${r.agent}`,
    decisions: r.notes.slice(0, 6),
    artifacts,
    dependencies: STAGE_DEPS[stage] ?? [],
    alerts: r.ok ? [] : r.notes.filter((n) => /fail|erro|block|missing|skip/i.test(n)).slice(0, 4),
  };
}

function evaluateCompliance(outcome: SaasPipelineOutcome): MasterComplianceCheck[] {
  const spec = outcome.spec as Record<string, unknown>;
  const md = (spec as { masterDocument?: unknown }).masterDocument;
  const arch = (spec as { architecture?: { modules?: unknown[] } }).architecture;
  const features = (spec as { featureEngine?: { modules?: unknown[] } }).featureEngine;
  const db = (spec as { database?: { tables?: unknown[] } }).database;
  const fe = (spec as { frontend?: { screens?: unknown[] } }).frontend;
  const ai = (spec as { ai?: { agents?: unknown[]; qualityGate?: { ok?: boolean } } }).ai;
  const quality = (spec as { quality?: { ok?: boolean; byCategory?: { security?: { score?: number } } } }).quality;
  const originality = outcome.reports.find((r) => r.agent === "originality");
  const originalityMeta = originality?.meta as { originality?: { rebuildTargets?: string[] } } | undefined;

  const modulesOk = Array.isArray(features?.modules) && (features!.modules as unknown[]).length > 0;
  const dbOk = Array.isArray(db?.tables) && (db!.tables as unknown[]).length > 0;
  const backendOk = Array.isArray(arch?.modules) && (arch!.modules as unknown[]).length > 0;
  const frontendOk = Array.isArray(fe?.screens) && (fe!.screens as unknown[]).length > 0;
  const aiOk = Array.isArray(ai?.agents) && (ai!.agents as unknown[]).length > 0 && ai!.qualityGate?.ok !== false;
  const securityOk = (quality?.byCategory?.security?.score ?? 0) >= 90 && quality?.ok !== false;
  const originalityOk = !originalityMeta?.originality?.rebuildTargets?.length;
  const mdOk = !!md;
  const fakeData = assertNoSyntheticRecords(outcome.spec);
  const zeroFakeOk = fakeData.status === "PASS";
  const roleExpReports = outcome.reports.filter((r) => r.agent === "role_experience");
  const roleExpBuild = roleExpReports.find((r) => (r.meta as { audit?: unknown } | undefined)?.audit);
  const roleExpRender = roleExpReports.find((r) => (r.meta as { renderAudit?: unknown } | undefined)?.renderAudit);
  const roleExpBuildOk = roleExpBuild ? roleExpBuild.ok && (roleExpBuild.meta as { audit?: { ok?: boolean } } | undefined)?.audit?.ok !== false : false;
  const renderMeta = roleExpRender?.meta as { renderAudit?: { ok?: boolean; legacy?: boolean } } | undefined;
  // Projetos sem perfis declarados (legacy) não reprovam: o pipeline segue APPROVED.
  const roleExpRenderOk = roleExpRender
    ? renderMeta?.renderAudit?.legacy === true || (roleExpRender.ok && renderMeta?.renderAudit?.ok !== false)
    : false;
  const roleExpOk = roleExpBuildOk && roleExpRenderOk;
  const dbGate = (spec as { databaseSingleSourceGate?: { ok?: boolean; mode?: string; errors?: string[] } }).databaseSingleSourceGate;
  const dbSingleOk = dbGate ? dbGate.ok !== false : true;
  const authority = (spec as { businessRuntimeAuthority?: { ok?: boolean; findings?: Array<{ code: string; file: string }> } }).businessRuntimeAuthority;
  const authorityOk = authority ? authority.ok !== false : false;
  const factory = (spec as { businessRuntimeFactory?: { ok?: boolean; findings?: Array<{ code: string; file: string }> } }).businessRuntimeFactory;
  const factoryOk = factory ? factory.ok !== false : false;
  const consumers = (spec as { businessRuntimeConsumers?: { ok?: boolean; findings?: Array<{ code: string; file: string }> } }).businessRuntimeConsumers;
  const consumersOk = consumers ? consumers.ok !== false : false;
  const trace = (spec as { businessRuntimeTrace?: { ok?: boolean; findings?: Array<{ code: string; file: string }> } }).businessRuntimeTrace;
  const traceOk = trace ? trace.ok !== false : false;
  const cacheInv = (spec as { runtimeCacheInvalidation?: { ok?: boolean; findings?: Array<{ code: string; file: string }> } }).runtimeCacheInvalidation;
  const cacheInvOk = cacheInv ? cacheInv.ok !== false : false;
  const cacheCons = (spec as { runtimeCacheConsistency?: { ok?: boolean; findings?: Array<{ code: string; file: string }> } }).runtimeCacheConsistency;
  const cacheConsOk = cacheCons ? cacheCons.ok !== false : true;
  const adapterAuth = (spec as { adapterAuthority?: { ok?: boolean; findings?: Array<{ code: string; file: string }> } }).adapterAuthority;
  const adapterAuthOk = adapterAuth ? adapterAuth.ok !== false : true; // gate opcional em execução out-of-Vite
  const rollbackAuth = (spec as { rollbackAuthority?: { ok?: boolean; findings?: Array<{ code: string; file: string }> } }).rollbackAuthority;
  const rollbackAuthOk = rollbackAuth ? rollbackAuth.ok !== false : true;
  const apiRouteAuth = (spec as { apiRouteRuntimeAuthority?: { ok?: boolean; findings?: Array<{ code: string; file: string }> } }).apiRouteRuntimeAuthority;
  const apiRouteAuthOk = apiRouteAuth ? apiRouteAuth.ok !== false : true;
  const tenantIso = (spec as { tenantIsolation?: { ok?: boolean; findings?: Array<{ code: string; file: string; evidence: string }> } }).tenantIsolation;
  const tenantIsoOk = tenantIso ? tenantIso.ok !== false : true;
  const tenantProv = (spec as { tenantProvisioningAudit?: { ok?: boolean; findings?: Array<{ code: string; file: string; evidence: string }> } }).tenantProvisioningAudit;
  const tenantProvOk = tenantProv ? tenantProv.ok !== false : false;
  const saasIdentity = (spec as { saasUserIdentityAudit?: { ok?: boolean; findings?: Array<{ code: string; file: string; evidence: string }> } }).saasUserIdentityAudit;
  const saasIdentityOk = saasIdentity ? saasIdentity.ok !== false : false;
  const prodReadiness = (spec as { productionReadiness?: { ok?: boolean; findings?: Array<{ code: string; file: string; evidence: string }> } }).productionReadiness;
  const prodReadinessOk = prodReadiness ? prodReadiness.ok !== false : false;
  // C4 — Artifact Materialization Gate
  const materialization = (spec as { materialization?: { gate?: { ok?: boolean; findings?: Array<{ code: string; table?: string; detail: string }> } } }).materialization;
  const materializationOk = materialization?.gate ? materialization.gate.ok !== false : true;
  // C5 — Deployment Readiness Gate
  const deployReadiness = (spec as { deploymentReadiness?: { ok?: boolean; findings?: Array<{ code: string; detail: string }> } }).deploymentReadiness;
  const deployReadyOk = deployReadiness ? deployReadiness.ok !== false : false;
  // C6 — Production Runtime Authority Gate
  const prodRuntimeAuth = (spec as { productionRuntimeAuthority?: { ok?: boolean; findings?: Array<{ code: string; detail: string }> } }).productionRuntimeAuthority;
  const prodRuntimeAuthOk = prodRuntimeAuth ? prodRuntimeAuth.ok !== false : false;
  const productionOk = outcome.status === "APPROVED" && saasIdentityOk && zeroFakeOk && roleExpOk && dbSingleOk && authorityOk && factoryOk && consumersOk && traceOk && cacheInvOk && cacheConsOk && adapterAuthOk && rollbackAuthOk && apiRouteAuthOk && tenantIsoOk && tenantProvOk && saasIdentityOk && prodReadinessOk && materializationOk && deployReadyOk && prodRuntimeAuthOk;



  return [
    { key: "modules_complete", label: "Todos módulos completos", ok: modulesOk, reason: modulesOk ? undefined : "feature_engine vazio" },
    { key: "database_ready", label: "Banco funcional", ok: dbOk, reason: dbOk ? undefined : "database manifest ausente" },
    { key: "backend_ready", label: "Backend funcional", ok: backendOk, reason: backendOk ? undefined : "architecture sem módulos" },
    { key: "frontend_ready", label: "Frontend funcional", ok: frontendOk, reason: frontendOk ? undefined : "frontend manifest sem telas" },
    { key: "ai_configured", label: "IA configurada", ok: aiOk, reason: aiOk ? undefined : "ai orchestration ausente" },
    { key: "security_ok", label: "Segurança aprovada", ok: securityOk, reason: securityOk ? undefined : "quality gate reprovado" },
    { key: "originality_ok", label: "Originalidade validada", ok: originalityOk, reason: originalityOk ? undefined : "similaridade acima do limite" },
    { key: "master_document_respected", label: "Documento Mestre 100% respeitado", ok: mdOk, reason: mdOk ? undefined : "MD ausente" },
    { key: "zero_fake_data", label: "Zero Fake Data Gate", ok: zeroFakeOk, reason: zeroFakeOk ? undefined : `${fakeData.message} (${fakeData.violations.slice(0, 3).map((v) => v.path).join(", ")})` },
    { key: "database_single_source", label: "Database projetado a partir de ExecutableRule[]", ok: dbSingleOk, reason: dbSingleOk ? undefined : (dbGate?.errors?.slice(0, 2).join(" | ") ?? "database_single_source_gate reprovado") },
    { key: "role_experience_ok", label: "Experiência por perfil (RoleExperienceManifest)", ok: roleExpOk, reason: roleExpOk ? undefined : "RoleExperienceManifest ausente ou reprovado" },
    { key: "business_runtime_authority", label: "Business Runtime Engine = autoridade única", ok: authorityOk, reason: authorityOk ? undefined : (authority?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "business_runtime_authority_gate reprovado") },
    { key: "business_runtime_factory", label: "Runtime carregado por Factory com ExecutableRule[] reais", ok: factoryOk, reason: factoryOk ? undefined : (factory?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "business_runtime_factory_gate reprovado") },
    { key: "business_runtime_consumers", label: "Consumidores 100% via Business Runtime", ok: consumersOk, reason: consumersOk ? undefined : (consumers?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "business_runtime_consumers_gate reprovado") },
    { key: "business_runtime_trace", label: "Runtime Trace Authority (rastreabilidade total)", ok: traceOk, reason: traceOk ? undefined : (trace?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "business_runtime_trace_gate reprovado") },
    { key: "runtime_cache_invalidation", label: "Runtime Cache Invalidation Authority", ok: cacheInvOk, reason: cacheInvOk ? undefined : (cacheInv?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "runtime_cache_invalidation_gate reprovado") },
    { key: "runtime_cache_consistency", label: "Runtime Cache Consistency (B7.2)", ok: cacheConsOk, reason: cacheConsOk ? undefined : (cacheCons?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "runtime_cache_consistency_gate reprovado") },
    { key: "adapter_authority", label: "Adapter Authority Enforcement (B6.2)", ok: adapterAuthOk, reason: adapterAuthOk ? undefined : (adapterAuth?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "adapter_authority_gate reprovado") },
    { key: "rollback_authority", label: "Rollback & Compensation Authority (B6.3)", ok: rollbackAuthOk, reason: rollbackAuthOk ? undefined : (rollbackAuth?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "rollback_authority_gate reprovado") },
    { key: "api_route_runtime_authority", label: "API Route / Worker Runtime Authority (B6.4)", ok: apiRouteAuthOk, reason: apiRouteAuthOk ? undefined : (apiRouteAuth?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "api_route_runtime_authority_gate reprovado") },
    { key: "tenant_isolation", label: "Multi-Tenant Isolation (C1)", ok: tenantIsoOk, reason: tenantIsoOk ? undefined : (tenantIso?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "tenant_isolation_gate reprovado") },
    { key: "tenant_provisioning", label: "Tenant provisionado (C1.1)", ok: tenantProvOk, reason: tenantProvOk ? undefined : (tenantProv?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "tenant_provisioning_gate reprovado: organização/owner/membership ausentes") },
    { key: "saas_user_identity", label: "SaaS User Identity Isolation (C1.3)", ok: saasIdentityOk, reason: saasIdentityOk ? undefined : (saasIdentity?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "saas_user_identity_gate reprovado") },
    { key: "saas_deployment_readiness", label: "Deployment Readiness (C5)", ok: deployReadyOk, reason: deployReadyOk ? undefined : (deployReadiness?.findings?.slice(0, 3).map((f) => f.code).join(" | ") ?? "saas_deployment_readiness_gate ausente") },
    { key: "production_runtime_authority", label: "Production Runtime Authority (C6)", ok: prodRuntimeAuthOk, reason: prodRuntimeAuthOk ? undefined : (prodRuntimeAuth?.findings?.slice(0, 3).map((f) => f.code).join(" | ") ?? "production_runtime_authority_gate ausente") },
    { key: "artifact_materialization", label: "Materialização física do SaaS (C4)", ok: materializationOk, reason: materializationOk ? undefined : (materialization?.gate?.findings?.slice(0, 3).map((f) => `${f.code}${f.table ? `@${f.table}` : ""}`).join(" | ") ?? "artifact_materialization_gate reprovado") },
    { key: "saas_production_readiness", label: "SaaS Production Operations (C2)", ok: prodReadinessOk, reason: prodReadinessOk ? undefined : (prodReadiness?.findings?.slice(0, 3).map((f) => `${f.code}@${f.file}`).join(" | ") ?? "saas_production_readiness_gate reprovado") },
    { key: "production_ready", label: "Pronto para produção", ok: productionOk, reason: productionOk ? undefined : (outcome.errorCode ?? (!zeroFakeOk ? fakeData.message : !dbSingleOk ? "database_single_source violado" : !authorityOk ? "business_runtime_authority violado" : !factoryOk ? "business_runtime_factory violado" : !consumersOk ? "business_runtime_consumers violado" : !traceOk ? "business_runtime_trace violado" : !cacheInvOk ? "runtime_cache_invalidation violado" : !cacheConsOk ? "runtime_cache_consistency violado" : !adapterAuthOk ? "adapter_authority violado" : !rollbackAuthOk ? "rollback_authority violado" : !apiRouteAuthOk ? "api_route_runtime_authority violado" : !tenantIsoOk ? "tenant_isolation violado" : !tenantProvOk ? "tenant_provisioning violado" : !saasIdentityOk ? "saas_user_identity violado" : !prodReadinessOk ? "saas_production_readiness violado" : !roleExpOk ? "role_experience reprovado" : "pipeline bloqueado")) },
  ];
}

/**
 * Executa o Autonomous Builder end-to-end.
 * Só retorna APPROVED quando o pipeline aprova E todos os 9 checks do
 * Master Compliance passam.
 */
export async function runNexoraAutonomousBuilder(
  prompt: string,
  initialSpec: unknown,
): Promise<OrchestratorReport> {
  const specIn = (initialSpec ?? {}) as Record<string, unknown>;
  const requestId = (specIn.requestId as string) || `orch_${Date.now()}`;
  startTrace(requestId);
  recordStep(requestId, "orchestrator_start");

  try {
    const outcome = await runSaasPipeline(prompt, specIn);
    recordStep(requestId, "pipeline_complete");

    const communication: BrainMessage[] = [
      {
        stage: "interview",
        ok: true,
        input: `prompt.len=${prompt.length}`,
        decisions: ["briefing recebido"],
        artifacts: ["masterDocument"],
        dependencies: [],
        alerts: [],
      },
      ...outcome.reports.map(toMessage),

  ];

  const compliance = evaluateCompliance(outcome);
  const complianceOk = compliance.every((c) => c.ok);

  communication.push({
    stage: "master_compliance",
    ok: complianceOk,
    input: `checks=${compliance.length}`,
    decisions: compliance.map((c) => `${c.ok ? "✅" : "❌"} ${c.label}`),
    artifacts: ["compliance-checklist"],
    dependencies: STAGE_DEPS.master_compliance,
    alerts: compliance.filter((c) => !c.ok).map((c) => `${c.key}: ${c.reason ?? "falha"}`),
  });

  const status: "APPROVED" | "BLOCKED" = outcome.status === "APPROVED" && complianceOk ? "APPROVED" : "BLOCKED";

  communication.push({
    stage: "delivery",
    ok: status === "APPROVED",
    input: `pipeline=${outcome.status} compliance=${complianceOk ? "pass" : "fail"}`,
    decisions: status === "APPROVED" ? ["Todos os cérebros aprovaram — liberado para entrega"] : ["Entrega bloqueada até correção"],
    artifacts: ["outcome.spec"],
    dependencies: STAGE_DEPS.delivery,
    alerts: status === "APPROVED" ? [] : [outcome.errorCode ?? "COMPLIANCE_FAILED"],
  });

  const temporalContext = await getTemporalContext();

    await endTrace(requestId);
    return {
      status,
      errorCode: status === "APPROVED" ? undefined : (outcome.errorCode ?? "MASTER_COMPLIANCE_FAILED"),
      communication,
      compliance,
      outcome,
      temporal: temporalContext,
    };
  } catch (e) {
    recordStep(requestId, "orchestrator_error", { error: (e as Error).message });
    await endTrace(requestId);
    throw e;
  }
}

export const OrchestratorBrain = { runNexoraAutonomousBuilder };


export const NexoraAutonomousBuilder = { run: runNexoraAutonomousBuilder };

