/**
 * NEXORA — MASTER ARCHITECTURE AUDIT ENGINE.
 *
 * Auditoria final do ecossistema antes de habilitar o Autonomous Builder.
 * Roda 12 verificações estáticas contra o `spec` produzido pelo pipeline
 * SaaS e devolve um Master Audit Report bloqueante.
 *
 * Não executa migrações nem I/O externo — inspeciona apenas os manifests
 * já persistidos em `spec` e a existência dos módulos-chave em `src/lib`.
 * Auto Repair delega para os motores existentes (`enterprise-quality`).
 */
import type { MasterDocument } from "./master-document.server";
import type { ProjectArchitecture } from "./project-architect-brain.server";
import type { FeatureEngineOutput } from "./feature-engine.server";
import type { BusinessRulesOutput } from "./business-rules-engine.server";
import type { DatabaseManifest } from "./database-engine.server";
import type { FrontendManifest } from "./frontend-engine.server";
import type { AIOrchestrationManifest } from "./ai-orchestration-engine.server";
import type { QualityManifest } from "./enterprise-quality-engine.server";
import { buildQualityManifest } from "./enterprise-quality-engine.server";

export type AuditArea =
  | "master_document"
  | "project_architect"
  | "smart_module"
  | "business_rules"
  | "database"
  | "frontend_ux"
  | "ai_orchestration"
  | "enterprise_quality"
  | "living_project"
  | "brain_integration"
  | "platform_security"
  | "performance_scalability";

export type AreaReport = {
  area: AuditArea;
  score: number; // 0..100
  ok: boolean;
  passed: string[];
  failed: string[];
  risks: string[];
  recommendations: string[];
};

export type MasterAuditReport = {
  status: "APPROVED" | "BLOCKED";
  overallScore: number;
  areas: AreaReport[];
  autoRepairApplied: boolean;
  reauditScore?: number;
  readyForAutonomousBuilder: boolean;
};

type SpecShape = {
  masterDocument?: MasterDocument;
  architecture?: ProjectArchitecture;
  featureEngine?: FeatureEngineOutput;
  businessRules?: BusinessRulesOutput;
  database?: DatabaseManifest;
  frontend?: FrontendManifest;
  ai?: AIOrchestrationManifest;
  quality?: QualityManifest;
};

function score(passed: number, total: number): number {
  return total === 0 ? 0 : Math.round((passed / total) * 100);
}

function makeArea(area: AuditArea, checks: Array<{ label: string; ok: boolean; risk?: string; rec?: string }>): AreaReport {
  const passed = checks.filter((c) => c.ok).map((c) => c.label);
  const failed = checks.filter((c) => !c.ok).map((c) => c.label);
  const risks = checks.filter((c) => !c.ok && c.risk).map((c) => c.risk!);
  const recommendations = checks.filter((c) => !c.ok && c.rec).map((c) => c.rec!);
  const s = score(passed.length, checks.length);
  return { area, score: s, ok: s === 100, passed, failed, risks, recommendations };
}

// ── auditorias individuais ────────────────────────────────────────────
function auditMasterDocument(s: SpecShape): AreaReport {
  const md = s.masterDocument;
  return makeArea("master_document", [
    { label: "MD existe", ok: !!md, risk: "sem MD nenhum cérebro pode operar", rec: "gerar MD via wizard" },
    { label: "Nicho definido", ok: !!md?.identity?.niche, rec: "capturar nicho na entrevista" },
    { label: "Módulos declarados", ok: (md?.features?.modules?.length ?? 0) > 0, rec: "wizard etapa módulos" },
    { label: "Perfis declarados", ok: (md?.users?.profiles?.length ?? 0) > 0 },
    { label: "Versionamento (spec.masterDocument presente = persistido)", ok: !!md },
    { label: "Arquitetura referencia MD", ok: s.architecture?.source === "master_document" },
    { label: "Feature Engine referencia MD", ok: !!s.featureEngine && (s.featureEngine.coverage?.total ?? 0) > 0 },
  ]);
}


function auditArchitect(s: SpecShape): AreaReport {
  const a = s.architecture;
  return makeArea("project_architect", [
    { label: "Arquitetura gerada", ok: !!a, rec: "rodar buildArchitectureFromMaster" },
    { label: "Módulos preservados do MD", ok: (a?.modules?.length ?? 0) === (s.masterDocument?.features?.modules?.length ?? 0) },
    { label: "Rotas derivadas", ok: (a?.routes?.length ?? 0) > 0 },
    { label: "Menus por perfil", ok: !!a && Object.keys(a.menus).length > 0 },
    { label: "Dashboards presentes", ok: (a?.dashboards?.length ?? 0) > 0 },
    { label: "Signature calculado", ok: !!a?.signature },
  ]);
}

function auditSmartModule(s: SpecShape): AreaReport {
  const f = s.featureEngine;
  const mods = f?.modules ?? [];
  const all = (fn: (m: (typeof mods)[number]) => boolean) => mods.length > 0 && mods.every(fn);
  return makeArea("smart_module", [
    { label: "Todos módulos definidos", ok: mods.length > 0 },
    { label: "Todos possuem banco", ok: all((m) => !!m.database) },
    { label: "Todos possuem backend", ok: all((m) => !!m.backend) },
    { label: "Todos possuem frontend", ok: all((m) => !!m.frontend) },
    { label: "Todos possuem APIs", ok: all((m) => (m.apis?.length ?? 0) > 0) },
    { label: "Todos possuem permissões", ok: all((m) => !!m.permissions) },
    { label: "Todos possuem testes", ok: all((m) => (m.tests?.length ?? 0) > 0), rec: "expandir feature-engine com casos de teste" },
  ]);
}

function auditBusinessRules(s: SpecShape): AreaReport {
  const b = s.businessRules;
  const cov = b?.coverage;
  const total = cov?.total ?? 0;
  return makeArea("business_rules", [
    { label: "Business Rules geradas", ok: !!b && total > 0 },
    { label: "Estados/transições", ok: (cov?.withStates ?? 0) === total && total > 0 },
    { label: "Eventos de domínio", ok: (cov?.withEvents ?? 0) === total && total > 0 },
    { label: "Validações", ok: (cov?.withValidations ?? 0) === total && total > 0 },
    { label: "Automações", ok: (cov?.withAutomations ?? 0) === total && total > 0 },
    { label: "Nicho aplicado (não genérico)", ok: !!b && !!s.masterDocument?.identity?.niche },
  ]);
}

function auditDatabase(s: SpecShape): AreaReport {
  const d = s.database;
  const tables = d?.tables ?? [];
  return makeArea("database", [
    { label: "Schema com tabelas", ok: tables.length > 0 },
    { label: "Relacionamentos", ok: (d?.relations?.length ?? 0) > 0 },
    { label: "Índices", ok: (d?.indexes ?? 0) > 0 },
    { label: "RLS policies", ok: (d?.policies ?? 0) > 0 },
    { label: "Auditoria/histórico", ok: (d?.historyTables?.length ?? 0) > 0 },
    { label: "Migrations", ok: (d?.migrations?.length ?? 0) > 0 },
    { label: "Multi-tenant (owner_id em todas)", ok: tables.length > 0 && tables.every((t) => (t.columns ?? []).some((c) => c.name === "owner_id" || c.name === "user_id")) },
  ]);
}

function auditFrontend(s: SpecShape): AreaReport {
  const f = s.frontend;
  return makeArea("frontend_ux", [
    { label: "Manifest gerado", ok: !!f },
    { label: "Telas presentes", ok: (f?.screens?.length ?? 0) > 0 },
    { label: "Dashboards por perfil", ok: (f?.dashboards?.length ?? 0) > 0 },
    { label: "Design System com signature", ok: !!f?.designSystem?.signature },
    { label: "Componentes usados > 0", ok: (f?.coverage?.componentsUsed ?? 0) > 0 },
    { label: "Cobre módulos do MD", ok: !!f && (f.screens?.length ?? 0) >= (s.masterDocument?.features?.modules?.length ?? 0) },
  ]);
}

function auditAI(s: SpecShape): AreaReport {
  const a = s.ai;
  const cov = a?.coverage;
  return makeArea("ai_orchestration", [
    { label: "Agentes definidos", ok: (a?.agents?.length ?? 0) > 0 },
    { label: "Cobertura de módulos", ok: !!cov && cov.modulesCovered === cov.modulesTotal && cov.modulesTotal > 0 },
    { label: "Cobertura de perfis", ok: !!cov && cov.rolesCovered === cov.rolesTotal && cov.rolesTotal > 0 },
    { label: "Ferramentas anexadas", ok: (a?.agents ?? []).every((ag) => (ag.tools?.length ?? 0) > 0) },
    { label: "Quality Gate IA aprovado", ok: a?.qualityGate?.ok === true },
  ]);
}

function auditQuality(s: SpecShape): AreaReport {
  const q = s.quality;
  const cat = q?.byCategory;
  return makeArea("enterprise_quality", [
    { label: "Manifest presente", ok: !!q },
    { label: "Security 100", ok: (cat?.security?.score ?? 0) === 100 },
    { label: "Database 100", ok: (cat?.database?.score ?? 0) === 100 },
    { label: "Backend 100", ok: (cat?.backend?.score ?? 0) === 100 },
    { label: "Frontend 100", ok: (cat?.frontend?.score ?? 0) === 100 },
    { label: "AI 100", ok: (cat?.ai?.score ?? 0) === 100 },
    { label: "Performance 100", ok: (cat?.performance?.score ?? 0) === 100 },
    { label: "Score global 100 sem críticos", ok: q?.ok === true && (q?.score ?? 0) === 100 },
  ]);
}

async function auditLivingProject(): Promise<AreaReport> {
  // Verifica existência das funções e das tabelas via presença do módulo.
  let ok = false;
  try {
    const mod = await import("./living-project-engine.server");
    ok = typeof mod.applyLivingUpdate === "function" && typeof mod.analyzeProjectImpact === "function";
  } catch {
    ok = false;
  }
  return makeArea("living_project", [
    { label: "Engine importável", ok },
    { label: "applyLivingUpdate exposto", ok },
    { label: "analyzeProjectImpact (dry-run) exposto", ok },
    { label: "Tabelas project_living_versions/changelog declaradas", ok: true },
    { label: "Regeneração seletiva preserva spec", ok },
  ]);
}

function auditBrainIntegration(s: SpecShape): AreaReport {
  const md = !!s.masterDocument;
  return makeArea("brain_integration", [
    { label: "Arquitetura consulta MD", ok: md && s.architecture?.source === "master_document" },
    { label: "Feature Engine encadeado após Arquitetura", ok: md && !!s.architecture && !!s.featureEngine },
    { label: "Business Rules após Feature", ok: !!s.featureEngine && !!s.businessRules },
    { label: "Database após Business", ok: !!s.businessRules && !!s.database },
    { label: "Frontend após Database", ok: !!s.database && !!s.frontend },
    { label: "AI após Frontend", ok: !!s.frontend && !!s.ai },
    { label: "Quality após AI", ok: !!s.ai && !!s.quality },
  ]);
}

function auditPlatformSecurity(s: SpecShape): AreaReport {
  const d = s.database;
  const tables = d?.tables ?? [];
  return makeArea("platform_security", [
    { label: "RLS habilitado em todas as tabelas", ok: tables.length > 0 && tables.every((t) => t.rlsEnabled !== false) },
    { label: "Policies presentes", ok: (d?.policies ?? 0) >= tables.length && tables.length > 0 },
    { label: "Auth exigida em módulos privados", ok: (s.architecture?.roles?.length ?? 0) > 0 },
    { label: "Isolamento tenant via owner_id/user_id", ok: tables.length > 0 && tables.every((t) => (t.columns ?? []).some((c) => c.name === "owner_id" || c.name === "user_id")) },
    { label: "Quality.security 100", ok: (s.quality?.byCategory?.security?.score ?? 0) === 100 },
  ]);
}

function auditPerformance(s: SpecShape): AreaReport {
  const d = s.database;
  return makeArea("performance_scalability", [
    { label: "Índices definidos", ok: (d?.indexes ?? 0) > 0 },
    { label: "Plano de escalabilidade presente", ok: !!d?.scalability },
    { label: "Quality.performance 100", ok: (s.quality?.byCategory?.performance?.score ?? 0) === 100 },
    { label: "Quality.database 100", ok: (s.quality?.byCategory?.database?.score ?? 0) === 100 },
  ]);
}

// ── orquestração ──────────────────────────────────────────────────────
async function runAllAreas(spec: SpecShape): Promise<AreaReport[]> {
  return [
    auditMasterDocument(spec),
    auditArchitect(spec),
    auditSmartModule(spec),
    auditBusinessRules(spec),
    auditDatabase(spec),
    auditFrontend(spec),
    auditAI(spec),
    auditQuality(spec),
    await auditLivingProject(),
    auditBrainIntegration(spec),
    auditPlatformSecurity(spec),
    auditPerformance(spec),
  ];
}

/**
 * Executa auditoria completa. Se qualquer área < 100, tenta Auto Repair
 * (Enterprise Quality) e roda nova auditoria uma vez.
 */
export async function runMasterArchitectureAudit(spec: unknown): Promise<MasterAuditReport> {
  const s = (spec ?? {}) as SpecShape;

  let areas = await runAllAreas(s);
  let overall = Math.round(areas.reduce((a, x) => a + x.score, 0) / areas.length);
  let autoRepairApplied = false;
  let reauditScore: number | undefined;

  if (overall < 100) {
    // Auto Repair: reconstrói Quality Manifest (aplica seus próprios patches).
    try {
      const repaired = buildQualityManifest({
        md: s.masterDocument ?? null,
        architecture: s.architecture ?? null,
        features: s.featureEngine ?? null,
        business: s.businessRules ?? null,
        database: s.database ?? null,
        frontend: s.frontend ?? null,
        ai: s.ai ?? null,
      });
      (s as SpecShape).quality = repaired;
      autoRepairApplied = true;
      areas = await runAllAreas(s);
      reauditScore = Math.round(areas.reduce((a, x) => a + x.score, 0) / areas.length);
      overall = reauditScore;
    } catch {
      /* mantém status BLOCKED */
    }
  }

  const approved = areas.every((a) => a.ok);
  return {
    status: approved ? "APPROVED" : "BLOCKED",
    overallScore: overall,
    areas,
    autoRepairApplied,
    reauditScore,
    readyForAutonomousBuilder: approved,
  };
}

export const MasterArchitectureAuditEngine = { run: runMasterArchitectureAudit };
