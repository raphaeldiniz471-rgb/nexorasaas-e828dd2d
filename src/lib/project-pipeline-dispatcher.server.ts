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
import { type ProjectIntent } from "./project-intent-classifier";
import { runSaasPipeline, type SaasPipelineOutcome } from "./saas-pipeline.server";
import { resolveProjectType } from "./project-type-router.server";
import { runApplicationPipeline } from "./application-engine.server";

export type DispatchResultAsync = {
  kind: ProjectIntent;
  intent: ProjectIntent;
  engine: "ApplicationEngine" | "SaaSPipeline" | "WebsitePipeline";
  outcome: Promise<SaasPipelineOutcome>;
};

export function dispatchProjectPipeline(
  prompt: string,
  initialSpec: unknown,
  _category?: string,
  _userId?: string | null,
): DispatchResultAsync {
  const { route, intent } = resolveProjectType(prompt, initialSpec);
  // O intent é injetado no spec para persistência e lock do tipo durante o pipeline
  if (initialSpec && typeof initialSpec === "object") {
    (initialSpec as any).projectIntent = intent;
  }

  if (route === "application") {
    return { kind: intent, intent, engine: "ApplicationEngine", outcome: runApplicationPipeline(prompt, initialSpec as Record<string, unknown>) };
  }

  return {
    kind: intent,
    intent,
    engine: route === "website" ? "WebsitePipeline" : "SaaSPipeline",
    outcome: runSaasPipeline(prompt, initialSpec),
  };
}

export const PipelineDispatcher = { dispatchProjectPipeline };
