/**
 * Agente Autônomo (nível Plus): objetivo → planejamento → tarefas → execução →
 * verificação → correção. Reutiliza o Workflow Engine e registra tudo na
 * atividade do Assistente (auditoria real, sem sistema paralelo).
 */
import type { AssistantLevel } from "./levels";
import { runWorkflow, type StepResult, type WorkflowDef, type WorkflowStep } from "./workflow.server";

/** Divide o objetivo em etapas executáveis. */
export async function planGoal(params: {
  goal: string;
  level: AssistantLevel;
  userId?: string | null;
}): Promise<{ plan: string; def: WorkflowDef }> {
  const { generateContent } = await import("./generative.server");
  const planned = await generateContent({
    kind: "plan_steps",
    level: params.level,
    userId: params.userId,
    userMessage: params.goal,
    extraInstruction: "Liste no máximo 6 etapas, uma por linha, começando com o verbo de ação. Sem introdução.",
  });

  const lines = (planned ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(\d+[).:-]|[-*•])\s*/, "").trim())
    .filter((line) => line.length > 3)
    .slice(0, 6);

  const fallback = [
    `Entender o objetivo: ${params.goal}`,
    `Executar o objetivo: ${params.goal}`,
    `Revisar o resultado do objetivo: ${params.goal}`,
  ];
  const steps: WorkflowStep[] = (lines.length ? lines : fallback).map((prompt, index) => ({
    id: `s${index + 1}`,
    kind: "generate",
    prompt,
    retries: 1,
    expect: { minLength: 40 },
    ...(index > 0 ? { dependsOn: [`s${index}`] } : {}),
  }));

  steps.push({
    id: "verify",
    kind: "validate",
    prompt: `Resultado das etapas: {{s${steps.length}}}`,
    retries: 0,
    expect: { minLength: 40 },
    dependsOn: [`s${steps.length}`],
  });

  return { plan: (lines.length ? lines : fallback).map((l, i) => `${i + 1}. ${l}`).join("\n"), def: { steps } };
}

export type AutonomousRun = {
  status: "success" | "partial" | "error";
  plan: string;
  result: string;
  steps: StepResult[];
  corrected: number;
};

/** Ciclo completo: planejar → executar → verificar → corrigir → entregar. */
export async function runAutonomousGoal(params: {
  supabase: any;
  userId: string;
  level: AssistantLevel;
  goal: string;
  conversationId?: string | null;
}): Promise<AutonomousRun> {
  const { plan, def } = await planGoal({ goal: params.goal, level: params.level, userId: params.userId });

  const first = await runWorkflow({
    supabase: params.supabase,
    userId: params.userId,
    level: params.level,
    def,
    goal: params.goal,
    conversationId: params.conversationId ?? null,
  });

  let steps = first.steps;
  let corrected = 0;

  // Correção: reexecuta apenas as etapas que falharam, uma única vez.
  const failedIds = steps.filter((s) => s.status === "error").map((s) => s.id);
  if (failedIds.length) {
    const retryDef: WorkflowDef = { steps: def.steps.filter((s) => failedIds.includes(s.id)).map((s) => ({ ...s, dependsOn: [] })) };
    const retry = await runWorkflow({
      supabase: params.supabase,
      userId: params.userId,
      level: params.level,
      def: retryDef,
      goal: params.goal,
    });
    corrected = retry.steps.filter((s) => s.status === "success").length;
    const byId = new Map(steps.map((s) => [s.id, s]));
    for (const step of retry.steps) byId.set(step.id, step);
    steps = [...byId.values()];
  }

  const errors = steps.filter((s) => s.status === "error").length;
  const success = steps.filter((s) => s.status === "success").length;
  const status: AutonomousRun["status"] = errors === 0 ? "success" : success > 0 ? "partial" : "error";
  const result = steps
    .filter((s) => s.status === "success" && s.output)
    .map((s) => s.output)
    .join("\n\n")
    .trim();

  try {
    await params.supabase.from("assistant_activity").insert({
      user_id: params.userId,
      action: "run_goal",
      entity: "goal",
      summary: `Objetivo autônomo: ${params.goal.slice(0, 140)}`,
      result: status === "success" ? "ok" : status === "partial" ? "partial" : "error",
      details: { plan, steps: steps.map((s) => ({ id: s.id, status: s.status, attempts: s.attempts })), corrected },
    });
  } catch {
    /* auditoria best-effort */
  }

  return { status, plan, result, steps, corrected };
}
