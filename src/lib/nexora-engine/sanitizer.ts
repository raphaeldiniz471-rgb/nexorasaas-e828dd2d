/**
 * FINAL CONTENT SANITIZER + VALIDAÇÃO DE FRASES.
 *
 * Nenhum texto interno (briefing, raciocínio, nome de campo, instrução,
 * placeholder) pode chegar ao HTML. Nenhuma frase quebrada pode ser publicada.
 */

import { isUserProvided } from "./user-content";

/** Vazamento de conteúdo interno / meta / instrução. */
export const LEAK_PATTERNS: RegExp[] = [
  /identidade do neg[óo]cio/i,
  /objetivo principal\s*[:=]/i,
  /p[úu]blico(?:-alvo)? principal/i,
  /dados fornecidos/i,
  /informa[çc][õo]es (?:reais|fornecidas|do briefing)/i,
  /\bbriefing\b/i,
  /\bprompt\b/i,
  /n[ãa]o (?:foi|foram|est[áa]|est[ãa]o)?\s*informad[oa]s?/i,
  /n[ãa]o informad[oa]/i,
  /sem informa[çc][ãa]o dispon[íi]vel/i,
  /a definir|a combinar\b/i,
  /placeholder|lorem ipsum|exemplo de texto|texto de exemplo/i,
  /\bTODO\b|\bFIXME\b|\bXXX\b/,
  /content_requirements|conversion_role|visual_role|section(?:_|\s)?titles|contentNeeds|factsMissing|factsProvided/i,
  /\b(?:etapa|stage)\s*\d+\s*[—:-]/i,
  /siga as instru[çc][õo]es|conforme solicitado|de acordo com o pedido/i,
  /system prompt|llm|modelo de linguagem/i,
  /\[(?:nome|inserir|preencher|adicionar)[^\]]*\]/i,
  /\{\{.*?\}\}|\$\{.*?\}/,
  /assim que forem enviados/i,
  /nada é inventado/i,
  /obrigatoriamente/i,
  /escopo (?:e valor )?definid[oa]s?/i,
  /^(?:n[ãa]o|nunca|evite|crie|utilize|apresente|escolha)\s/i,

];

/** Frases genéricas que não sustentam nenhuma página. */
export const CLICHE_PATTERNS: RegExp[] = [
  /qualidade que voc[êe] merece/i,
  /clique aqui/i,
  /os melhores da cidade/i,
  /solu[çc][õo]es completas para voc[êe]/i,
  /bem-?vindo ao nosso site/i,
  /o melhor atendimento do mercado/i,
];

const CONNECTOR_START =
  /^(?:que|e|ou|mas|com|sem|para|por|de|da|do|das|dos|em|no|na|nos|nas|ao|aos|à|às|como|quando|se|pois|porque|ent[ãa]o|tamb[ée]m)\b/i;
const DANGLING_END = /\b(?:de|da|do|das|dos|em|no|na|para|por|com|sem|e|ou|que|a|o|as|os|ao|à|um|uma|the)\s*$/i;

export type TextIssue = { code: string; text: string; reason: string };

export type TextOpts = {
  kind?: "headline" | "title" | "body" | "label";
  minWords?: number;
  /** Texto veio do pedido do usuário: o filtro deixa de ser destrutivo. */
  userProvided?: boolean;
};

/** Um texto é publicável? */
export function validateText(raw: string, opts?: TextOpts): TextIssue[] {
  const t = (raw ?? "").trim();
  const kind = opts?.kind ?? "body";
  const issues: TextIssue[] = [];
  if (!t) return [{ code: "EMPTY_TEXT", text: raw, reason: "texto vazio" }];

  // PRIORIDADE 1 — conteúdo explícito do usuário nunca é descartado por ser
  // "curto" ou "genérico". Só vazamento real de conteúdo interno reprova.
  const userProvided = opts?.userProvided ?? isUserProvided(t);
  if (userProvided) {
    return LEAK_PATTERNS.some((rx) => rx.test(t))
      ? [{ code: "INTERNAL_LEAK", text: t, reason: "conteúdo interno detectado" }]
      : [];
  }

  for (const rx of LEAK_PATTERNS) {
    if (rx.test(t)) issues.push({ code: "INTERNAL_LEAK", text: t, reason: `conteúdo interno detectado (${rx.source.slice(0, 40)})` });
  }
  for (const rx of CLICHE_PATTERNS) {
    if (rx.test(t)) issues.push({ code: "CLICHE", text: t, reason: "frase genérica" });
  }

  const words = t.split(/\s+/).filter(Boolean);
  const minWords = opts?.minWords ?? (kind === "label" ? 1 : kind === "headline" ? 4 : 3);
  if (words.length < minWords) issues.push({ code: "FRAGMENT", text: t, reason: "texto curto demais para ter sentido" });
  if (kind !== "label" && CONNECTOR_START.test(t)) issues.push({ code: "FRAGMENT", text: t, reason: "frase começa no meio de uma ideia" });
  if (kind !== "label" && DANGLING_END.test(t.replace(/[.!?…]+$/, ""))) issues.push({ code: "FRAGMENT", text: t, reason: "frase termina sem completar a ideia" });
  if (/\s{3,}|\.{4,}|,,|—\s*—/.test(t)) issues.push({ code: "BROKEN", text: t, reason: "pontuação quebrada" });
  if (/[.,;:]\s*$/.test(t) && kind === "headline") issues.push({ code: "BROKEN", text: t, reason: "headline terminada em pontuação solta" });
  if (kind === "headline" && words.length > 18) issues.push({ code: "TOO_LONG", text: t, reason: "headline longa demais" });

  return issues;
}

export function isPublishable(raw: string, opts?: Parameters<typeof validateText>[1]): boolean {
  return validateText(raw, opts).length === 0;
}

/** Só o que passa fica; o resto vira string vazia (a seção decide o que fazer). */
export function sanitizeText(raw: string, opts?: Parameters<typeof validateText>[1]): string {
  return isPublishable(raw, opts) ? raw.trim() : "";
}

/** Auditoria final do HTML: nada interno pode ter escapado. */
export function auditHtmlLeaks(html: string): TextIssue[] {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
  const out: TextIssue[] = [];
  for (const rx of [...LEAK_PATTERNS, ...CLICHE_PATTERNS]) {
    const hit = text.match(rx);
    if (hit) out.push({ code: "INTERNAL_LEAK", text: hit[0], reason: `texto interno visível: "${hit[0]}"` });
  }
  return out;
}
