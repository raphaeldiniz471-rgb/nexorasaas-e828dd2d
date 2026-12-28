/**
 * NEXORA ASSISTANT — CONTRATO DE PEDIDO + VALIDAÇÃO DE COERÊNCIA
 * (puro, determinístico, testável — sem IA, sem rede).
 *
 * Fluxo obrigatório do Assistente: ENTENDER → PLANEJAR → EXECUTAR → VALIDAR → RESPONDER.
 *
 * 1. `buildRequestContract` interpreta o pedido ANTES da geração:
 *    intenção, objetivo, tema principal, formato pedido, restrições, contexto
 *    da conversa e saída esperada. Referências ("isso", "aquilo", "continue")
 *    são resolvidas pelo histórico real.
 * 2. `validateAgainstContract` faz uma segunda análise INDEPENDENTE da resposta
 *    gerada e mede aderência temática, de intenção, de formato, de instruções e
 *    de contexto. Resposta semanticamente desconectada é INVÁLIDA e não pode ser
 *    exibida.
 */

export type RequestFormat =
  | "apostila"
  | "resumo"
  | "tabela"
  | "plano"
  | "roteiro"
  | "codigo"
  | "lista"
  | "apresentacao"
  | "questoes"
  | "aula"
  | "curso"
  | "traducao"
  | "texto"
  | "livre";

export type RequestContract = {
  /** o que o usuário quer que aconteça */
  intent: string;
  /** objetivo em uma frase, derivado do próprio pedido */
  objective: string;
  /** tema principal (já com referências resolvidas pelo histórico) */
  mainTopic: string;
  /** termos centrais do tema, normalizados para comparação semântica */
  topicTerms: string[];
  requestedFormat: RequestFormat;
  constraints: string[];
  /** resumo do contexto herdado da conversa */
  context: string;
  expectedOutput: string;
  /** o tema veio do histórico (mensagem usava referência) */
  topicFromContext: boolean;
  /** mensagem original, preservada como autoridade */
  sourceMessage: string;
};

export type ContractVerdict = {
  intentMatch: number;
  topicMatch: number;
  formatMatch: number;
  instructionCompliance: number;
  contextCoherence: number;
  overallValid: boolean;
  /** motivos legíveis da falha, usados na regeneração controlada */
  failures: string[];
};

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

const STOP = new Set([
  "a", "ao", "aos", "as", "com", "como", "da", "das", "de", "do", "dos", "e", "em", "essa", "esse",
  "esta", "este", "eu", "foi", "me", "meu", "minha", "mais", "na", "nas", "no", "nos", "o", "os",
  "para", "pra", "por", "qual", "quais", "que", "quem", "quanto", "sobre", "um", "uma", "voce",
  "por favor", "favor", "agora", "bem", "muito", "tudo", "todo", "toda", "pode", "podes", "quero",
  "preciso", "gostaria", "fazer", "faca", "faz", "sendo", "ser", "tem", "ter", "seja", "sao",
  "depois", "antes", "entao", "assim", "tambem", "apenas", "somente", "bastante", "dele", "dela",
  // referências e metapalavras nunca são tema
  "isso", "isto", "aquilo", "aquele", "aquela", "disso", "nisso", "mesmo", "mesma", "tema", "temas",
  "assunto", "assuntos", "melhor", "detalhe", "detalhes", "coisa", "coisas",
]);

const COMMAND_VERBS = [
  "crie", "criar", "cria", "monte", "montar", "monta", "faca", "fazer", "gere", "gerar", "elabore",
  "elaborar", "escreva", "escrever", "redija", "redigir", "prepare", "preparar", "produza",
  "desenvolva", "explique", "explicar", "explica", "ensine", "ensinar", "ensina", "resuma",
  "resumir", "traduza", "traduzir", "corrija", "corrigir", "revise", "revisar", "liste", "listar",
  "compare", "comparar", "analise", "analisar", "continue", "continuar", "aprofunde", "aprofundar",
  "transforme", "transformar", "mostre", "mostrar", "diga", "fale", "sugira", "sugerir", "ajude",
];

const FORMAT_WORDS = [
  "apostila", "apostilas", "ebook", "resumo", "resumos", "tabela", "tabelas", "plano", "planos",
  "cronograma", "roteiro", "roteiros", "codigo", "script", "lista", "listas", "apresentacao",
  "slides", "questoes", "questao", "exercicio", "exercicios", "prova", "simulado", "avaliacao",
  "aula", "aulas", "curso", "cursos", "traducao", "texto", "textos", "material", "conteudo",
  "pdf", "documento", "artigo", "post", "email", "e-mail", "redacao",
];

const FORMAT_RULES: { format: RequestFormat; test: RegExp }[] = [
  { format: "apostila", test: /\b(apostila|apostilas|e-?book|material didatico|material de estudo)\b/ },
  { format: "questoes", test: /\b(questoes|questao|exercicio|exercicios|prova|simulado|avaliacao|gabarito)\b/ },
  { format: "curso", test: /\b(curso|cursos|trilha de|modulos)\b/ },
  { format: "aula", test: /\b(aula|aulas|videoaula)\b/ },
  { format: "tabela", test: /\b(tabela|tabelas|planilha|em formato de tabela)\b/ },
  { format: "codigo", test: /\b(codigo|code|script|funcao em|componente em|typescript|javascript|python|sql|html|css)\b/ },
  { format: "roteiro", test: /\b(roteiro|roteiros|storyboard|script de video)\b/ },
  { format: "apresentacao", test: /\b(apresentacao|slides|deck)\b/ },
  { format: "plano", test: /\b(plano|planos|cronograma|passo a passo|etapas de)\b/ },
  { format: "traducao", test: /\b(traduza|traduzir|traducao|para o ingles|em ingles|para o espanhol|em espanhol)\b/ },
  { format: "resumo", test: /\b(resumo|resuma|resumir|sintetize|tldr)\b/ },
  { format: "lista", test: /\b(lista|liste|listar|enumere|cite \d+|quais sao)\b/ },
  { format: "texto", test: /\b(texto|redacao|artigo|post|legenda|e-?mail|carta|discurso)\b/ },
];

const REFERENCE_RE =
  /\b(isso|isto|aquilo|esse assunto|este assunto|esse tema|aquele tema|o mesmo tema|nisso|disso|sobre isso|dele|dela)\b/;
const CONTINUATION_RE = /\b(continue|continuar|continua|aprofunde|aprofundar|explique melhor|detalhe mais|mais sobre|transforme em|converta em)\b/;

/** Reduz a palavra a um radical simples para comparação tolerante. */
function stem(word: string): string {
  let w = word;
  w = w.replace(/(coes|ções)$/, "cao");
  w = w.replace(/(mentes|mente)$/, "");
  w = w.replace(/(icos|icas|ico|ica)$/, "ic");
  w = w.replace(/(ais|eis|ois|is)$/, "l");
  w = w.replace(/(oes|aes|ns)$/, "");
  w = w.replace(/s$/, "");
  return w.slice(0, 6);
}

function contentTerms(text: string, extraDrop: string[] = []): string[] {
  const drop = new Set([...COMMAND_VERBS, ...extraDrop]);
  const words = norm(text)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const out: string[] = [];
  for (const w of words) {
    if (w.length < 4) continue;
    if (STOP.has(w) || drop.has(w)) continue;
    if (/^\d+$/.test(w) && w.length !== 4) continue; // mantém anos
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

export function detectFormat(message: string): RequestFormat {
  const t = norm(message);
  for (const rule of FORMAT_RULES) if (rule.test.test(t)) return rule.format;
  return "livre";
}

function detectConstraints(message: string): string[] {
  const t = norm(message);
  const out: string[] = [];
  for (const m of t.matchAll(/\bsem ([a-z0-9\s]{3,28})/g)) out.push(`não incluir: ${m[1]!.trim()}`);
  for (const m of t.matchAll(/\b(?:no maximo|ate) (\d+) ?(palavras|linhas|itens|paginas|questoes|secoes)?/g))
    out.push(`limite de ${m[1]} ${m[2] ?? "itens"}`);
  for (const m of t.matchAll(/\b(\d+)\s+(questoes|itens|secoes|paragrafos|topicos|capitulos|modulos|aulas)\b/g))
    out.push(`quantidade pedida: ${m[1]} ${m[2]}`);
  if (/\bem ingles\b|\bin english\b/.test(t)) out.push("responder em inglês");
  if (/\bem espanhol\b/.test(t)) out.push("responder em espanhol");
  if (/\bcurto|breve|resumidamente\b/.test(t)) out.push("resposta curta");
  return out;
}

function expectedOutputFor(format: RequestFormat, topic: string): string {
  switch (format) {
    case "apostila":
      return `material de estudo estruturado sobre ${topic}, com sumário, capítulos e exercícios`;
    case "questoes":
      return `questões numeradas sobre ${topic} com gabarito`;
    case "curso":
      return `curso sequencial sobre ${topic}, com módulos e aulas`;
    case "aula":
      return `aula estruturada sobre ${topic}, com objetivo, explicação e prática`;
    case "tabela":
      return `tabela comparativa sobre ${topic}`;
    case "codigo":
      return `código funcional relacionado a ${topic}`;
    case "roteiro":
      return `roteiro com blocos/cenas sobre ${topic}`;
    case "apresentacao":
      return `apresentação estruturada em slides sobre ${topic}`;
    case "plano":
      return `plano em etapas sobre ${topic}`;
    case "traducao":
      return `tradução fiel do conteúdo indicado`;
    case "resumo":
      return `resumo objetivo sobre ${topic}`;
    case "lista":
      return `lista de itens sobre ${topic}`;
    case "texto":
      return `texto pronto para uso sobre ${topic}`;
    default:
      return `resposta direta e correta sobre ${topic}`;
  }
}

function intentFor(format: RequestFormat, message: string): string {
  const t = norm(message);
  if (/\?\s*$/.test(message.trim()) && format === "livre") return "responder_pergunta";
  if (format === "traducao") return "traduzir";
  if (format === "resumo") return "resumir";
  if (format === "codigo") return "produzir_codigo";
  if (["apostila", "questoes", "curso", "aula", "apresentacao"].includes(format)) return "criar_material_didatico";
  if (format === "plano") return "planejar";
  if (/\b(explique|explica|ensine|ensina|o que e|como funciona|por que)\b/.test(t)) return "explicar";
  if (format === "livre") return "responder_pergunta";
  return "criar_conteudo";
}

export type ContractHistoryTurn = { role: "user" | "assistant"; text: string };

/**
 * Interpreta o pedido antes da geração. O tema é resolvido pelo histórico
 * quando a mensagem usa referência ("faça uma apostila sobre isso").
 */
export function buildRequestContract(
  message: string,
  history: ContractHistoryTurn[] = [],
): RequestContract {
  const clean = message.trim();
  const t = norm(clean);
  const format = detectFormat(clean);
  const formatDrop = FORMAT_WORDS;

  let topicTerms = contentTerms(clean, formatDrop);
  let mainTopic = clean.replace(/[?!.]+$/, "").trim();
  let topicFromContext = false;
  const usesReference = REFERENCE_RE.test(t) || CONTINUATION_RE.test(t);

  if (topicTerms.length === 0 || usesReference) {
    const previousUser = [...history].reverse().find((h) => h.role === "user" && h.text.trim());
    const inheritedSource = previousUser?.text ?? "";
    const inheritedTerms = contentTerms(inheritedSource, formatDrop);
    if (inheritedTerms.length > 0) {
      topicFromContext = true;
      mainTopic = topicTerms.length > 0 ? `${mainTopic} (${inheritedSource.trim()})` : inheritedSource.trim();
      topicTerms = [...new Set([...topicTerms, ...inheritedTerms])];
    }
  }

  const context = history.length
    ? `${history.length} mensagem(ns) anteriores; tema herdado: ${topicFromContext ? "sim" : "não"}`
    : "primeira mensagem da conversa";

  const topicLabel = topicTerms.length ? topicTerms.slice(0, 6).join(" ") : mainTopic;

  return {
    intent: intentFor(format, clean),
    objective: `atender exatamente: "${clean.slice(0, 200)}"`,
    mainTopic,
    topicTerms,
    requestedFormat: format,
    constraints: detectConstraints(clean),
    context,
    expectedOutput: expectedOutputFor(format, topicLabel),
    topicFromContext,
    sourceMessage: clean,
  };
}

/** Bloco textual injetado no prompt: a interpretação é requisito, não sugestão. */
export function contractPromptBlock(contract: RequestContract): string {
  return `CONTRATO DO PEDIDO (requisito obrigatório da resposta):
- intenção: ${contract.intent}
- objetivo: ${contract.objective}
- tema principal: ${contract.mainTopic}
- termos centrais que a resposta deve tratar: ${contract.topicTerms.slice(0, 10).join(", ") || "os do próprio pedido"}
- formato pedido: ${contract.requestedFormat}
- saída esperada: ${contract.expectedOutput}
- restrições: ${contract.constraints.length ? contract.constraints.join("; ") : "nenhuma explícita"}
- contexto: ${contract.context}

A resposta precisa permanecer nesse tema e nesse formato. Trocar o assunto, o domínio ou o formato é falha grave: prefira dizer que precisa de um detalhe a responder outra coisa.`;
}

const HONEST_LIMITS = [
  "nao consegui confirmar",
  "nao encontrei dados",
  "preciso de um detalhe",
  "poderia especificar",
  "so para eu nao errar",
];

/** Comprimento mínimo esperado quando o pedido é de criação de conteúdo. */
const MIN_CREATION_LENGTH: Partial<Record<RequestFormat, number>> = {
  apostila: 6500,
  curso: 300,
  aula: 200,
  texto: 200,
  apresentacao: 200,
  roteiro: 200,
};

const FORMAT_SIGNALS: Partial<Record<RequestFormat, (a: string, raw: string) => boolean>> = {
  apostila: (a, raw) =>
    raw.length >= 6500 && /(^|\n)\s*(#{1,3}\s|\d+[.)]\s|capitulo|sumario|unidade|modulo)/m.test(a),
  questoes: (a) => /(^|\n)\s*(\d+[.)]|questao\s*\d)/m.test(a),
  curso: (a) => /(modulo|aula|unidade|etapa)\s*\d|(^|\n)\s*\d+[.)]/m.test(a),
  aula: (a) => /(objetivo|introducao|exemplo|pratica|exercicio)/.test(a),
  tabela: (a) => /\|.*\|/.test(a) || /(^|\n)\s*[-•]\s.*[:—-]/m.test(a),
  codigo: (a, raw) => /```/.test(raw) || /[;{}=]\s*$/m.test(raw),
  roteiro: (a) => /(cena|bloco|\d{1,2}:\d{2}|abertura|encerramento|narrador)/.test(a),
  apresentacao: (a) => /(slide|\d+[.)]\s)/.test(a),
  plano: (a) => /(etapa|passo|semana|dia \d|fase)\s*\d|(^|\n)\s*\d+[.)]/m.test(a),
  lista: (a) => /(^|\n)\s*([-•*]|\d+[.)])\s/m.test(a),
  resumo: (a, raw) => raw.length <= 6000,
};

/**
 * Segunda análise independente: compara pedido, contrato e resposta.
 * Resposta semanticamente desconectada recebe `overallValid: false`.
 */
export function validateAgainstContract(contract: RequestContract, answer: string): ContractVerdict {
  const raw = (answer ?? "").trim();
  const a = norm(raw);
  const failures: string[] = [];

  if (raw.length < 2) {
    return {
      intentMatch: 0, topicMatch: 0, formatMatch: 0, instructionCompliance: 0, contextCoherence: 0,
      overallValid: false, failures: ["resposta vazia"],
    };
  }

  // Admitir limitação de forma honesta é uma resposta coerente e permitida.
  if (HONEST_LIMITS.some((p) => a.includes(p)) && raw.length <= 600) {
    return {
      intentMatch: 1, topicMatch: 1, formatMatch: 1, instructionCompliance: 1, contextCoherence: 1,
      overallValid: true, failures: [],
    };
  }

  // ---- tema ----
  // Texto sem acentos mas COM quebras de linha: os sinais de formato são estruturais.
  const flat = raw.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const answerStems = new Set(
    a.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length >= 4).map(stem),
  );
  const terms = contract.topicTerms;
  let matched = 0;
  for (const term of terms) if (answerStems.has(stem(term))) matched += 1;
  const topicMatch = terms.length === 0 ? 1 : matched / terms.length;
  const required = terms.length <= 2 ? terms.length : Math.max(2, Math.ceil(terms.length * 0.34));
  const topicOk = terms.length === 0 || matched >= required;
  if (!topicOk) failures.push(`a resposta não trata o tema pedido (${terms.slice(0, 5).join(", ")})`);

  // ---- formato ----
  const signal = FORMAT_SIGNALS[contract.requestedFormat];
  const formatOk = !signal || signal(flat, raw);
  const formatMatch = formatOk ? 1 : 0;
  if (!formatOk) failures.push(`o formato pedido (${contract.requestedFormat}) não foi entregue`);

  // ---- intenção ----
  const creation = ["criar_material_didatico", "criar_conteudo", "planejar", "produzir_codigo"].includes(contract.intent);
  const minLength = MIN_CREATION_LENGTH[contract.requestedFormat] ?? 40;
  const intentOk = !creation || raw.length >= minLength;
  const intentMatch = intentOk ? 1 : 0.2;
  if (!intentOk) failures.push("pedido de criação respondido sem o conteúdo criado");

  // ---- instruções/restrições ----
  let instructionCompliance = 1;
  for (const c of contract.constraints) {
    const forbidden = /^não incluir: (.+)$/.exec(c);
    if (forbidden) {
      const target = norm(forbidden[1]!);
      if (target.length >= 4 && a.includes(target)) {
        instructionCompliance = 0.4;
        failures.push(`restrição desrespeitada (${c})`);
      }
    }
    if (c === "responder em inglês" && /\b(voce|nao|para o|com o|que a)\b/.test(a) && !/\bthe\b/.test(a)) {
      instructionCompliance = 0.4;
      failures.push("resposta não está em inglês como pedido");
    }
  }

  // ---- coerência de contexto ----
  const contextCoherence = contract.topicFromContext ? (topicOk ? 1 : 0) : topicOk ? 1 : 0.4;
  if (contract.topicFromContext && !topicOk)
    failures.push("referência do usuário resolvida para o assunto errado");

  const overallValid =
    topicOk && formatOk && intentOk && instructionCompliance >= 0.7 && contextCoherence >= 0.7;

  return {
    intentMatch,
    topicMatch: Math.round(topicMatch * 100) / 100,
    formatMatch,
    instructionCompliance,
    contextCoherence,
    overallValid,
    failures,
  };
}

/** Resposta curta quando todas as tentativas falham: pede só o necessário. */
export function contractClarification(contract: RequestContract): string {
  const tema = contract.topicTerms.slice(0, 4).join(", ");
  return `Não quero te entregar algo fora do que você pediu. Confirma para mim o essencial: o tema exato${tema ? ` (entendi: ${tema})` : ""} e o formato que você quer (${contract.requestedFormat === "livre" ? "resumo, apostila, lista, tabela..." : contract.requestedFormat}). Com isso eu produzo na hora.`;
}
