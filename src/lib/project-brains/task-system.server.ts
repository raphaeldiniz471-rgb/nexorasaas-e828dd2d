/**
 * NEXORA — TASK SYSTEM (bloco 20) e TASK DEPENDENCY GRAPH (bloco 21).
 *
 * Estados: planning → building → testing → completed (+ blocked/failed).
 * A ordem Database → Backend → Frontend → Testing → Deploy é obrigatória
 * quando existir dependência real.
 */
import { TASK_LAYER_ORDER, type Db, type TaskLayer, type TaskState } from "./types";

export type TaskRow = {
  id: string;
  title: string;
  layer: TaskLayer;
  state: TaskState;
  risk: string;
  requirement_id: string | null;
};

const NEXT: Record<TaskState, TaskState[]> = {
  planning: ["building", "blocked"],
  building: ["testing", "failed", "blocked"],
  testing: ["completed", "failed", "building"],
  completed: [],
  blocked: ["planning", "building"],
  failed: ["planning", "building"],
};

export function canTransition(from: TaskState, to: TaskState): boolean {
  return NEXT[from]?.includes(to) ?? false;
}

/** Cria tarefas por camada a partir de um requisito, já ligadas em cadeia. */
export async function createTasksFromRequirement(
  db: Db,
  userId: string,
  input: { projectId: string; requirementId: string; title: string; layers: TaskLayer[]; risk?: string; acceptanceCriteria?: string[] },
) {
  const ordered = TASK_LAYER_ORDER.filter((l) => input.layers.includes(l));
  const created: TaskRow[] = [];

  for (const layer of ordered) {
    const { data, error } = await db
      .from("project_tasks")
      .insert({
        project_id: input.projectId,
        user_id: userId,
        requirement_id: input.requirementId,
        title: `[${layer}] ${input.title}`.slice(0, 200),
        objective: input.title,
        layer,
        state: "planning",
        risk: input.risk ?? "low",
        acceptance_criteria: input.acceptanceCriteria ?? [],
      })
      .select()
      .single();
    if (error) throw error;
    created.push(data as TaskRow);
  }

  for (let i = 1; i < created.length; i++) {
    const { error } = await db.from("project_task_dependencies").insert({
      project_id: input.projectId,
      user_id: userId,
      task_id: created[i]!.id,
      depends_on_task_id: created[i - 1]!.id,
    });
    if (error && !String(error.message ?? "").includes("duplicate")) throw error;
  }

  return created;
}

export type DependencyGraph = {
  nodes: TaskRow[];
  edges: { from: string; to: string }[];
  runnable: string[];
  blocked: { taskId: string; blockedBy: string[] }[];
  cycles: string[][];
};

export async function buildDependencyGraph(db: Db, projectId: string): Promise<DependencyGraph> {
  const { data: tasks } = await db
    .from("project_tasks")
    .select("id,title,layer,state,risk,requirement_id")
    .eq("project_id", projectId)
    .order("created_at", { ascending: true });
  const { data: deps } = await db
    .from("project_task_dependencies")
    .select("task_id,depends_on_task_id")
    .eq("project_id", projectId);

  const nodes: TaskRow[] = (tasks ?? []) as TaskRow[];
  const edges: { from: string; to: string }[] = (deps ?? []).map((d: any) => ({
    from: String(d.depends_on_task_id),
    to: String(d.task_id),
  }));
  const stateById = new Map(nodes.map((n) => [n.id, n.state]));

  const blocked: { taskId: string; blockedBy: string[] }[] = [];
  const runnable: string[] = [];
  for (const n of nodes) {
    if (n.state === "completed") continue;
    const blockers = edges.filter((e) => e.to === n.id).map((e) => e.from).filter((id) => stateById.get(id) !== "completed");
    if (blockers.length) blocked.push({ taskId: n.id, blockedBy: blockers });
    else runnable.push(n.id);
  }

  return { nodes, edges, runnable, blocked, cycles: detectCycles(nodes.map((n) => n.id), edges) };
}

function detectCycles(ids: string[], edges: { from: string; to: string }[]): string[][] {
  const adj = new Map<string, string[]>();
  for (const id of ids) adj.set(id, []);
  for (const e of edges) adj.get(e.from)?.push(e.to);

  const cycles: string[][] = [];
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];

  const visit = (id: string) => {
    state.set(id, 1);
    stack.push(id);
    for (const nxt of adj.get(id) ?? []) {
      const s = state.get(nxt) ?? 0;
      if (s === 0) visit(nxt);
      else if (s === 1) cycles.push([...stack.slice(stack.indexOf(nxt)), nxt]);
    }
    stack.pop();
    state.set(id, 2);
  };
  for (const id of ids) if ((state.get(id) ?? 0) === 0) visit(id);
  return cycles;
}

/** Muda o estado de uma tarefa respeitando transições e dependências reais. */
export async function transitionTask(
  db: Db,
  input: { projectId: string; taskId: string; to: TaskState; result?: Record<string, unknown>; error?: string },
) {
  const { data: task, error: readError } = await db
    .from("project_tasks")
    .select("*")
    .eq("id", input.taskId)
    .maybeSingle();
  if (readError) throw readError;
  if (!task) throw new Error("TASK_NOT_FOUND");

  const from = task["state"] as TaskState;
  if (!canTransition(from, input.to)) {
    throw new Error(`INVALID_TASK_TRANSITION: ${from} → ${input.to}`);
  }

  if (input.to === "building") {
    const graph = await buildDependencyGraph(db, input.projectId);
    const blockedEntry = graph.blocked.find((b) => b.taskId === input.taskId);
    if (blockedEntry) {
      throw new Error(`TASK_BLOCKED_BY_DEPENDENCY: ${blockedEntry.blockedBy.join(", ")}`);
    }
  }

  const patch: Record<string, unknown> = { state: input.to };
  if (input.result !== undefined) patch["result"] = input.result;
  if (input.error !== undefined) patch["error"] = input.error;

  const { data, error } = await db.from("project_tasks").update(patch).eq("id", input.taskId).select().single();
  if (error) throw error;
  return data;
}

export const TaskSystem = { canTransition, createTasksFromRequirement, buildDependencyGraph, transitionTask };
