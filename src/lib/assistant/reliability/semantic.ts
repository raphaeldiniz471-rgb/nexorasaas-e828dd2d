/**
 * NEXORA ASSISTANT — ANALISADOR SEMÂNTICO (puro, determinístico, testável).
 *
 * Interpreta a mensagem ANTES de qualquer geração de resposta:
 * intenção principal/secundária, entidades, referências, período temporal,
 * correções explícitas, confirmações e ambiguidade.
 *
 * Nada de IA aqui: classificação determinística e auditável.
 */

export type AssistantIntent =
  | "finance_spend_query"
  | "finance_income_query"
  | "finance_balance_query"
  | "finance_analysis"
  | "purchase_advice"
  | "schedule_query"
  | "projects_query"
  | "sales_query"
  | "sites_query"
  | "platform_question"
  | "action_request"
  | "correction"
  | "confirmation"
  | "general";

export type TemporalRange = {
  label: string;
  /** YYYY-MM-DD inclusivo */
  start: string;
  /** YYYY-MM-DD inclusivo */
  end: string;
  source: "explicit" | "default";
};

export type SemanticAnalysis = {
  raw: string;
  normalized: string;
  primaryIntent: AssistantIntent;
  secondaryIntents: AssistantIntent[];
  /** pergunta real reescrita de forma objetiva quando possível */
  question: string;
  entities: {
    categories: string[];
    people: string[];
    money: number[];
    percentages: number[];
    quantities: number[];
    dates: string[];
  };
  /** pronomes/referências não resolvidas ("isso", "esse", "o primeiro") */
  references: string[];
  temporal: TemporalRange | null;
  isCorrection: boolean;
  isConfirmation: boolean;
  isShortFollowUp: boolean;
  /** dados que a resposta exigirá */
  requiredData: Array<"finance_transactions" | "appointments" | "projects" | "sales" | "sites" | "platform_kb">;
  reasons: string[];
};

export const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

const has = (t: string, words: string[]) => words.some((w) => t.includes(w));
const hasWholePhrase = (t: string, words: string[]) =>
  words.some((word) => new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(t));

/** Categorias financeiras canônicas (slug → sinônimos falados) */
export const CATEGORY_LEXICON: Record<string, string[]> = {
  alimentacao: ["alimentacao", "comida", "mercado", "supermercado", "restaurante", "ifood", "lanche", "padaria"],
  transporte: ["transporte", "uber", "99", "gasolina", "combustivel", "onibus", "metro", "estacionamento"],
  moradia: ["moradia", "aluguel", "condominio", "casa", "luz", "agua", "energia", "internet"],
  saude: ["saude", "medico", "farmacia", "remedio", "plano de saude", "dentista", "academia"],
  educacao: ["educacao", "curso", "faculdade", "escola", "livro", "mensalidade"],
  lazer: ["lazer", "cinema", "streaming", "netflix", "spotify", "jogo", "bar", "festa"],
  compras: ["compras", "roupa", "shopping", "eletronico", "celular", "presente"],
  assinaturas: ["assinatura", "assinaturas", "mensalidade de app", "subscription"],
  viagens: ["viagem", "viagens", "passagem", "hotel", "airbnb"],
  transferencias: ["transferencia", "transferencias", "pix enviado", "ted", "doc"],
  impostos: ["imposto", "impostos", "das", "irpf", "tributo"],
  servicos: ["servico", "servicos", "manutencao", "conserto"],
  outros: ["outros"],
};

const SPEND = ["gastei", "gasto", "gastos", "gastando", "despesa", "despesas", "saida", "saidas", "paguei", "pagamentos", "quanto foi", "quanto deu"];
const INCOME = ["recebi", "receita", "receitas", "entrada", "entradas", "ganhei", "faturei", "salario"];
const BALANCE = ["saldo", "sobrou", "quanto tenho", "quanto sobra", "disponivel"];
const FIN_ANALYSIS = ["gastando demais", "onde estou gastando", "onde gasto", "analise financeira", "economizar", "cortar gastos", "meu orcamento", "orcamento", "aumentou meu gasto", "compare meus gastos", "resumo financeiro"];
const PURCHASE = ["vale a pena", "posso comprar", "devo comprar", "consigo comprar", "cabe no meu orcamento"];
const SCHEDULE = ["agenda", "compromisso", "compromissos", "reuniao", "reunioes", "agendado", "agendamento", "meus horarios"];
const PROJECTS = ["projeto", "projetos", "tarefa", "tarefas", "progresso"];
const SALES = ["venda", "vendas", "faturamento", "pagamento recebido", "pix recebido"];
const SITES = ["site", "sites", "pagina publicada", "paginas publicadas", "publiquei"];
const PLATFORM = ["nexora", "ai builder", "credito", "creditos", "meu plano", "plano pro", "assinatura", "trial", "dominio", "publicar site"];
const ACTION = ["crie", "criar", "adicione", "adicionar", "agende", "agendar", "me lembre", "lembrete", "automatize", "conclua", "concluir", "marque como", "exclua", "excluir", "apague", "atualize", "renomeie", "salve", "envie", "cadastre"];
const CORRECTION = ["esta errado", "está errado", "nao foi isso", "nao e isso", "voce entendeu errado", "entendeu errado", "eu quis dizer", "quis dizer", "corrigindo", "errado isso"];
const CONFIRMATION = ["sim", "pode", "pode sim", "isso", "isso mesmo", "faz isso", "manda", "ok", "beleza", "confirmo", "nao", "nao quero"];
const REFERENCE_WORDS = ["isso", "isto", "esse", "essa", "este", "esta", "aquele", "aquela", "aquilo", "o primeiro", "o segundo", "o ultimo", "ele", "ela", "dele", "dela", "lá", "la"];

const MONTHS = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Data no fuso do usuário (default America/Sao_Paulo) como Y/M/D reais. */
export function zonedParts(now: Date, timeZone = "America/Sao_Paulo") {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const [y, m, d] = fmt.format(now).split("-").map((n) => Number(n));
  return { year: y!, month: m!, day: d! };
}

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function shiftDay(y: number, m: number, d: number, delta: number) {
  const t = new Date(Date.UTC(y, m - 1, d));
  t.setUTCDate(t.getUTCDate() + delta);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** Resolve expressões temporais usando a data oficial do sistema + fuso. */
export function resolveTemporal(text: string, now: Date, timeZone?: string): TemporalRange | null {
  const t = norm(text);
  const { year, month, day } = zonedParts(now, timeZone);

  if (has(t, ["hoje"])) return { label: "hoje", start: iso(year, month, day), end: iso(year, month, day), source: "explicit" };
  if (has(t, ["ontem"])) {
    const p = shiftDay(year, month, day, -1);
    return { label: "ontem", start: iso(p.y, p.m, p.d), end: iso(p.y, p.m, p.d), source: "explicit" };
  }
  if (has(t, ["amanha"])) {
    const p = shiftDay(year, month, day, 1);
    return { label: "amanhã", start: iso(p.y, p.m, p.d), end: iso(p.y, p.m, p.d), source: "explicit" };
  }
  if (has(t, ["semana passada", "ultima semana"])) {
    const a = shiftDay(year, month, day, -13);
    const b = shiftDay(year, month, day, -7);
    return { label: "semana passada", start: iso(a.y, a.m, a.d), end: iso(b.y, b.m, b.d), source: "explicit" };
  }
  if (has(t, ["esta semana", "essa semana", "nesta semana"])) {
    const a = shiftDay(year, month, day, -6);
    return { label: "últimos 7 dias", start: iso(a.y, a.m, a.d), end: iso(year, month, day), source: "explicit" };
  }
  if (has(t, ["mes passado", "ultimo mes", "mes anterior"])) {
    const m = month === 1 ? 12 : month - 1;
    const y = month === 1 ? year - 1 : year;
    return { label: "mês passado", start: iso(y, m, 1), end: iso(y, m, lastDay(y, m)), source: "explicit" };
  }
  if (has(t, ["proximo mes"])) {
    const m = month === 12 ? 1 : month + 1;
    const y = month === 12 ? year + 1 : year;
    return { label: "próximo mês", start: iso(y, m, 1), end: iso(y, m, lastDay(y, m)), source: "explicit" };
  }
  if (has(t, ["este mes", "esse mes", "neste mes", "no mes", "mes atual"])) {
    return { label: "este mês", start: iso(year, month, 1), end: iso(year, month, day), source: "explicit" };
  }
  if (has(t, ["este ano", "esse ano", "no ano"])) {
    return { label: "este ano", start: iso(year, 1, 1), end: iso(year, month, day), source: "explicit" };
  }
  if (has(t, ["recentemente", "ultimos dias", "ultimamente"])) {
    const a = shiftDay(year, month, day, -29);
    return { label: "últimos 30 dias", start: iso(a.y, a.m, a.d), end: iso(year, month, day), source: "explicit" };
  }
  const monthIdx = MONTHS.findIndex((m) => t.includes(`em ${m}`) || t.includes(`de ${m}`) || t.includes(` ${m} `));
  if (monthIdx >= 0) {
    const m = monthIdx + 1;
    const y = m > month ? year - 1 : year;
    return { label: MONTHS[monthIdx]!, start: iso(y, m, 1), end: iso(y, m, lastDay(y, m)), source: "explicit" };
  }
  return null;
}

function extractNumbers(raw: string) {
  const money: number[] = [];
  const percentages: number[] = [];
  const quantities: number[] = [];
  const moneyRe = /(?:r\$\s*)([\d.]+(?:,\d{1,2})?)/gi;
  for (const m of raw.matchAll(moneyRe)) money.push(Number(m[1]!.replace(/\./g, "").replace(",", ".")));
  for (const m of raw.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)) percentages.push(Number(m[1]!.replace(",", ".")));
  for (const m of raw.matchAll(/\b(\d{1,6}(?:[.,]\d+)?)\b/g)) {
    const n = Number(m[1]!.replace(/\./g, "").replace(",", "."));
    if (Number.isFinite(n)) quantities.push(n);
  }
  return { money, percentages, quantities };
}

function extractCategories(t: string): string[] {
  const out: string[] = [];
  for (const [slug, words] of Object.entries(CATEGORY_LEXICON)) {
    if (words.some((w) => t.includes(w))) out.push(slug);
  }
  return out;
}

export function analyzeMessage(message: string, now: Date, timeZone?: string): SemanticAnalysis {
  const t = norm(message);
  const reasons: string[] = [];
  const secondary: AssistantIntent[] = [];

  const isCorrection = has(t, CORRECTION);
  const wordCount = t.split(" ").filter(Boolean).length;
  const isConfirmation = wordCount <= 4 && CONFIRMATION.some((c) => t === c || t.startsWith(`${c} `));
  const isShortFollowUp = wordCount <= 6;

  let primary: AssistantIntent = "general";
  if (isCorrection) {
    primary = "correction";
    reasons.push("correção explícita do usuário");
  } else if (has(t, PURCHASE)) {
    primary = "purchase_advice";
  } else if (has(t, FIN_ANALYSIS)) {
    primary = "finance_analysis";
  } else if (has(t, SPEND)) {
    primary = "finance_spend_query";
  } else if (has(t, INCOME)) {
    primary = "finance_income_query";
  } else if (has(t, BALANCE)) {
    primary = "finance_balance_query";
  } else if (has(t, SCHEDULE)) {
    primary = "schedule_query";
  } else if (has(t, SALES)) {
    primary = "sales_query";
  } else if (has(t, SITES)) {
    primary = "sites_query";
  } else if (has(t, PROJECTS)) {
    primary = "projects_query";
  } else if (hasWholePhrase(t, PLATFORM)) {
    primary = "platform_question";
  } else if (isConfirmation) {
    primary = "confirmation";
  }

  if (has(t, ACTION) && primary !== "correction") {
    if (primary === "general" || primary === "confirmation") primary = "action_request";
    else secondary.push("action_request");
  }
  if (primary !== "finance_analysis" && has(t, FIN_ANALYSIS)) secondary.push("finance_analysis");

  const references = REFERENCE_WORDS.filter((w) => new RegExp(`(^|\\s)${w}(\\s|$|\\?|\\.)`).test(t));

  const nums = extractNumbers(message);
  const temporal = resolveTemporal(message, now, timeZone);

  const requiredData: SemanticAnalysis["requiredData"] = [];
  if (["finance_spend_query", "finance_income_query", "finance_balance_query", "finance_analysis", "purchase_advice"].includes(primary) || secondary.includes("finance_analysis"))
    requiredData.push("finance_transactions");
  if (primary === "schedule_query") requiredData.push("appointments");
  if (primary === "projects_query") requiredData.push("projects");
  if (primary === "sales_query") requiredData.push("sales");
  if (primary === "sites_query") requiredData.push("sites");
  if (primary === "platform_question") requiredData.push("platform_kb");

  return {
    raw: message,
    normalized: t,
    primaryIntent: primary,
    secondaryIntents: secondary,
    question: message.trim(),
    entities: {
      categories: extractCategories(t),
      people: [],
      money: nums.money,
      percentages: nums.percentages,
      quantities: nums.quantities,
      dates: temporal ? [temporal.start, temporal.end] : [],
    },
    references,
    temporal,
    isCorrection,
    isConfirmation,
    isShortFollowUp,
    requiredData,
    reasons,
  };
}
