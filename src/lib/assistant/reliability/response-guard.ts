/**
 * NEXORA ASSISTANT — RESPONSE_GUARD (puro, determinístico).
 *
 * Camada obrigatória de validação da resposta candidata:
 *  - verifica números/valores contra as evidências (NÍVEL 1/2)
 *  - detecta alegação de ação executada sem confirmação técnica
 *  - detecta contradição com as evidências e com o contexto
 *  - detecta resposta que não atende à intenção detectada
 *  - detecta vazamento de raciocínio interno
 *
 * Quando bloqueia, informa o motivo e a estratégia de reconstrução.
 */
import type { EvidenceFact } from "./evidence.server";
import type { ResolvedIntent } from "./context";

export type GuardIssue = {
  code:
    | "unverified_number"
    | "unconfirmed_action"
    | "contradiction_no_data"
    | "contradiction_has_data"
    | "intent_mismatch"
    | "irrelevant_answer"
    | "leaked_reasoning"
    | "empty_answer";
  detail: string;
};

export type GuardVerdict = {
  ok: boolean;
  issues: GuardIssue[];
};

export type GuardInput = {
  answer: string;
  resolved: ResolvedIntent;
  facts: EvidenceFact[];
  hasAnyData: boolean;
  /** números informados pelo próprio usuário na conversa (NÍVEL 2) */
  userNumbers: number[];
  /** ações efetivamente confirmadas pelo backend neste turno */
  executedActions: string[];
};

const ACTION_CLAIMS = [
  "pronto, foi feito",
  "pronto! foi feito",
  "já criei",
  "criei para voce",
  "criei para você",
  "agendei",
  "atualizei",
  "excluí",
  "exclui",
  "enviei",
  "configurei",
  "salvei",
  "cadastrei",
  "executei",
  "concluí a acao",
  "concluí a ação",
];

const NO_DATA_CLAIMS = [
  "nao encontrei dados",
  "não encontrei dados",
  "nao ha dados",
  "não há dados",
  "sem dados suficientes",
  "ainda nao encontrei dados",
  "ainda não encontrei dados",
];

const LEAKS = ["como assistente de ia", "meu raciocinio interno", "passo 1: interpretar", "response_guard", "system prompt", "cadeia de pensamento"];

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const TOPIC_STOP_WORDS = new Set([
  "a", "ao", "aos", "as", "com", "como", "da", "das", "de", "do", "dos", "e", "em", "essa", "esse",
  "eu", "foi", "me", "meu", "minha", "na", "nas", "no", "nos", "o", "os", "para", "por", "qual", "que",
  "quem", "quanto", "sobre", "um", "uma", "voce", "é", "e", "explique", "fale", "mostre", "diga",
]);

function topicTerms(text: string): string[] {
  return norm(text)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 4 && !TOPIC_STOP_WORDS.has(word) && !/^\d+$/.test(word));
}

function isTransformativeQuestion(text: string): boolean {
  return /\b(traduza|traduzir|corrija|reescreva|resuma|conjugue|complete|transforme|pronuncie)\b/.test(norm(text));
}

/** Extrai todos os números "afirmados" na resposta (dinheiro, percentuais, contagens). */
export function extractAnswerNumbers(answer: string): number[] {
  const out: number[] = [];
  for (const m of answer.matchAll(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?|\d+(?:\.\d{1,2})?)/gi)) {
    const raw = m[1]!;
    const value = raw.includes(",")
      ? Number(raw.replace(/\./g, "").replace(",", "."))
      : Number(raw.replace(/\.(?=\d{3}\b)/g, ""));
    if (Number.isFinite(value)) out.push(Math.round(value * 100) / 100);
  }
  return out;
}

function allowedNumbers(facts: EvidenceFact[], userNumbers: number[], resolved: ResolvedIntent): Set<number> {
  const set = new Set<number>();
  const add = (n: number) => set.add(Math.round(n * 100) / 100);
  for (const f of facts) for (const n of f.numbers) add(n);
  for (const n of userNumbers) add(n);
  for (const n of resolved.analysis.entities.quantities) add(n);
  // datas/anos do período consultado são verificáveis
  if (resolved.temporal) {
    for (const part of [resolved.temporal.start, resolved.temporal.end]) {
      for (const seg of part.split("-")) add(Number(seg));
    }
  }
  return set;
}

export function runResponseGuard(input: GuardInput): GuardVerdict {
  const issues: GuardIssue[] = [];
  const answer = input.answer.trim();
  const t = norm(answer);

  if (answer.length < 2) {
    issues.push({ code: "empty_answer", detail: "resposta vazia" });
    return { ok: false, issues };
  }

  if (LEAKS.some((l) => t.includes(l)))
    issues.push({ code: "leaked_reasoning", detail: "resposta expõe processo interno" });

  // A prova numérica rígida vale para dados privados da conta, não para fatos
  // acadêmicos (anos históricos, constantes, fórmulas ou resultados gerais).
  if (input.resolved.analysis.requiredData.length > 0) {
    const allowed = allowedNumbers(input.facts, input.userNumbers, input.resolved);
    for (const n of extractAnswerNumbers(answer)) {
      if (n <= 12 && Number.isInteger(n)) continue; // ordinais/listas curtas
      if (allowed.has(n)) continue;
      const near = [...allowed].some((a) => Math.abs(a - n) <= 0.02);
      if (near) continue;
      issues.push({ code: "unverified_number", detail: `número sem evidência: ${n}` });
    }
  }

  if (input.executedActions.length === 0 && ACTION_CLAIMS.some((c) => t.includes(norm(c))))
    issues.push({ code: "unconfirmed_action", detail: "afirma execução sem confirmação do backend" });

  const claimsNoData = NO_DATA_CLAIMS.some((c) => t.includes(norm(c)));
  if (claimsNoData && input.hasAnyData)
    issues.push({ code: "contradiction_no_data", detail: "nega dados existentes nas evidências" });
  if (!input.hasAnyData && !claimsNoData && input.resolved.analysis.requiredData.length > 0)
    issues.push({ code: "contradiction_has_data", detail: "responde com dados inexistentes" });

  const financeIntent = input.resolved.intent.startsWith("finance") || input.resolved.intent === "purchase_advice";
  if (financeIntent && input.hasAnyData && !/\d/.test(answer))
    issues.push({ code: "intent_mismatch", detail: "pergunta numérica respondida sem números" });

  // Respostas extensas precisam manter ao menos um termo central da pergunta.
  // A regra é conservadora para não bloquear respostas curtas, traduções ou cálculos.
  const questionTerms = topicTerms(input.resolved.analysis.question);
  const answerTerms = new Set(topicTerms(answer));
  if (
    input.resolved.intent === "general" &&
    answer.length >= 180 &&
    questionTerms.length > 0 &&
    !isTransformativeQuestion(input.resolved.analysis.question) &&
    !questionTerms.some((term) => answerTerms.has(term))
  ) {
    issues.push({ code: "irrelevant_answer", detail: "resposta extensa sem relação semântica com a pergunta atual" });
  }

  return { ok: issues.length === 0, issues };
}

/** Mensagem honesta quando falta evidência (nunca inventa valores). */
export function missingDataAnswer(missing: string[], periodLabel?: string): string {
  const what = missing.length ? missing.join(", ") : "os dados necessários";
  const when = periodLabel ? ` referente a ${periodLabel}` : "";
  return `Não consegui confirmar isso: não encontrei ${what}${when} na sua conta da Nexora. Assim que esses dados existirem, eu respondo com os números reais.`;
}
