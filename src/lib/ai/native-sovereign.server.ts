/**
 * Nexora — Native Sovereignty Layer.
 *
 * Garante que NENHUM fluxo do sistema dependa de IA externa para funcionar.
 * Quando não há provider configurado, quando o breaker abre, quando o saldo
 * acaba ou quando o modo nativo é forçado, esta camada responde de forma
 * determinística — sem rede, sem chave, sem custo.
 *
 * Contrato: `nativeSynthesize` NUNCA lança. Sempre devolve um texto útil.
 * Para requisições que esperam JSON, devolve JSON válido (objeto vazio +
 * marcador), permitindo que os geradores nativos da Nexora preencham os
 * defaults determinísticos em vez de quebrar.
 */

export type NativeMode = "native" | "hybrid";

/**
 * Modo de operação de IA.
 *  - `native`: nunca chama provider externo (soberania total).
 *  - `hybrid`: usa provider quando disponível e cai no nativo em qualquer falha.
 * Sem chaves configuradas, o modo é sempre `native`.
 */
export function resolveAiMode(): NativeMode {
  const raw = (process.env.NEXORA_AI_MODE ?? "").trim().toLowerCase();
  if (raw === "native" || raw === "off" || raw === "sovereign") return "native";
  const hasKey = !!process.env.OPENAI_API_KEY || !!process.env.ANTHROPIC_API_KEY;
  return hasKey ? "hybrid" : "native";
}

export function externalAiAvailable(): boolean {
  return resolveAiMode() === "hybrid";
}

type RequestLike = {
  system?: unknown;
  prompt?: unknown;
  messages?: Array<{ role?: string; content?: unknown }>;
};

function asText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === "object" && "text" in (part as Record<string, unknown>)
          ? String((part as { text?: unknown }).text ?? "")
          : "",
      )
      .join(" ");
  }
  return "";
}

/** Concatena todo o contexto textual da requisição (system + mensagens + prompt). */
export function flattenRequest(request: unknown): { system: string; user: string } {
  const req = (request ?? {}) as RequestLike;
  let system = typeof req.system === "string" ? req.system : "";
  let user = typeof req.prompt === "string" ? req.prompt : "";
  if (Array.isArray(req.messages)) {
    for (const m of req.messages) {
      const text = asText(m?.content);
      if (!text) continue;
      if (m?.role === "system") system += `\n${text}`;
      else user += `\n${text}`;
    }
  }
  return { system: system.trim(), user: user.trim() };
}

/** Detecta se o consumidor espera JSON de volta. */
export function expectsJson(request: unknown): boolean {
  const { system, user } = flattenRequest(request);
  const hay = `${system}\n${user}`;
  return /\bjson\b|responda apenas com|retorne (?:um )?(?:objeto|array)|```json|"schema"|\{\s*"/i.test(hay);
}

function lastUserQuestion(user: string): string {
  const lines = user
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.length ? lines[lines.length - 1].slice(0, 400) : "";
}

const NATIVE_NOTE =
  "Resposta gerada pelo motor nativo da Nexora (sem IA externa).";

/**
 * Síntese determinística de texto. Nunca lança.
 */
export function nativeSynthesize(input: {
  request: unknown;
  flow?: string | null;
  brainName?: string | null;
}): string {
  const { system, user } = flattenRequest(input.request);

  if (expectsJson(input.request)) {
    // JSON válido e neutro: os geradores nativos aplicam seus próprios defaults.
    return JSON.stringify({
      nativeFallback: true,
      engine: "nexora-native",
      flow: input.flow ?? null,
    });
  }

  const question = lastUserQuestion(user);
  const scope = (input.flow ?? input.brainName ?? "").toString().toLowerCase();

  if (/support|assistant|chat|atendimento|chatbot/.test(scope)) {
    return [
      question
        ? `Entendi seu pedido: “${question}”.`
        : "Estou aqui para ajudar com seus projetos, agenda e finanças.",
      "",
      "Posso seguir por aqui:",
      "• Criar ou evoluir um projeto no Criador de Projetos.",
      "• Editar textos, cores, imagens e seções pelo chat do projeto.",
      "• Consultar agenda, clientes e movimentações financeiras.",
      "",
      "Diga qual desses caminhos você quer e eu executo o próximo passo.",
      "",
      NATIVE_NOTE,
    ].join("\n");
  }

  if (/copy|texto|landing|brand|site|seo|marketing/.test(scope)) {
    return [
      question || "Proposta clara, benefício direto e um próximo passo objetivo.",
      "",
      "Estrutura sugerida: promessa principal, prova, benefícios concretos e chamada para ação.",
      "",
      NATIVE_NOTE,
    ].join("\n");
  }

  return [
    question
      ? `Pedido registrado: “${question}”. O motor nativo seguiu com a rota determinística.`
      : "O motor nativo seguiu com a rota determinística para esta operação.",
    "",
    system ? "As diretrizes internas foram aplicadas sem consulta externa." : "",
    NATIVE_NOTE,
  ]
    .filter(Boolean)
    .join("\n");
}
