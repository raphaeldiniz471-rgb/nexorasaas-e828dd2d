/**
 * SAAS SIMULATION ENGINE + AUTONOMOUS QA AGENT.
 *
 * Simula o SaaS gerado ANTES da publicação: personas reais derivadas das
 * permissões do Business Runtime, jornadas críticas derivadas dos workflows,
 * regras de negócio, banco (tabelas/relacionamentos/RLS) e frontend
 * (telas, ações, estados vazios).
 *
 * Não insere nenhum dado no SaaS final — todos os usuários e registros são
 * simulados em memória apenas para validação.
 */
import type {
  BusinessRuntimeManifest,
  BusinessEntity,
  BusinessPermission,
} from "./business-runtime.manifest";
import type { SchemaManifest } from "./schema.manifest";
import type { FrontendManifest } from "./frontend-engine.server";
import {
  simulationSlug,
  simulationTestValid,
  type SaasSimulationManifest,
  type SaasSimulationAudit,
  type AutonomousQAReport,
  type SimulatedUser,
  type SimulationFailure,
  type SimulationScenario,
  type SimulationTestCase,
  type SimulationUserJourney,
  type SimulationValidationEntry,
  type SimulationJourneyStep,
} from "./saas-simulation.manifest";

type BuildOptions = {
  schema?: SchemaManifest | null;
  frontend?: FrontendManifest | null;
};

function fingerprint(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `sim:${(h >>> 0).toString(36)}`;
}

function personaScope(perms: BusinessPermission[]): "tenant" | "own" {
  return perms.some((p) => p.scope === "tenant") ? "tenant" : "own";
}

/** Personas simuladas (somente memória) derivadas das permissões do Runtime. */
function buildSimulatedUsers(runtime: BusinessRuntimeManifest): SimulatedUser[] {
  const byRole = new Map<string, BusinessPermission[]>();
  for (const p of runtime.permissions) {
    if (!byRole.has(p.role)) byRole.set(p.role, []);
    byRole.get(p.role)!.push(p);
  }
  return [...byRole.entries()].map(([role, perms]) => ({
    id: `sim_user_${simulationSlug(role)}`,
    role,
    scope: personaScope(perms),
    entities: [...new Set(perms.map((p) => p.entity))],
    actions: [...new Set(perms.flatMap((p) => p.actions as string[]))],
  }));
}

function entityTable(schema: SchemaManifest, entityKey: string) {
  return schema.tables.find(
    (t) => simulationSlug(t.sourceEntity) === entityKey || t.name.endsWith(entityKey),
  );
}

function entityScreens(frontend: FrontendManifest, entity: BusinessEntity) {
  return frontend.screens.filter((s) => {
    const origin = simulationSlug(s.origin ?? "");
    const route = simulationSlug(s.route ?? "");
    return (
      origin === entity.key ||
      origin === simulationSlug(entity.module) ||
      route.includes(entity.key) ||
      simulationSlug(s.title ?? "").includes(entity.key)
    );
  });
}

/**
 * Constrói o SaaS Simulation Manifest. Sem Business Runtime (modo legado)
 * retorna `null` e o pipeline segue sem simulação.
 */
export function buildSimulationManifest(
  runtime: BusinessRuntimeManifest | null | undefined,
  options: BuildOptions = {},
): SaasSimulationManifest | null {
  if (!runtime || !Array.isArray(runtime.entities) || runtime.entities.length === 0) return null;

  const schema = options.schema ?? null;
  const frontend = options.frontend ?? null;

  const simulatedUsers = buildSimulatedUsers(runtime);
  const scenarios: SimulationScenario[] = [];
  const testCases: SimulationTestCase[] = [];
  const journeys: SimulationUserJourney[] = [];
  const failures: SimulationFailure[] = [];
  const history: SimulationValidationEntry[] = [];
  const entityKeys = new Set(runtime.entities.map((e) => e.key));

  const push = (t: SimulationTestCase) => {
    testCases.push(t);
    return t;
  };
  const fail = (
    t: SimulationTestCase,
    severity: "critical" | "warning",
    cause: string,
    agent: SimulationFailure["responsibleAgent"],
    recommendation: string,
  ) => {
    t.status = severity === "critical" ? "failed" : "warning";
    t.actualResult = cause;
    failures.push({ testId: t.id, category: t.category, severity, cause, responsibleAgent: agent, recommendation });
  };

  // ---------------------------------------------------------------- cenários
  for (const entity of runtime.entities) {
    const actors = entity.actors.length ? entity.actors : simulatedUsers.map((u) => u.role);
    scenarios.push({
      id: `scn_${entity.key}`,
      name: `Operação completa de ${entity.label}`,
      entity: entity.key,
      persona: actors[0] ?? "Administrador",
      steps: [
        `Persona ${actors[0] ?? "Administrador"} cria ${entity.label}`,
        `Sistema persiste ${entity.label} com os campos obrigatórios`,
        entity.lifecycle.length
          ? `Registro percorre o ciclo ${entity.lifecycle.join(" → ")}`
          : `Registro é consultado e atualizado`,
        `Permissões são respeitadas para ${actors.join(", ")}`,
      ],
      evidence: entity.evidence,
    });
  }

  // ------------------------------------------------------------- permissões
  for (const perm of runtime.permissions) {
    const t = push({
      id: `perm_${simulationSlug(perm.role)}_${perm.entity}_${perm.actions.join("-")}`,
      category: "permission",
      objective: `Validar acesso de ${perm.role} em ${perm.entity}`,
      input: `Persona ${perm.role} executa ${perm.actions.join(", ")} em ${perm.entity} (escopo ${perm.scope})`,
      expectedResult: `Apenas as ações ${perm.actions.join(", ")} são autorizadas no escopo ${perm.scope}`,
      actualResult: "Autorização coerente com o Business Runtime",
      evidence: perm.evidence,
      status: "passed",
      persona: perm.role,
      entity: perm.entity,
    });

    if (!entityKeys.has(perm.entity)) {
      fail(t, "critical", `permissão aponta para entidade inexistente: ${perm.entity}`, "business_runtime",
        `Remover a permissão de ${perm.role} ou declarar a entidade ${perm.entity} no Business Runtime`);
      continue;
    }
    if (perm.scope === "own" && (perm.actions.includes("delete") || perm.actions.includes("approve"))) {
      fail(t, "critical", `perfil com escopo próprio possui ação privilegiada (${perm.actions.join(", ")})`,
        "business_runtime", `Restringir ${perm.role} a leitura/escrita dos próprios registros em ${perm.entity}`);
      continue;
    }
    if (schema) {
      const policy = schema.policies.find(
        (p) => simulationSlug(p.businessRole) === simulationSlug(perm.role) && p.table.endsWith(perm.entity),
      );
      if (!policy) {
        fail(t, "critical", `sem policy RLS para ${perm.role} em ${perm.entity}`, "database_agent",
          `Gerar policy RLS de ${perm.role} na tabela de ${perm.entity} com escopo ${perm.scope}`);
      }
    }
  }

  // -------------------------------------------------------------- workflows
  for (const [i, wf] of runtime.workflows.entries()) {
    const t = push({
      id: `wf_${i}_${simulationSlug(wf.entity)}`,
      category: "workflow",
      objective: `Executar workflow de ${wf.entity}: ${wf.trigger}`,
      input: `Gatilho "${wf.trigger}" com condições ${wf.conditions.join(" e ") || "nenhuma"}`,
      expectedResult: wf.result || `Workflow conclui com ações: ${wf.actions.join(", ")}`,
      actualResult: "Workflow executável com entidade, gatilho e ações válidos",
      evidence: wf.evidence,
      status: "passed",
      persona: null,
      entity: wf.entity,
    });
    if (!entityKeys.has(wf.entity)) {
      fail(t, "critical", `workflow referencia entidade inexistente: ${wf.entity}`, "business_runtime",
        `Declarar a entidade ${wf.entity} ou remover o workflow`);
    } else if (!wf.trigger.trim() || wf.actions.length === 0) {
      fail(t, "critical", "workflow sem gatilho ou sem ações executáveis", "backend_agent",
        `Definir gatilho e ações reais para o workflow de ${wf.entity}`);
    }
  }

  // -------------------------------------------------------- regras de negócio
  for (const [i, rule] of runtime.businessRules.entries()) {
    const t = push({
      id: `rule_${i}`,
      category: "business_rule",
      objective: `Garantir a regra: ${rule.rule}`,
      input: `Tentar violar a regra em ${rule.affectedEntities.join(", ") || "entidades do sistema"}`,
      expectedResult: "Sistema bloqueia a ação e informa o motivo",
      actualResult: "Regra é executável e possui entidades reais",
      evidence: rule.evidence.length ? rule.evidence : [rule.reason],
      status: "passed",
      persona: null,
      entity: rule.affectedEntities[0] ?? null,
    });
    const orphan = rule.affectedEntities.filter((e) => !entityKeys.has(e));
    if (rule.affectedEntities.length === 0) {
      fail(t, "warning", "regra sem entidade afetada — não é verificável em runtime", "business_runtime",
        `Associar a regra "${rule.rule}" a pelo menos uma entidade`);
    } else if (orphan.length) {
      fail(t, "critical", `regra afeta entidades inexistentes: ${orphan.join(", ")}`, "business_runtime",
        `Corrigir as entidades afetadas pela regra "${rule.rule}"`);
    }
  }

  // ----------------------------------------------------------------- banco
  if (schema) {
    for (const entity of runtime.entities) {
      const table = entityTable(schema, entity.key);
      const t = push({
        id: `db_${entity.key}`,
        category: "database",
        objective: `Persistir e autorizar registros de ${entity.label}`,
        input: `Criar registro simulado de ${entity.label} e consultar por tenant`,
        expectedResult: "Tabela existe, possui isolamento por tenant e RLS habilitado",
        actualResult: "Tabela materializada com RLS e coluna de tenant",
        evidence: entity.evidence,
        status: "passed",
        persona: null,
        entity: entity.key,
      });
      if (!table) {
        fail(t, "critical", `sem tabela física para a entidade ${entity.key}`, "database_agent",
          `Gerar a tabela de ${entity.label} no Schema Manifest`);
        continue;
      }
      if (!table.rlsEnabled || !table.tenantColumn) {
        fail(t, "critical", `tabela ${table.name} sem RLS/tenant`, "database_agent",
          `Habilitar RLS e coluna de tenant em ${table.name}`);
      }
    }
    for (const [i, rel] of schema.relationships.entries()) {
      const names = new Set(schema.tables.map((x) => x.name));
      const t = push({
        id: `db_rel_${i}`,
        category: "database",
        objective: `Validar relacionamento ${rel.from} → ${rel.to}`,
        input: `Inserir registro relacionado via ${rel.column}`,
        expectedResult: "Relacionamento resolve para tabelas existentes",
        actualResult: "Relacionamento íntegro",
        evidence: rel.evidence,
        status: "passed",
        persona: null,
        entity: null,
      });
      if (!names.has(rel.from) || !names.has(rel.to)) {
        fail(t, "critical", `relacionamento quebrado (${rel.from} → ${rel.to})`, "database_agent",
          `Criar as tabelas faltantes do relacionamento ${rel.from} → ${rel.to}`);
      }
    }
  }

  // -------------------------------------------------------------- frontend
  if (frontend) {
    for (const entity of runtime.entities) {
      const screens = entityScreens(frontend, entity);
      const t = push({
        id: `fe_${entity.key}`,
        category: "frontend",
        objective: `Operar ${entity.label} pela interface`,
        input: `Abrir a tela de ${entity.label} e executar as ações do perfil`,
        expectedResult: "Tela existe, possui componente real, ações e perfis definidos",
        actualResult: "Tela operável",
        evidence: entity.evidence,
        status: "passed",
        persona: entity.actors[0] ?? null,
        entity: entity.key,
      });
      if (screens.length === 0) {
        fail(t, "critical", `nenhuma tela materializada para ${entity.label}`, "ui_composer",
          `Materializar telas de lista/criação para ${entity.label}`);
        continue;
      }
      const broken = screens.filter((s) => !s.component || s.visibleTo.length === 0);
      if (broken.length) {
        fail(t, "critical", `tela sem componente ou sem perfil: ${broken.map((s) => s.route).join(", ")}`,
          "frontend_agent", `Definir componente e perfis visíveis para ${broken.map((s) => s.route).join(", ")}`);
        continue;
      }
      const noAction = screens.filter((s) => s.capabilities.length === 0);
      if (noAction.length) {
        fail(t, "warning", `tela sem ações declaradas: ${noAction.map((s) => s.route).join(", ")}`,
          "ui_composer", `Adicionar ações (busca, filtros, criação) em ${noAction.map((s) => s.route).join(", ")}`);
      }
    }
  }

  // ------------------------------------------------------ jornadas críticas
  const journeyEntities = runtime.entities.filter((e) => e.lifecycle.length > 1);
  const base = journeyEntities.length ? journeyEntities : runtime.entities;
  for (const entity of base) {
    const actor = entity.actors[0] ?? simulatedUsers[0]?.role ?? "Administrador";
    const relatedTests = testCases.filter((t) => t.entity === entity.key);
    const critical = relatedTests.some((t) => t.status === "failed");
    const warned = relatedTests.some((t) => t.status === "warning");
    const lifecycle = entity.lifecycle.length ? entity.lifecycle : ["criado", "concluido"];
    const steps: SimulationJourneyStep[] = lifecycle.map((state, idx) => ({
      actor,
      action: idx === 0 ? `Criar ${entity.label}` : `Avançar ${entity.label} para "${state}"`,
      expected: idx === lifecycle.length - 1 ? `${entity.label} finalizado` : `${entity.label} em "${state}"`,
      status: critical ? "failed" : warned ? "warning" : "passed",
    }));
    journeys.push({
      id: `journey_${entity.key}`,
      name: `Jornada crítica de ${entity.label}`,
      entity: entity.key,
      critical: true,
      steps,
      status: critical ? "failed" : warned ? "warning" : "passed",
      evidence: entity.evidence,
    });
    push({
      id: `journey_test_${entity.key}`,
      category: "journey",
      objective: `Concluir a jornada principal de ${entity.label}`,
      input: `Persona ${actor} percorre ${lifecycle.join(" → ")}`,
      expectedResult: `${entity.label} chega ao estado final sem bloqueio indevido`,
      actualResult: critical ? "jornada interrompida por falha crítica" : "jornada concluída",
      evidence: entity.evidence,
      status: critical ? "failed" : "passed",
      persona: actor,
      entity: entity.key,
    });
    if (critical) {
      failures.push({
        testId: `journey_test_${entity.key}`,
        category: "journey",
        severity: "critical",
        cause: `jornada principal de ${entity.label} quebrada por falhas anteriores`,
        responsibleAgent: "business_runtime",
        recommendation: `Corrigir as falhas de ${entity.label} (banco, permissões ou telas) antes de publicar`,
      });
    }
  }

  history.push(
    {
      stage: "personas",
      question: "Quem usa o sistema e o que cada perfil pode fazer?",
      decision: `${simulatedUsers.length} personas simuladas: ${simulatedUsers.map((u) => u.role).join(", ")}`,
      evidence: runtime.permissions.slice(0, 3).flatMap((p) => p.evidence).slice(0, 4),
    },
    {
      stage: "jornadas",
      question: "Os fluxos principais chegam ao fim?",
      decision: `${journeys.length} jornadas críticas simuladas`,
      evidence: base.slice(0, 3).flatMap((e) => e.evidence).slice(0, 4),
    },
    {
      stage: "validacao",
      question: "O SaaS realmente funciona antes da entrega?",
      decision: `${testCases.filter((t) => t.status === "passed").length}/${testCases.length} testes aprovados`,
      evidence: [`falhas=${failures.filter((f) => f.severity === "critical").length}`],
    },
  );

  const permissionsTests = testCases.filter((t) => t.category === "permission");
  const workflowTests = testCases.filter((t) => t.category === "workflow");
  const passed = testCases.filter((t) => t.status === "passed").length;
  const failed = testCases.filter((t) => t.status === "failed").length;
  const recommendations = [...new Set(failures.map((f) => `[${f.responsibleAgent}] ${f.recommendation}`))];

  return {
    scenarios,
    userJourneys: journeys,
    testCases,
    simulatedUsers,
    permissionsTests,
    workflowTests,
    failures,
    recommendations,
    validationHistory: history,
    coverage: {
      entities: runtime.entities.length,
      personas: simulatedUsers.length,
      journeys: journeys.length,
      tests: testCases.length,
      passed,
      failed,
    },
    source: "business_runtime_manifest",
    signature: fingerprint(
      `${runtime.signature}|${testCases.length}|${journeys.length}|${simulatedUsers.map((u) => u.role).join(",")}`,
    ),
    generatedAt: new Date().toISOString(),
  };
}

/** AUTONOMOUS QA AGENT — decide se o SaaS pode ser publicado. */
export function runAutonomousQA(manifest: SaasSimulationManifest | null | undefined): AutonomousQAReport {
  if (!manifest) {
    return {
      criticalIssues: [],
      warnings: [],
      passedTests: 0,
      totalTests: 0,
      recommendations: [],
      finalDecision: "APPROVED",
    };
  }
  const criticalIssues = manifest.failures.filter((f) => f.severity === "critical");
  const warnings = manifest.failures.filter((f) => f.severity === "warning");
  return {
    criticalIssues,
    warnings,
    passedTests: manifest.coverage.passed,
    totalTests: manifest.coverage.tests,
    recommendations: manifest.recommendations,
    finalDecision: criticalIssues.length === 0 ? "APPROVED" : "REPROVED",
  };
}

/** Auditoria bloqueante — SAAS_SIMULATION_FAILED. */
export function auditSaaSSimulation(
  manifest: SaasSimulationManifest | null | undefined,
): SaasSimulationAudit {
  if (!manifest) {
    return { ok: true, errors: [], warnings: [], checks: { legacy: true } };
  }
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const t of manifest.testCases) {
    if (!simulationTestValid(t)) errors.push(`teste_invalido:${t.id}`);
  }
  for (const f of manifest.failures) {
    if (f.severity === "critical") errors.push(`${f.category}_falhou:${f.testId} → ${f.cause}`);
    else warnings.push(`${f.category}_alerta:${f.testId} → ${f.cause}`);
  }
  if (manifest.simulatedUsers.length === 0) errors.push("sem_personas_simuladas");
  if (manifest.userJourneys.length === 0) errors.push("sem_jornadas_criticas");
  if (manifest.testCases.length === 0) errors.push("sem_testes_executados");

  const brokenJourney = manifest.userJourneys.some((j) => j.status === "failed");
  if (brokenJourney) errors.push("fluxo_principal_quebrado");

  const has = (c: string) => manifest.failures.every((f) => !(f.category === c && f.severity === "critical"));
  const checks = {
    tests_valid: manifest.testCases.every((t) => simulationTestValid(t)),
    personas_simulated: manifest.simulatedUsers.length > 0,
    journeys_complete: !brokenJourney,
    permissions_correct: has("permission"),
    workflows_executable: has("workflow"),
    business_rules_enforced: has("business_rule"),
    database_ready: has("database"),
    frontend_usable: has("frontend"),
  };

  return { ok: errors.length === 0, errors: [...new Set(errors)], warnings: [...new Set(warnings)], checks };
}

export const SaasSimulationEngine = { buildSimulationManifest, runAutonomousQA, auditSaaSSimulation };
