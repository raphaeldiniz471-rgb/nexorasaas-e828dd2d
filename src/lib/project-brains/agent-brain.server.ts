/**
 * NEXORA — AGENT BRAIN (bloco 15) e AGENT SUPERVISOR (bloco 16).
 *
 * Agentes recebem tarefas estruturadas e devolvem resultados estruturados.
 * Nenhum agente tem controle irrestrito: o supervisor valida dependências,
 * conflitos e duplicação antes de liberar execução.
 */
import { buildDependencyGraph, transitionTask } from "./task-system.server";
import type { Db, TaskLayer } from "./types";

export type AgentId = "database_agent" | "backend_agent" | "frontend_agent" | "qa_agent" | "deploy_agent";

export const AGENT_BY_LAYER: Record<TaskLayer, AgentId> = {
  database: "database_agent",
  backend: "backend_agent",
  frontend: "frontend_agent",
  testing: "qa_agent",
  deploy: "deploy_agent",
};

export type AgentTask = {
  id: string;
  title: string;
  layer: TaskLayer;
  objective: string;
  acceptanceCriteria: string[];
};

export type AgentResult = {
  agent: AgentId;
  taskId: string;
  ok: boolean;
  artifacts: Record<string, unknown>;
  notes: string[];
  errors: string[];
};

export type ExecutionPlan = {
  assignments: { taskId: string; agent: AgentId; title: string; layer: TaskLayer }[];
  deferred: { taskId: string; reason: string }[];
  conflicts: string[];
};

/**
 * AGENT SUPERVISOR — distribui tarefas prontas, adia bloqueadas,
 * impede dois agentes na mesma camada ao mesmo tempo e detecta ciclos.
 */
export async function planAgentExecution(db: Db, projectId: string): Promise<ExecutionPlan> {
  const graph = await buildDependencyGraph(db, projectId);
  const conflicts: string[] = graph.cycles.map((c) => `DEPENDENCY_CYCLE: ${c.join(" → ")}`);

  const assignments: ExecutionPlan["assignments"] = [];
  const deferred: ExecutionPlan["deferred"] = [];
  const busyLayers = new Set<TaskLayer>();

  for (const node of graph.nodes) {
    if (node.state === "completed") continue;
    if (node.state === "building") {
      busyLayers.add(node.layer);
      continue;
    }
    if (!graph.runnable.includes(node.id)) {
      const blockers = graph.blocked.find((b) => b.taskId === node.id)?.blockedBy ?? [];
      deferred.push({ taskId: node.id, reason: `aguardando: ${blockers.join(", ")}` });
      continue;
    }
    if (busyLayers.has(node.layer)) {
      deferred.push({ taskId: node.id, reason: `camada ${node.layer} já em execução` });
      continue;
    }
    busyLayers.add(node.layer);
    assignments.push({ taskId: node.id, agent: AGENT_BY_LAYER[node.layer], title: node.title, layer: node.layer });
  }

  return { assignments, deferred, conflicts };
}

/** Valida um resultado de agente antes de aceitá-lo (nenhum agente auto-aprova). */
export function validateAgentResult(result: AgentResult, task: AgentTask): { accepted: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (result.taskId !== task.id) reasons.push("RESULT_TASK_MISMATCH");
  if (result.agent !== AGENT_BY_LAYER[task.layer]) reasons.push("AGENT_LAYER_MISMATCH");
  if (!result.ok && !result.errors.length) reasons.push("FAILURE_WITHOUT_REASON");
  if (result.ok && !Object.keys(result.artifacts).length) reasons.push("NO_ARTIFACTS_PRODUCED");
  return { accepted: reasons.length === 0, reasons };
}

/** Registra o resultado do agente movendo a tarefa pelo ciclo real. */
export async function commitAgentResult(db: Db, projectId: string, task: AgentTask, result: AgentResult) {
  const validation = validateAgentResult(result, task);
  if (!validation.accepted) {
    await transitionTask(db, { projectId, taskId: task.id, to: "failed", error: validation.reasons.join(", ") });
    return { committed: false, validation };
  }
  const to = result.ok ? "testing" : "failed";
  await transitionTask(db, {
    projectId,
    taskId: task.id,
    to,
    result: result.artifacts,
    ...(result.ok ? {} : { error: result.errors.join(", ") }),
  });
  return { committed: true, validation };
}

export const AgentSupervisor = { planAgentExecution, validateAgentResult, commitAgentResult, AGENT_BY_LAYER };
