/**
 * NEXORA ASSISTANT — MEMÓRIA DE CONTEXTO DA CONVERSA + RESOLUÇÃO DE
 * REFERÊNCIAS E AMBIGUIDADE (puro, determinístico).
 *
 * Constrói um contexto estruturado a partir do histórico real de mensagens e
 * resolve pronomes/mensagens curtas ("isso", "e no mês passado?", "sim")
 * usando evidência do próprio diálogo — nunca por escolha arbitrária.
 */
import {
  analyzeMessage,
  norm,
  resolveTemporal,
  type AssistantIntent,
  type SemanticAnalysis,
  type TemporalRange,
} from "./semantic";

export type ConversationTurn = { role: "user" | "assistant"; text: string };

export type ConversationContext = {
  /** assunto atual derivado da última intenção significativa */
  topic: AssistantIntent | null;
  /** categorias financeiras mencionadas recentemente (mais recente primeiro) */
  categories: string[];
  /** período mencionado mais recentemente */
  temporal: TemporalRange | null;
  /** correções explícitas feitas pelo usuário */
  corrections: string[];
  /** última pergunta do assistente ainda pendente de resposta */
  pendingQuestion: string | null;
  lastUserMessage: string | null;
  lastAssistantMessage: string | null;
  turns: number;
};

export type Ambiguity = {
  kind: "unresolved_reference" | "unresolved_period" | "unresolved_target";
  question: string;
  options: string[];
};

export type ResolvedIntent = {
  analysis: SemanticAnalysis;
  context: ConversationContext;
  /** intenção efetiva após herdar contexto */
  intent: AssistantIntent;
  /** categorias efetivas (mensagem ou herdadas) */
  categories: string[];
  /** período efetivo (sempre definido para intenções financeiras) */
  temporal: TemporalRange | null;
  inherited: string[];
  ambiguity: Ambiguity | null;
};

const FINANCE_INTENTS: AssistantIntent[] = [
  "finance_spend_query",
  "finance_income_query",
  "finance_balance_query",
  "finance_analysis",
  "purchase_advice",
];

export function buildConversationContext(turns: ConversationTurn[], now: Date, timeZone?: string): ConversationContext {
  const ctx: ConversationContext = {
    topic: null,
    categories: [],
    temporal: null,
    corrections: [],
    pendingQuestion: null,
    lastUserMessage: null,
    lastAssistantMessage: null,
    turns: turns.length,
  };

  for (const turn of turns) {
    if (!turn.text.trim()) continue;
    if (turn.role === "assistant") {
      ctx.lastAssistantMessage = turn.text;
      ctx.pendingQuestion = turn.text.trim().endsWith("?") ? turn.text.trim() : null;
      const cats = analyzeMessage(turn.text, now, timeZone).entities.categories;
      for (const c of cats) if (!ctx.categories.includes(c)) ctx.categories.unshift(c);
      continue;
    }
    ctx.lastUserMessage = turn.text;
    const a = analyzeMessage(turn.text, now, timeZone);
    if (a.isCorrection) ctx.corrections.push(turn.text.trim());
    if (a.primaryIntent !== "general" && a.primaryIntent !== "confirmation" && a.primaryIntent !== "correction") {
      ctx.topic = a.primaryIntent;
    }
    for (const c of a.entities.categories) {
      ctx.categories = [c, ...ctx.categories.filter((x) => x !== c)];
    }
    if (a.temporal) ctx.temporal = a.temporal;
    if (ctx.pendingQuestion && turn.role === "user") ctx.pendingQuestion = null;
  }

  return ctx;
}

/**
 * Resolve a intenção real da mensagem atual combinando análise semântica e
 * contexto. Se sobrar ambiguidade capaz de mudar a resposta, devolve a
 * pergunta mínima necessária em `ambiguity`.
 */
export function resolveIntent(
  message: string,
  history: ConversationTurn[],
  now: Date,
  timeZone?: string,
): ResolvedIntent {
  const analysis = analyzeMessage(message, now, timeZone);
  const context = buildConversationContext(history, now, timeZone);
  const inherited: string[] = [];

  let intent = analysis.primaryIntent;
  const contextCue =
    analysis.references.length > 0 ||
    /^(e\b|entao\b|nesse caso\b|neste caso\b|quanto a\b|sobre isso\b)/.test(analysis.normalized) ||
    (analysis.temporal !== null && analysis.isShortFollowUp);
  const shouldInherit =
    intent === "confirmation" ||
    intent === "correction" ||
    (intent === "general" && analysis.isShortFollowUp && contextCue);
  if (shouldInherit && context.topic) {
    intent = context.topic;
    inherited.push(`intenção herdada do contexto (${context.topic})`);
  }

  let categories = analysis.entities.categories;
  if (categories.length === 0 && analysis.references.length > 0 && context.categories.length > 0) {
    categories = [context.categories[0]!];
    inherited.push(`referência "${analysis.references[0]}" resolvida como ${categories[0]}`);
  }

  let temporal = analysis.temporal;
  if (!temporal && FINANCE_INTENTS.includes(intent)) {
    if (context.temporal) {
      temporal = context.temporal;
      inherited.push(`período herdado do contexto (${context.temporal.label})`);
    } else {
      temporal = resolveTemporal("este mes", now, timeZone)!;
      temporal = { ...temporal, source: "default" };
      inherited.push("período assumido: este mês (padrão explicitado na resposta)");
    }
  }

  let ambiguity: Ambiguity | null = null;
  const unresolvedReference =
    analysis.references.length > 0 &&
    categories.length === 0 &&
    !context.topic &&
    !analysis.isConfirmation;
  if (unresolvedReference) {
    ambiguity = {
      kind: "unresolved_reference",
      question: `Só para eu não errar: a que exatamente você se refere com "${analysis.references[0]}"?`,
      options: [],
    };
  } else if (
    FINANCE_INTENTS.includes(intent) &&
    analysis.references.length > 0 &&
    context.categories.length > 1 &&
    analysis.entities.categories.length === 0
  ) {
    ambiguity = {
      kind: "unresolved_target",
      question: "Você quer ver esse valor de qual categoria?",
      options: context.categories.slice(0, 4),
    };
  }

  return { analysis, context, intent, categories, temporal, inherited, ambiguity };
}
