/**
 * Generative Engine do Assistente — produz o conteúdo pedido pelo usuário
 * (ensino, exercícios, correções, resumos, traduções, textos, ideias,
 * roteiros, aulas, avaliações, gabaritos, apostilas e análise de desempenho).
 *
 * Passa SEMPRE pelo gateway próprio da Nexora (`@/lib/ai/gateway.server`).
 * Quando não há provider externo disponível, devolve `null` e o chamador
 * entrega a versão determinística — nunca texto inventado nem mock.
 */
import type { AssistantLevel } from "./levels";

export type GenerativeKind =
  | "teach"
  | "exercise"
  | "grade"
  | "summarize"
  | "translate"
  | "write_text"
  | "improve_text"
  | "ideas"
  | "script"
  | "lesson"
  | "course"
  | "assessment"
  | "workbook"
  | "performance"
  | "answer"
  | "plan_steps";

const KIND_PROMPT: Record<GenerativeKind, string> = {
  teach: "Ensine o tema com linguagem clara e progressiva: comece pelo essencial, use um exemplo concreto e uma analogia do dia a dia, verifique o entendimento com 1 pergunta e feche com 2 exercícios curtos com resposta ao final.",
  exercise: "Crie exercícios do tema no nível pedido. Numere cada questão e, ao final, em uma seção separada chamada 'Gabarito', dê a resposta e a justificativa de cada uma.",
  grade: "Corrija as respostas do usuário questão por questão: certo/errado, o que faltou, a resposta correta e uma dica de estudo. Termine com o percentual de acerto e o que revisar.",
  summarize: "Resuma o conteúdo enviado preservando os fatos e números do próprio texto. Não acrescente informação que não esteja no material.",
  translate: "Traduza o texto fielmente, mantendo o sentido, o tom e os nomes próprios. Depois da tradução, liste apenas as escolhas de tradução que forem ambíguas.",
  write_text: "Escreva o texto solicitado, pronto para uso, no formato e no tom pedidos.",
  improve_text: "Revise o texto: entregue primeiro a versão corrigida e melhorada e depois uma lista curta do que foi ajustado (gramática, clareza, estrutura).",
  ideas: "Gere ideias concretas e aplicáveis para o pedido, cada uma com uma frase explicando por que funciona.",
  script: "Escreva o roteiro solicitado com blocos de tempo/cena, fala e indicação do que aparece em cada momento.",
  lesson: "Escreva o conteúdo completo desta aula: objetivo, explicação progressiva, exemplo resolvido, erros comuns e 3 exercícios com gabarito.",
  course: "Monte um curso sequencial: módulos em ordem, e em cada módulo as aulas com objetivo de aprendizagem, prática e critério para avançar.",
  assessment: "Crie uma avaliação com questões numeradas (mistura de múltipla escolha e abertas) e, em seção separada, o gabarito comentado e a pontuação de cada questão.",
  workbook: "Escreva uma apostila completa: sumário, capítulos com explicação e exemplos, exercícios por capítulo e gabarito final.",
  performance: "Analise o desempenho a partir dos dados fornecidos: pontos fortes, lacunas, prioridade de revisão e o próximo passo de estudo. Use apenas os dados dados.",
  answer: "Responda com precisão e profundidade adequada à pergunta.",
  plan_steps: "Divida o objetivo em etapas executáveis, em ordem, cada uma com o resultado esperado.",
};

const BASE_SYSTEM = `Você é o Assistente Nexora. Responde em português do Brasil, com precisão técnica e tom profissional e direto.
Domina todas as matérias (português, inglês, matemática, física, química, biologia, história, geografia, artes, educação física, computação, direito, finanças e outras) e nunca recusa um tema por "fora do escopo".
Regras invioláveis:
1. Nunca invente dados, estatísticas, estudos, citações, links ou fatos sobre o usuário.
2. Quando não tiver base suficiente, diga isso claramente.
3. Formato em markdown, sem preâmbulo, sem se apresentar, sem prometer o que não entregou na mesma resposta.
4. Responda exatamente o que foi pedido, sem trocar o assunto.`;

function taskTypeFor(level: AssistantLevel, kind: GenerativeKind): "simple" | "medium" | "complex" {
  if (level === "plus") return "complex";
  if (level === "medium") return kind === "answer" || kind === "summarize" ? "simple" : "medium";
  return "simple";
}

export type GenerateContentInput = {
  kind: GenerativeKind;
  userMessage: string;
  level: AssistantLevel;
  userId?: string | null;
  /** material do usuário, pesquisa, dados de desempenho etc. */
  material?: string;
  history?: { role: string; content: string }[];
  extraInstruction?: string;
};

/** Gera o conteúdo pedido. Devolve `null` quando não há IA externa disponível. */
export async function generateContent(input: GenerateContentInput): Promise<string | null> {
  let experienceInstruction = "";
  if (input.userId) {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { loadServerExperience, languageInstruction } = await import("@/lib/experience.server");
      const experience = await loadServerExperience(supabaseAdmin, input.userId);
      experienceInstruction = languageInstruction(experience.preferred_language, experience.display_name, experience.experience_style);
    } catch { /* mantém o idioma padrão */ }
  }
  const messages = [
    ...(input.history ?? [])
      .filter((h) => h.role === "user" || h.role === "assistant")
      .slice(-8)
      .map((h) => ({ role: h.role as "user" | "assistant", content: h.content.slice(0, 4000) })),
    {
      role: "user" as const,
      content: [
        input.userMessage,
        input.material ? `\n\nMATERIAL FORNECIDO:\n${input.material.slice(0, 12000)}` : "",
      ].join(""),
    },
  ];
  const system = [BASE_SYSTEM, experienceInstruction, KIND_PROMPT[input.kind], input.extraInstruction ?? ""].filter(Boolean).join("\n\n");
  try {
    const { externalAiAvailable } = await import("@/lib/ai/native-sovereign.server");
    if (externalAiAvailable()) {
      const { aiGateway } = await import("@/lib/ai/gateway.server");
      const res = await aiGateway.generate({
        userId: input.userId ?? null,
        taskType: taskTypeFor(input.level, input.kind),
        flow: `assistant_${input.kind}`,
        brainName: "assistant",
        useMemory: false,
        request: { system, messages } as never,
      });
      const text = (res.text ?? "").trim();
      if (text && res.model !== "nexora-native" && !/^\{\s*"?__native/i.test(text)) return text;
    }
  } catch {
    /* segue para o Lovable AI */
  }
  const { lovableGenerate } = await import("./lovable-ai.server");
  return lovableGenerate(system, messages);
}
