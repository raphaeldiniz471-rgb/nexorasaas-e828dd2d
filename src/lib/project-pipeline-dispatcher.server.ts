/**
 * NEXORA — Dispatcher de Pipelines (isolamento por tipo de projeto).
 *
 * Escolhe o pipeline correto SEM substituir os existentes:
 *   - saas       → runSaasPipeline          (SaaS Pipeline dedicado)
 *   - web/landing/site → runProjectPipeline (fluxo atual, inalterado)
 *   - demais     → runProjectPipeline       (fluxo atual, inalterado)
 *
 * Ponto único de entrada opcional. Chamadas existentes a
 * `runProjectPipeline` continuam funcionando.
 */
import { classifyProjectIntent, type ProjectIntent } from "./project-intent-classifier";
import { runSaasPipeline, type SaasPipelineOutcome } from "./saas-pipeline.server";
import { runProjectPipeline } from "./project-pipeline.server";

export type DispatchResultAsync =
  | { kind: "saas"; intent: ProjectIntent; outcome: Promise<SaasPipelineOutcome> }
  | { kind: "legacy"; intent: ProjectIntent | null; outcome: ReturnType<typeof runProjectPipeline> };

export function dispatchProjectPipeline(
  prompt: string,
  initialSpec: unknown,
  category?: string,
  userId?: string | null,
): DispatchResultAsync {
  const intent = classifyProjectIntent(prompt);
  const isSaas = (category ?? "").toLowerCase() === "saas" || intent === "saas";
  if (isSaas) {
    return { kind: "saas", intent: "saas", outcome: runSaasPipeline(prompt, initialSpec) };
  }
  return {
    kind: "legacy",
    intent,
    outcome: runProjectPipeline(prompt, initialSpec, category, userId ?? null),
  };
}

export const PipelineDispatcher = { dispatchProjectPipeline };
