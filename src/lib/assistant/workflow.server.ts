/**
 * Workflow Engine do Assistente (nível Plus) — executa fluxos de várias etapas
 * com condições, dependências, execução sequencial/paralela, retries,
 * validação de saída e histórico de cada etapa.
 *
 * Não cria arquitetura paralela: usa o Generative Engine, as tarefas, o PDF e
 * as notificações que o Assistente já possui.
 */
import type { AssistantLevel } from "./levels";

export type WorkflowStep = {
  id: string;
  kind: "generate" | "task" | "pdf" | "notify" | "validate" | "external_ai";
  /** instrução/conteúdo da etapa; aceita {{id}} para usar a saída de outra etapa */
  prompt?: string;
  title?: string;
  /** só executa se a saída da etapa referenciada contiver este texto */
  condition?: { stepId: string; contains: string };
  /** ids de etapas que precisam ter sucesso antes */
  dependsOn?: string[];
  /** executa em paralelo com as etapas vizinhas marcadas como paralelas */
  parallel?: boolean;
  retries?: number;
  /** validação simples da saída da etapa */
  expect?: { minLength?: number; contains?: string };
  /** provedor autorizado pelo usuário (chave em user_api_keys) */
  provider?: "openai" | "anthropic";
};

export type WorkflowDef = { steps: WorkflowStep[] };

export type StepResult = {
  id: string;
  kind: string;
  status: "success" | "error" | "skipped";
  output?: string;
  error?: string;
  attempts: number;
  ms: number;
};

const KINDS = new Set(["generate", "task", "pdf", "notify", "validate", "external_ai"]);

export function isWorkflowDef(value: unknown): value is WorkflowDef {
  return !!value && typeof value === "object" && Array.isArray((value as WorkflowDef).steps);
}

export function validateWorkflowDef(def: unknown): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!isWorkflowDef(def)) return { ok: false, errors: ["workflow sem lista de etapas"] };
  const steps = def.steps;
  if (!steps.length) errors.push("workflow sem etapas");
  if (steps.length > 25) errors.push("máximo de 25 etapas");
  const ids = new Set<string>();
  for (const [index, step] of steps.entries()) {
    const at = `etapa ${index + 1}`;
    if (!step?.id || typeof step.id !== "string") errors.push(`${at}: id obrigatório`);
    else if (ids.has(step.id)) errors.push(`${at}: id duplicado (${step.id})`);
    else ids.add(step.id);
    if (!KINDS.has(step?.kind)) errors.push(`${at}: tipo inválido`);
    if ((step?.kind === "generate" || step?.kind === "external_ai") && !step.prompt) errors.push(`${at}: prompt obrigatório`);
    for (const dep of step?.dependsOn ?? []) if (!steps.some((s) => s.id === dep)) errors.push(`${at}: dependência inexistente (${dep})`);
    if (step?.condition && !steps.some((s) => s.id === step.condition!.stepId)) errors.push(`${at}: condição aponta para etapa inexistente`);
  }
  return { ok: errors.length === 0, errors };
}

function interpolate(text: string, results: Map<string, StepResult>): string {
  return text.replace(/\{\{(\w[\w-]*)\}\}/g, (_, id) => results.get(id)?.output ?? "");
}

async function callExternalAi(
  supabase: any,
  userId: string,
  provider: "openai" | "anthropic",
  prompt: string,
): Promise<string> {
  const { data } = await supabase
    .from("user_api_keys")
    .select("provider, api_key")
    .eq("user_id", userId)
    .eq("provider", provider)
    .maybeSingle();
  const key = data?.api_key;
  if (!key) throw new Error(`Nenhuma chave autorizada de ${provider} encontrada nas suas configurações.`);

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: "claude-3-5-sonnet-latest", max_tokens: 2000, messages: [{ role: "user", content: prompt }] }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`Falha na IA externa (${res.status})`);
    const json: any = await res.json();
    return String(json?.content?.[0]?.text ?? "").trim();
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: "gpt-4o-mini", messages: [{ role: "user", content: prompt }] }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`Falha na IA externa (${res.status})`);
  const json: any = await res.json();
  return String(json?.choices?.[0]?.message?.content ?? "").trim();
}

export type RunWorkflowInput = {
  supabase: any;
  userId: string;
  level: AssistantLevel;
  def: WorkflowDef;
  /** contexto textual inicial (objetivo, descrição da automação) */
  goal: string;
  conversationId?: string | null;
};

/** Executa o workflow inteiro. Nunca lança: devolve o histórico de etapas. */
export async function runWorkflow(input: RunWorkflowInput): Promise<{
  status: "success" | "error";
  output: string;
  steps: StepResult[];
}> {
  const { supabase, userId, level, def, goal } = input;
  const results = new Map<string, StepResult>();

  const groups: WorkflowStep[][] = [];
  for (const step of def.steps) {
    const last = groups[groups.length - 1];
    if (step.parallel && last && last[0]?.parallel) last.push(step);
    else groups.push([step]);
  }

  const runStep = async (step: WorkflowStep): Promise<StepResult> => {
    const started = Date.now();
    const base = { id: step.id, kind: step.kind };

    const blocked = (step.dependsOn ?? []).some((dep) => results.get(dep)?.status !== "success");
    if (blocked) return { ...base, status: "skipped", error: "dependência não concluída", attempts: 0, ms: 0 };
    if (step.condition) {
      const ref = results.get(step.condition.stepId)?.output ?? "";
      if (!ref.toLowerCase().includes(step.condition.contains.toLowerCase())) {
        return { ...base, status: "skipped", error: "condição não atendida", attempts: 0, ms: 0 };
      }
    }

    const maxAttempts = Math.min(3, Math.max(1, (step.retries ?? 1) + 1));
    let lastError = "";
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const prompt = interpolate(step.prompt ?? "", results) || goal;
        let output = "";

        if (step.kind === "generate") {
          const { generateContent } = await import("./generative.server");
          output =
            (await generateContent({ kind: "answer", level, userId, userMessage: prompt })) ??
            `Etapa executada de forma determinística: ${prompt.slice(0, 400)}`;
        } else if (step.kind === "external_ai") {
          output = await callExternalAi(supabase, userId, step.provider ?? "openai", prompt);
        } else if (step.kind === "task") {
          const title = (step.title ?? prompt).slice(0, 160);
          const { error } = await supabase.from("tasks").insert({
            user_id: userId, title, priority: "medium", status: "pending",
            due_date: new Date().toISOString().slice(0, 10),
          });
          if (error) throw new Error(error.message);
          output = `Tarefa criada: ${title}`;
        } else if (step.kind === "pdf") {
          const { createAssistantPdf } = await import("./pdf.server");
          const title = (step.title ?? "Documento Nexora").slice(0, 120);
          const base64 = createAssistantPdf(title, prompt);
          const { data, error } = await supabase.from("assistant_artifacts").insert({
            user_id: userId, kind: "pdf", title, filename: `${title.replace(/[^\w-]+/g, "_").slice(0, 60)}.pdf`,
            mime_type: "application/pdf", content_base64: base64, metadata: { source: "workflow" },
          }).select("id").single();
          if (error) throw new Error(error.message);
          output = `PDF gerado (${data.id}): ${title}`;
        } else if (step.kind === "notify") {
          const { notifyAssistant } = await import("./notify.server");
          await notifyAssistant(supabase, userId, { title: (step.title ?? "Assistente Nexora").slice(0, 150), body: prompt });
          output = "Notificação enviada.";
        } else {
          // validate
          const target = step.condition ? results.get(step.condition.stepId)?.output ?? "" : prompt;
          const okLen = (step.expect?.minLength ?? 1) <= target.trim().length;
          const okHas = !step.expect?.contains || target.toLowerCase().includes(step.expect.contains.toLowerCase());
          if (!okLen || !okHas) throw new Error("validação da etapa falhou");
          output = "Validação aprovada.";
        }

        if (step.expect && step.kind !== "validate") {
          const okLen = (step.expect.minLength ?? 1) <= output.trim().length;
          const okHas = !step.expect.contains || output.toLowerCase().includes(step.expect.contains.toLowerCase());
          if (!okLen || !okHas) throw new Error("saída da etapa não passou na validação");
        }

        return { ...base, status: "success", output, attempts: attempt, ms: Date.now() - started };
      } catch (error) {
        lastError = error instanceof Error ? error.message : "falha na etapa";
      }
    }
    return { ...base, status: "error", error: lastError, attempts: maxAttempts, ms: Date.now() - started };
  };

  for (const group of groups) {
    const settled = group.length > 1 ? await Promise.all(group.map(runStep)) : [await runStep(group[0]!)];
    for (const result of settled) results.set(result.id, result);
  }

  const steps = [...results.values()];
  const failed = steps.some((s) => s.status === "error");
  const output = steps
    .filter((s) => s.status === "success" && s.output)
    .map((s) => s.output)
    .join("\n\n")
    .trim();

  return { status: failed ? "error" : "success", output, steps };
}
