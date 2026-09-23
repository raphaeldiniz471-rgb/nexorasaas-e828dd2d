/**
 * Intent Layer do Assistente — detecta deterministicamente o que o usuário
 * pediu (ensinar, exercitar, corrigir, resumir, traduzir, escrever, revisar,
 * ideias, roteiro, curso, avaliação, apostila) e entrega o conteúdo real
 * através do Generative Engine.
 *
 * O gate de nível é aplicado AQUI, no servidor, antes de qualquer geração.
 */
import type { AssistantPlan } from "./agent.server";
import { capabilityDeniedMessage, levelAllows, type AssistantCapability, type AssistantLevel } from "./levels";
import { generateContent, type GenerativeKind } from "./generative.server";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

type Detected = {
  capability: AssistantCapability;
  kind: GenerativeKind;
  /** anexa vídeos reais relacionados ao tema */
  videos?: boolean;
  /** entrega também em PDF */
  pdf?: boolean;
  intent: string;
};

/** Ordem importa: o padrão mais específico vence. */
const RULES: { test: RegExp; value: Detected }[] = [
  {
    test: /\b(corrij[ae]|corrigir|corrige|veja se acertei|minhas respostas)\b/,
    value: { capability: "grade_exercise", kind: "grade", intent: "corrigir_exercicios" },
  },
  {
    test: /\b(apostila|e-?book|ebook|material didatico|material de estudo|guia de estudo)\b/,
    value: { capability: "workbook_pdf", kind: "workbook", pdf: true, intent: "criar_apostila" },
  },
  {
    test: /\b(avaliacao|prova|simulado|gabarito)\b/,
    value: { capability: "assessment", kind: "assessment", intent: "criar_avaliacao" },
  },
  {
    test: /\b(curso de|curso completo|aulas sequenciais|modulos de|trilha de aprendizado)\b/,
    value: { capability: "course", kind: "course", videos: true, intent: "criar_curso" },
  },
  {
    test: /\b(exercicio|exercicios|questoes|atividades sobre)\b/,
    value: { capability: "exercise_basic", kind: "exercise", intent: "criar_exercicios" },
  },
  {
    test: /\b(roteiro|script de video|storyboard)\b/,
    value: { capability: "script", kind: "script", intent: "criar_roteiro" },
  },
  {
    test: /\b(traduz[ae]|traduzir|traducao|para (o )?(ingles|espanhol|frances|alemao|italiano|portugues)|em ingles|em espanhol)\b/,
    value: { capability: "translate", kind: "translate", intent: "traduzir" },
  },
  {
    test: /\b(resuma|resumir|resumo|sintetize|tldr)\b/,
    value: { capability: "summarize", kind: "summarize", intent: "resumir" },
  },
  {
    test: /\b(melhore|melhorar|revise|revisar|reescreva|ortografia|gramatica)\b/,
    value: { capability: "improve_text", kind: "improve_text", intent: "revisar_texto" },
  },
  {
    test: /\b(ideias|ideia de|sugestoes de|brainstorm|nomes para|sugira nomes)\b/,
    value: { capability: "ideas", kind: "ideas", intent: "gerar_ideias" },
  },
  {
    test: /\b(escreva|redija|crie um texto|faca um texto|monte um texto|post para|legenda para|e-?mail para|carta|artigo sobre|discurso)\b/,
    value: { capability: "write_text", kind: "write_text", intent: "escrever_texto" },
  },
  {
    test: /\b(quero aprender|me ensine|ensina|ensine|aula de|aula sobre|como estudar|me explique|explique|explica)\b/,
    value: { capability: "teach", kind: "teach", videos: true, intent: "ensinar" },
  },
  {
    test: /\b(videos?|video aula|videoaula|aula em video)\b/,
    value: { capability: "videos", kind: "answer", videos: true, intent: "buscar_videos" },
  },
];

export function detectIntent(message: string): Detected | null {
  const q = norm(message);
  for (const rule of RULES) if (rule.test.test(q)) return rule.value;
  return null;
}

/** Tema da mensagem, sem os verbos de comando. */
export function extractTopic(message: string): string {
  return message
    .replace(
      /^\s*(por favor,?\s*)?(me\s+)?(pode\s+)?(quero aprender|me ensine|ensine|ensina|me explique|explique|explica|resuma|resumir|traduza|traduzir|escreva|redija|crie|criar|monte|faca|faça|gere|gerar|sugira|corrija|corrige|revise|melhore)\s*(sobre|o|a|os|as|um|uma|me)?\s*/i,
      "",
    )
    .replace(/[?!.]+$/, "")
    .trim();
}

export type IntentTurnInput = {
  message: string;
  level: AssistantLevel;
  userId?: string | null;
  history?: { role: string; content: string }[];
  /** material anexado/pesquisado */
  material?: string;
};

/**
 * Resolve o turno quando há intenção generativa clara.
 * Devolve `null` quando a mensagem não se encaixa (o motor nativo segue o fluxo).
 */
export async function resolveIntentTurn(input: IntentTurnInput): Promise<AssistantPlan | null> {
  const detected = detectIntent(input.message);
  if (!detected) return null;

  if (!levelAllows(input.level, detected.capability)) {
    return {
      reply: `${capabilityDeniedMessage(detected.capability)}\n\nNo seu nível atual eu já explico o tema, dou exemplos e monto exercícios com gabarito.`,
      intent: `${detected.intent}_bloqueado`,
      actions: [],
      suggestions: [
        { label: "Fazer no nível atual", prompt: `Explique ${extractTopic(input.message) || "o tema"} com exemplos e exercícios.` },
        { label: "Ver planos", prompt: "Quais planos liberam esse recurso?" },
      ],
    };
  }

  const topic = extractTopic(input.message) || input.message.trim();
  const previous = [...(input.history ?? [])].reverse().find((t) => t.role === "assistant" && t.content.trim())?.content;
  const material =
    input.material ??
    (["grade", "summarize", "improve_text", "translate"].includes(detected.kind) ? previous : undefined);

  // CONTRATO DO PEDIDO: interpretação obrigatória + validação de coerência.
  const { buildRequestContract, contractPromptBlock, validateAgainstContract, contractClarification } =
    await import("./reliability/request-contract");
  const contract = buildRequestContract(
    input.message,
    (input.history ?? [])
      .filter((h) => h.role === "user" || h.role === "assistant")
      .map((h) => ({ role: h.role as "user" | "assistant", text: h.content })),
  );

  // BANCO DE CONHECIMENTO OPERACIONAL (NOKB): recupera o playbook da capacidade
  // identificada e injeta SOMENTE ele no prompt, com gate real de nível.
  const { resolveOperationalContext } = await import("./nokb/retrieval.server");
  const nokb = await resolveOperationalContext(
    null,
    input.message,
    input.level,
    { hasHistory: (input.history ?? []).length > 0 },
  );
  if (nokb && !nokb.allowed) {
    return {
      reply: `${capabilityDeniedMessage(detected.capability)}\n\nEssa entrega exige o nível ${nokb.playbook.capability.minLevel}. No nível atual eu explico o tema, dou exemplos e monto exercícios com gabarito.`,
      intent: `${detected.intent}_bloqueado`,
      actions: [],
      suggestions: [{ label: "Fazer no nível atual", prompt: `Explique ${extractTopic(input.message) || "o tema"} com exemplos e exercícios.` }],
    };
  }

  let text: string | null = null;
  let lastFailures: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const candidate = await generateContent({
      kind: detected.kind,
      level: input.level,
      userId: input.userId,
      userMessage: input.message,
      material,
      history: input.history,
      extraInstruction: [
        contractPromptBlock(contract),
        nokb?.promptBlock ?? "",
        attempt > 1 && lastFailures.length
          ? `A TENTATIVA ANTERIOR FOI DESCARTADA por: ${lastFailures.join("; ")}. Produza de novo respeitando o contrato.`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    });
    if (!candidate) break;
    const verdict = validateAgainstContract(contract, candidate);
    if (verdict.overallValid) {
      text = candidate;
      break;
    }
    lastFailures = verdict.failures;
  }

  if (!text && lastFailures.length > 0) {
    return {
      reply: contractClarification(contract),
      intent: `${detected.intent}_validacao_falhou`,
      actions: [],
      suggestions: [
        { label: "Tentar com mais detalhe", prompt: `${input.message} — foque exatamente nesse tema.` },
      ],
    };
  }
  if (!text) return null; // sem provider disponível: o motor nativo assume

  let reply = text;
  if (detected.videos) {
    const { findVideos, formatVideos } = await import("./videos.server");
    reply += formatVideos(await findVideos(topic, 3));
  }

  const actions = detected.pdf
    ? [{ type: "create_pdf" as const, title: topic.slice(0, 110) || "Material Nexora", content: text }]
    : [];

  return {
    reply,
    intent: detected.intent,
    actions,
    suggestions: [
      { label: "Exercícios com gabarito", prompt: `Crie exercícios com gabarito sobre ${topic}.` },
      { label: "Transformar em PDF", prompt: "Transforme esse conteúdo em PDF." },
    ],
  };
}
