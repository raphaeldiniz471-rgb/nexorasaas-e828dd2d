/**
 * NEXORA — INTEGRAÇÃO FINAL DO CRIADOR DE PROJETOS (75 blocos).
 *
 * Fluxo:
 * USER → MAIN BRAIN → PROJECT → REQUIREMENTS → ARCHITECTURE → TASKS →
 * AGENT SUPERVISOR → SPECIALIZED BRAINS → EXECUTION → TESTING → REGRESSION →
 * SECURITY → QUALITY → DEPLOY → MONITORING → HEALTH → FEEDBACK → MAIN BRAIN.
 *
 * Cada etapa usa os motores reais já implementados; nenhuma etapa é simulada
 * e nenhuma falha é convertida em sucesso.
 */
import type { Db } from "./types";

export type FlowStage =
  | "PROJECT" | "REQUIREMENTS" | "ARCHITECTURE" | "TASKS" | "AGENTS" | "SPECIALIZED"
  | "EXECUTION" | "TESTING" | "REGRESSION" | "SECURITY" | "QUALITY" | "DEPLOY"
  | "MONITORING" | "HEALTH" | "FEEDBACK";

export type StageResult = {
  stage: FlowStage;
  status: "ok" | "warning" | "blocked" | "skipped";
  detail: string;
  data?: unknown;
};

export type MainBrainRun = {
  projectId: string;
  prompt: string | null;
  stages: StageResult[];
  blocked: boolean;
  healthScore: number | null;
  feedback: string[];
};

/**
 * Ciclo completo. `prompt` opcional: sem prompt, roda o ciclo de operação
 * (sem criar requisito/tarefas novas).
 */
export async function runMainBrainCycle(db: Db, projectId: string, userId: string, prompt?: string): Promise<MainBrainRun> {
  const stages: StageResult[] = [];
  const push = (s: StageResult) => { stages.push(s); return s; };
  const feedback: string[] = [];

  const [pb, arch, tasks, agents, collab, know, mon, deploy, eco] = await Promise.all([
    import("./project-brain.server"),
    import("./architecture-brain.server"),
    import("./task-system.server"),
    import("./agent-brain.server"),
    import("./collaboration-brain.server"),
    import("./knowledge-brain.server"),
    import("./monitoring-brain.server"),
    import("./deployment-brain.server"),
    import("./ecosystem-brain.server"),
  ]);

  // 1 — PROJECT
  const overview = await pb.buildProjectOverview(db, projectId);
  push({ stage: "PROJECT", status: overview.ok ? "ok" : "warning", detail: `${overview.findings.length} achado(s)`, data: overview.data });

  // 2 — REQUIREMENTS
  if (prompt) {
    const reqBrain = await import("./requirements-brain.server");
    const { requirement, analysis } = await reqBrain.persistRequirement(db, userId, { projectId, prompt });
    push({ stage: "REQUIREMENTS", status: analysis.ok ? "ok" : "warning", detail: analysis.data.title, data: requirement });

    // 3 — ARCHITECTURE
    const plan = await arch.planArchitecturalChange(db, projectId, prompt);
    push({ stage: "ARCHITECTURE", status: plan.ok ? "ok" : "warning", detail: `${plan.findings.length} achado(s)`, data: plan.data });

    // 4 — TASKS
    const created = await tasks.createTasksFromRequirement(db, userId, {
      projectId,
      requirementId: (requirement as any).id,
      title: analysis.data.title,
      layers: reqBrain.inferLayers(prompt),
      risk: analysis.data.risks?.[0],
      acceptanceCriteria: analysis.data.acceptanceCriteria,
    });
    push({ stage: "TASKS", status: "ok", detail: `${created.length} tarefa(s) planejada(s)`, data: created });
  } else {
    push({ stage: "REQUIREMENTS", status: "skipped", detail: "ciclo de operação (sem novo pedido)" });
    const map = await arch.buildArchitectureMap(db, projectId);
    push({ stage: "ARCHITECTURE", status: map.ok ? "ok" : "warning", detail: "mapa arquitetural atualizado", data: map.data });
    push({ stage: "TASKS", status: "skipped", detail: "nenhuma nova tarefa" });
  }

  // 5 — AGENT SUPERVISOR
  const execution = await agents.planAgentExecution(db, projectId);
  push({ stage: "AGENTS", status: "ok", detail: "plano de execução por camada", data: execution });

  // 6 — SPECIALIZED BRAINS
  const schema = await know.mapSchemaFlow(db, projectId);
  const code = await know.analyzeGeneratedCode(db, projectId);
  push({
    stage: "SPECIALIZED",
    status: code.issues.some((i) => i.severity === "error") ? "warning" : "ok",
    detail: `${code.issues.length} achado(s) de código · ${schema.orphans.length} entidade(s) órfã(s)`,
    data: { schema, code },
  });

  // 7 — EXECUTION (estado real do artefato — a geração é do builder)
  const envs = await deploy.describeEnvironments(db, projectId);
  const hasArtifact = envs.some((e) => e.id === "preview" && e.available);
  push({ stage: "EXECUTION", status: hasArtifact ? "ok" : "blocked", detail: hasArtifact ? "artefato disponível" : "sem versão gerada", data: envs });

  // 8/9 — TESTING + REGRESSION
  const t = await import("./testing-brain.server");
  const run = await t.runProjectTests(db, projectId, userId);
  push({ stage: "TESTING", status: run.failed ? "blocked" : "ok", detail: `${run.passed}/${run.total} aprovados` });
  const regression = await t.detectRegression(db, projectId, run);
  push({ stage: "REGRESSION", status: regression.hasRegression ? "blocked" : "ok", detail: regression.hasRegression ? regression.regressions.map((r) => r.feature).join(", ") : "sem regressão" });

  // 10 — SECURITY
  const sec = await (await import("./security-brain.server")).runSecurityGate(db, projectId);
  push({ stage: "SECURITY", status: sec.status === "BLOCKED" ? "blocked" : "ok", detail: sec.justification });

  // 11 — QUALITY
  const gate = await (await import("./quality-brain.server")).runQualityGate(db, projectId, userId);
  push({ stage: "QUALITY", status: gate.status === "BLOCKED" ? "blocked" : "ok", detail: `score ${gate.score}`, data: gate.stages });

  // 12 — DEPLOY (apenas plano; publicação é ação explícita do usuário)
  const plan = await deploy.planDeployment(db, projectId, userId, "production");
  push({ stage: "DEPLOY", status: plan.allowed ? "ok" : "blocked", detail: plan.allowed ? "liberado para publicar" : plan.blockers.join(" · ") });

  // 13/14 — MONITORING + HEALTH
  const monitoring = await mon.monitorProject(db, projectId, userId);
  push({ stage: "MONITORING", status: monitoring.availability === "up" ? "ok" : monitoring.availability === "unpublished" ? "skipped" : "warning", detail: `disponibilidade: ${monitoring.availability}` });
  const health = await mon.computeHealthScore(db, projectId, userId);
  push({ stage: "HEALTH", status: health.score >= 60 ? "ok" : "warning", detail: `health ${health.score} (${health.grade})`, data: health.breakdown });

  // 15 — FEEDBACK: memória, decisão, documentação, timeline e automações
  const blocked = stages.some((s) => s.status === "blocked");
  for (const s of stages.filter((x) => x.status === "blocked" || x.status === "warning")) feedback.push(`${s.stage}: ${s.detail}`);

  await know.generateDocumentation(db, projectId, userId);
  await know.logDecision(db, userId, {
    projectId,
    scope: "main_brain_cycle",
    decision: blocked ? "Ciclo bloqueado antes da publicação" : "Ciclo aprovado de ponta a ponta",
    rationale: feedback.length ? feedback.join(" | ") : `health ${health.score}, quality ${gate.score}`,
    impact: { quality: gate.score, health: health.score, availability: monitoring.availability },
    decidedBy: "main_brain",
  });
  await collab.recordActivity(db, userId, {
    projectId,
    actor: "nexora",
    event: blocked ? "ciclo do Main Brain bloqueado" : "ciclo do Main Brain concluído",
    area: "orchestration",
    result: blocked ? "error" : "success",
    detail: { quality: gate.score, health: health.score },
  });
  await collab.recordAudit(db, userId, { entity: "project", entityId: projectId, action: "main_brain_cycle", after: { blocked, quality: gate.score, health: health.score } });

  await eco.runAutomations(db, userId, blocked ? "quality_gate_failed" : "deploy_succeeded", { projectId, quality: gate.score, health: health.score });
  if (blocked) await eco.dispatchWebhookEvent(db, userId, "project.cycle_blocked", { projectId, reasons: feedback });

  push({ stage: "FEEDBACK", status: "ok", detail: `${feedback.length} ponto(s) devolvido(s) ao Main Brain` });

  return { projectId, prompt: prompt ?? null, stages, blocked, healthScore: health.score, feedback };
}

/** Estado consolidado do Criador de Projetos para um projeto (leitura). */
export async function projectControlCenter(db: Db, projectId: string, userId: string) {
  const [mon, know, collab, eco, econ, deploy] = await Promise.all([
    import("./monitoring-brain.server"),
    import("./knowledge-brain.server"),
    import("./collaboration-brain.server"),
    import("./ecosystem-brain.server"),
    import("./economics-brain.server"),
    import("./deployment-brain.server"),
  ]);

  const [alerts, docs, decisions, timeline, integrations, credits, analytics, envs] = await Promise.all([
    mon.listAlerts(db, userId, "open"),
    know.readDocumentation(db, projectId),
    know.listDecisions(db, projectId, 20),
    collab.buildActivityTimeline(db, projectId, 50),
    eco.integrationOverview(db, userId, projectId),
    econ.creditStatus(db, userId),
    econ.projectAnalytics(db, userId, projectId),
    deploy.describeEnvironments(db, projectId),
  ]);

  return { alerts, docs, decisions, timeline, integrations, credits, analytics, environments: envs };
}

export const MainBrain = { runMainBrainCycle, projectControlCenter };
