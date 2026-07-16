/**
 * NEXORA 6.0 — BRAIN INFERENCE ENGINE (MVP)
 *
 * Arquitetura orientada a cérebros: toda inteligência pertence aos cérebros
 * especializados. Fluxo: Master → Executor → Specialists → Response.
 *
 * Modelos de IA são apenas motores de execução por baixo do `aiGateway`;
 * nenhuma lógica depende de nomes de providers.
 *
 * MVP: 3 cérebros de controle + 5 especialistas (Code, HTML, JSON, Copy, SEO).
 * Reusa: aiGateway, brain-memory, brain-registry, quality-gate, learning.
 * Persiste em: nexora_brain_inferences, nexora_brain_knowledge_graph,
 * nexora_brain_confidence.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { aiGateway, type TaskType } from "@/lib/ai/gateway.server";
import { retrieveBrainMemory, formatMemoriesAsContext } from "@/lib/brain-memory.server";

export type BrainName =
  | "MasterBrain" | "ExecutorBrain" | "ResponseBrain"
  | "CodeBrain" | "HTMLBrain" | "JSONBrain" | "CopyBrain" | "SEOBrain";

export interface Specialist {
  name: BrainName;
  specialty: string;
  keywords: string[];
  system: string;
  taskType: TaskType;
}

const SPECIALISTS: Specialist[] = [
  {
    name: "CodeBrain",
    specialty: "code",
    keywords: ["code", "código", "function", "typescript", "javascript", "refactor", "bug", "algorithm"],
    taskType: "medium",
    system:
      "Você é o Code Brain da Nexora. Especialidade: código limpo, arquitetura, performance, refatoração. Nunca invada domínios de marketing, UI ou banco. Responda apenas o que for código/arquitetura de execução. Formato: JSON {analysis, recommendation, snippet?}.",
  },
  {
    name: "HTMLBrain",
    specialty: "html",
    keywords: ["html", "layout", "semantic", "acessibilidade", "aria", "estrutura de página"],
    taskType: "simple",
    system:
      "Você é o HTML Brain. Especialidade: HTML semântico, acessibilidade, estrutura. Nunca gere CSS ou JS além do mínimo. Formato: JSON {analysis, recommendation, html?}.",
  },
  {
    name: "JSONBrain",
    specialty: "json",
    keywords: ["json", "schema", "api response", "payload", "estrutura de dados"],
    taskType: "simple",
    system:
      "Você é o JSON Brain. Especialidade: schemas, contratos de API, validação. Formato: JSON {analysis, schema}.",
  },
  {
    name: "CopyBrain",
    specialty: "copy",
    keywords: ["copy", "texto", "headline", "cta", "descrição", "marketing", "landing"],
    taskType: "medium",
    system:
      "Você é o Copy Brain. Especialidade: copywriting persuasivo, headlines, CTAs. Nunca invada código/banco. Formato: JSON {analysis, variants: string[]}.",
  },
  {
    name: "SEOBrain",
    specialty: "seo",
    keywords: ["seo", "meta", "title", "description", "keywords", "search", "ranking"],
    taskType: "simple",
    system:
      "Você é o SEO Brain. Especialidade: meta tags, keywords, estrutura semântica para busca. Formato: JSON {analysis, meta: {title, description, keywords}}.",
  },
];

interface MasterPlan {
  intent: string;
  subtasks: string[];
  selectedBrains: BrainName[];
}

/** Master: analisa intenção e monta plano. Nunca gera conteúdo. */
function planTask(task: string): MasterPlan {
  const lower = task.toLowerCase();
  const selected = SPECIALISTS.filter((s) =>
    s.keywords.some((k) => lower.includes(k)),
  ).map((s) => s.name);
  const finalSelected = selected.length ? selected : (["CodeBrain"] as BrainName[]);
  return {
    intent: task.slice(0, 200),
    subtasks: finalSelected.map((b) => `${b}: contribuir com sua especialidade`),
    selectedBrains: finalSelected,
  };
}

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

interface SpecialistOutput {
  brain: BrainName;
  output: string;
  latencyMs: number;
  nativeScore: number;
  nativeSources?: { [k: string]: JsonValue };
  patternId?: string;
  templateId?: string;
  error?: string;
}


/** Executor: coordena chamadas em paralelo. Tenta nativo primeiro, LLM só como fallback. */
async function executeSpecialists(
  task: string,
  brains: BrainName[],
  userId?: string | null,
  niche?: string | null,
): Promise<SpecialistOutput[]> {
  const specs = SPECIALISTS.filter((s) => brains.includes(s.name));
  const { nativeInfer } = await import("@/lib/brain-native-inference.server");
  return Promise.all(
    specs.map(async (spec) => {
      const started = Date.now();
      try {
        // 1) Brain Native Inference: tenta produzir usando conhecimento próprio.
        const native = await nativeInfer({
          brainName: spec.name,
          specialty: spec.specialty,
          task,
          niche: niche ?? undefined,
        });
        if (native.hit) {
          return {
            brain: spec.name,
            output: native.output,
            latencyMs: Date.now() - started,
            nativeScore: native.nativeScore,
            nativeSources: native.sources as { [k: string]: JsonValue },
            patternId: native.patternId,
            templateId: native.templateId,
          };
        }

        // 2) Fallback externo: aiGateway com memória do cérebro.
        // R31 — isolamento estrito: memória filtrada por nicho quando informado.
        const mems = await retrieveBrainMemory({
          brainName: spec.name,
          flow: spec.specialty,
          niche: niche ?? undefined,
          limit: 5,
        }).catch(() => []);
        const memCtx = formatMemoriesAsContext(mems);
        const system = memCtx ? `${memCtx}\n\n---\n${spec.system}` : spec.system;

        const res = await aiGateway.generate({
          userId: userId ?? null,
          taskType: spec.taskType,
          brainName: spec.name,
          flow: spec.specialty,
          useMemory: false,
          request: { system, prompt: task },
        });
        return {
          brain: spec.name,
          output: res.text,
          latencyMs: Date.now() - started,
          nativeScore: native.nativeScore, // parcial nativo, mas insuficiente
          nativeSources: { ...native.sources, fallback: "aiGateway" } as { [k: string]: JsonValue },
          patternId: native.patternId,
          templateId: native.templateId,
        };
      } catch (err) {
        return {
          brain: spec.name,
          output: "",
          latencyMs: Date.now() - started,
          nativeScore: 0,
          error: err instanceof Error ? err.message : String(err),
        };
      }

    }),
  );
}

/** Response: unifica, resolve conflitos, entrega. */
async function unifyResponse(
  task: string,
  outputs: SpecialistOutput[],
  userId?: string | null,
): Promise<{ text: string; quality: number }> {
  const valid = outputs.filter((o) => !o.error && o.output);
  if (!valid.length) {
    return { text: "Nenhum cérebro especialista pôde responder.", quality: 0 };
  }
  if (valid.length === 1) {
    return { text: valid[0].output, quality: 0.7 };
  }
  const merged = valid.map((o) => `### ${o.brain}\n${o.output}`).join("\n\n");
  const res = await aiGateway.generate({
    userId: userId ?? null,
    taskType: "medium",
    brainName: "ResponseBrain",
    flow: "unify",
    useMemory: false,
    request: {
      system:
        "Você é o Response Brain. Unifique as contribuições dos cérebros especialistas em UMA resposta coerente. Resolva conflitos priorizando o cérebro mais especializado no domínio. Nunca invente conteúdo além do que os cérebros forneceram.",
      prompt: `Tarefa original: ${task}\n\nContribuições:\n\n${merged}\n\nEntregue a resposta final unificada.`,
    },
  });
  return { text: res.text, quality: 0.85 };
}

/** Atualiza confidence + knowledge graph (fire-and-forget). */
async function updateConfidenceAndGraph(
  brains: BrainName[],
  outputs: SpecialistOutput[],
  quality: number,
): Promise<void> {
  try {
    for (const o of outputs) {
      const success = !o.error && !!o.output;
      const spec = SPECIALISTS.find((s) => s.name === o.brain);
      const { data: existing } = await supabaseAdmin
        .from("nexora_brain_confidence" as never)
        .select("*")
        .eq("brain_name", o.brain)
        .maybeSingle();
      const prev = (existing ?? {}) as {
        success_count?: number; failure_count?: number; usage_count?: number; avg_quality?: number;
      };
      const successCount = (prev.success_count ?? 0) + (success ? 1 : 0);
      const failureCount = (prev.failure_count ?? 0) + (success ? 0 : 1);
      const usageCount = (prev.usage_count ?? 0) + 1;
      const avgQuality =
        ((prev.avg_quality ?? 0) * (usageCount - 1) + (success ? quality : 0)) / usageCount;
      const confidence =
        successCount + failureCount > 0
          ? Math.max(0, Math.min(1, successCount / (successCount + failureCount) * 0.7 + avgQuality * 0.3))
          : 0.5;
      await supabaseAdmin.from("nexora_brain_confidence" as never).upsert(
        {
          brain_name: o.brain,
          specialty: spec?.specialty ?? null,
          success_count: successCount,
          failure_count: failureCount,
          usage_count: usageCount,
          avg_quality: avgQuality,
          confidence_score: confidence,
          last_used_at: new Date().toISOString(),
        } as never,
        { onConflict: "brain_name" } as never,
      );
    }
    // Knowledge graph: co-ativação = relação "collaborates_with".
    if (brains.length >= 2) {
      for (let i = 0; i < brains.length; i++) {
        for (let j = i + 1; j < brains.length; j++) {
          const { data: existing } = await supabaseAdmin
            .from("nexora_brain_knowledge_graph" as never)
            .select("id, observations, weight")
            .eq("source_brain", brains[i])
            .eq("target_brain", brains[j])
            .eq("relation", "collaborates_with")
            .maybeSingle();
          const prev = (existing ?? {}) as { id?: string; observations?: number; weight?: number };
          if (prev.id) {
            await supabaseAdmin
              .from("nexora_brain_knowledge_graph" as never)
              .update({
                observations: (prev.observations ?? 0) + 1,
                weight: (prev.weight ?? 1) + 0.1,
              } as never)
              .eq("id", prev.id);
          } else {
            await supabaseAdmin.from("nexora_brain_knowledge_graph" as never).insert({
              source_brain: brains[i],
              target_brain: brains[j],
              relation: "collaborates_with",
              observations: 1,
              weight: 1,
            } as never);
          }
        }
      }
    }
  } catch (err) {
    console.warn("[brain-inference] confidence/graph update failed", err);
  }
}

export interface BrainInferInput {
  task: string;
  userId?: string | null;
  meta?: Record<string, unknown>;
}

export interface BrainInferResult {
  inferenceId: string;
  plan: MasterPlan;
  participatingBrains: BrainName[];
  specialistOutputs: SpecialistOutput[];
  response: string;
  qualityScore: number;
  nativeScore: number;
  nativeSources: { [k: string]: JsonValue };
  latencyMs: number;
}

/** Ponto único de inferência baseada em cérebros. */
export async function brainInfer(input: BrainInferInput): Promise<BrainInferResult> {
  const started = Date.now();
  const plan = planTask(input.task);

  const { data: inserted } = await supabaseAdmin
    .from("nexora_brain_inferences" as never)
    .insert({
      user_id: input.userId ?? null,
      task: input.task,
      master_plan: plan as unknown,
      participating_brains: plan.selectedBrains,
      status: "running",
      meta: (input.meta ?? {}) as unknown,
    } as never)
    .select("id")
    .single();
  const inferenceId = (inserted as { id: string } | null)?.id ?? "";

  try {
    const outputs = await executeSpecialists(input.task, plan.selectedBrains, input.userId, (input.meta?.niche as string | undefined) ?? null);
    const { text, quality } = await unifyResponse(input.task, outputs, input.userId);
    const latencyMs = Date.now() - started;

    // Native Generation Score: média dos scores nativos dos especialistas.
    const validOutputs = outputs.filter((o) => !o.error);
    const nativeScore = validOutputs.length
      ? validOutputs.reduce((a, o) => a + o.nativeScore, 0) / validOutputs.length
      : 0;
    const nativeSources: { [k: string]: JsonValue } = {};
    for (const o of validOutputs) {
      if (o.nativeSources) nativeSources[o.brain] = o.nativeSources as JsonValue;
    }

    await supabaseAdmin
      .from("nexora_brain_inferences" as never)
      .update({
        specialist_outputs: outputs as unknown,
        final_response: { text, quality } as unknown,
        status: "completed",
        quality_score: quality,
        latency_ms: latencyMs,
        native_score: nativeScore,
        native_sources: nativeSources as unknown,
      } as never)
      .eq("id", inferenceId);

    void updateConfidenceAndGraph(plan.selectedBrains, outputs, quality);

    // Experience Engine: registra reuso e cria patterns novos.
    void (async () => {
      try {
        const { recordExperience } = await import("@/lib/brain-native-inference.server");
        for (const o of validOutputs) {
          await recordExperience({
            brainName: o.brain,
            task: input.task,
            output: o.output,
            quality,
            success: !o.error && !!o.output,
            usedPatternId: o.patternId,
            usedTemplateId: o.templateId,
          });
        }
      } catch (e) {
        console.warn("[brain-inference] experience failed", (e as Error)?.message);
      }
    })();

    return {
      inferenceId,
      plan,
      participatingBrains: plan.selectedBrains,
      specialistOutputs: outputs,
      response: text,
      qualityScore: quality,
      nativeScore,
      nativeSources,
      latencyMs,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    await supabaseAdmin
      .from("nexora_brain_inferences" as never)
      .update({ status: "failed", error: errMsg, latency_ms: Date.now() - started } as never)
      .eq("id", inferenceId);
    throw err;
  }
}

export const brainInferenceEngine = { brainInfer, SPECIALISTS };
