/**
 * Núcleo de IA da Nexora — interface única de inteligência.
 *
 * Nenhum módulo do app (Editor Inteligente, etc.) deve conhecer provedores
 * externos (OpenAI, Anthropic) ou SDKs de terceiros.
 * Toda comunicação de IA deve passar por `nexoraCore.plan(...)`.
 *
 * Internamente o núcleo pode escolher diferentes modelos — isso é totalmente
 * transparente para o restante do sistema.
 */
import { z } from "zod";
import { Output, NoObjectGeneratedError } from "ai";
import { aiGateway } from "@/lib/ai/gateway.server";

export type NexoraTask = "simple" | "medium" | "complex";

export interface NexoraPlanInput<T> {
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  task?: NexoraTask;
  flow?: string;
  brainName?: string;
  userId?: string | null;
  projectId?: string | null;
  rateLimit?: boolean;
}

export interface NexoraPlanResult<T> {
  output: T;
}

/**
 * Interpreta um pedido em linguagem natural e devolve um objeto validado
 * pelo schema. Erros internos do motor são normalizados numa única mensagem
 * amigável — o chamador nunca vê detalhes de provedores.
 */
async function plan<T>(input: NexoraPlanInput<T>): Promise<NexoraPlanResult<T>> {
  try {
    const result = await aiGateway.generate({
      taskType: input.task ?? "medium",
      userId: input.userId ?? undefined,
      projectId: input.projectId ?? undefined,
      flow: input.flow,
      brainName: input.brainName,
      rateLimit: input.rateLimit ?? false,
      request: {
        output: Output.object({ schema: input.schema }),
        system: input.system,
        prompt: input.prompt,
      },
    });
    let output = result.output as T | undefined;

    // Compat: quando o Núcleo interno responde (sem generateText), `output`
    // não é populado pelo AI SDK. Tentamos extrair um JSON válido do texto
    // e validar contra o schema antes de considerar vazio.
    if (output == null && typeof result.text === "string" && result.text.trim().length > 0) {
      const raw = result.text;
      const candidates: string[] = [];
      const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (fence?.[1]) candidates.push(fence[1]);
      const first = raw.indexOf("{");
      const last = raw.lastIndexOf("}");
      if (first !== -1 && last > first) candidates.push(raw.slice(first, last + 1));
      candidates.push(raw);
      for (const c of candidates) {
        try {
          const parsed = JSON.parse(c);
          const safe = input.schema.safeParse(parsed);
          if (safe.success) { output = safe.data as T; break; }
        } catch { /* try next */ }
      }
    }

    if (output == null) {
      const textLen = (result.text ?? "").length;
      const failedField =
        textLen === 0 ? "text:empty"
        : "output:schema_parse_failed";
      console.warn(
        `[nexora-core] plan() vazio brain=${input.brainName ?? "?"} flow=${input.flow ?? "?"} textLen=${textLen} failedField=${failedField} preview=${(result.text ?? "").slice(0, 200).replace(/\n/g, " ⏎ ")}`,
      );
      throw new Error(
        `NEXORA_CORE_EMPTY: núcleo retornou vazio (brain=${input.brainName ?? "?"} flow=${input.flow ?? "?"} textLen=${textLen} failedField=${failedField}).`,
      );
    }
    return { output };

  } catch (e) {
    if (NoObjectGeneratedError.isInstance(e)) {
      throw new Error("Não consegui interpretar o pedido. Mas eu deveria ter conseguido. Tente ser um pouco mais específico com o nome da seção, ou apenas diga 'mude tudo para verde'.");
    }
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("NEXORA_CORE_EMPTY_DETAILED")) {
      throw new Error(msg);
    }
    throw e;
  }
}

export const nexoraCore = { plan };
