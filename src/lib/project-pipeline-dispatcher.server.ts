/**
 * NEXORA — Dispatcher de Pipeline (autoridade única).
 *
 * Existe UM único pipeline oficial: `runSaasPipeline`, que executa a cadeia
 * Documento Mestre → Product Reasoning → Business Runtime → Database
 * Intelligence → Frontend Manifest → UI Composer → Materialização.
 *
 * O antigo ramo "legacy" (`runProjectPipeline` + Auto Repair + render por
 * NichePack) foi eliminado: era um pipeline paralelo capaz de criar
 * arquitetura fora da cadeia oficial.
 */
import { classifyProjectIntent, type ProjectIntent } from "./project-intent-classifier";
import { runSaasPipeline, type SaasPipelineOutcome } from "./saas-pipeline.server";

export type DispatchResultAsync = {
  kind: ProjectIntent;
  intent: ProjectIntent;
  outcome: Promise<SaasPipelineOutcome>;
};

export function dispatchProjectPipeline(
  prompt: string,
  initialSpec: unknown,
  _category?: string,
  _userId?: string | null,
): DispatchResultAsync {
  const intent = classifyProjectIntent(prompt) || "saas";
  return { kind: intent, intent, outcome: runSaasPipeline(prompt, initialSpec) };
}

export const PipelineDispatcher = { dispatchProjectPipeline };
