/**
 * Intelligence Router — decide, sem intervenção do usuário, quais fontes o
 * Assistente IA precisa usar para responder (conhecimento base, pesquisa web,
 * memória, contexto, base de conhecimento Nexora, ferramentas/ações).
 * Determinístico e testável: nada de IA aqui, apenas classificação.
 */

export type AssistantMode =
  | "conversa"
  | "explicacao"
  | "professor"
  | "pesquisa"
  | "analise"
  | "criacao"
  | "programacao"
  | "execucao";

export type RouteDecision = {
  mode: AssistantMode;
  /** precisa de informação atualizada da web */
  needsResearch: boolean;
  /** consultas sugeridas para o motor de pesquisa */
  queries: string[];
  /** precisa da base de conhecimento da Nexora */
  needsNexoraKb: boolean;
  /** precisa de memória do usuário */
  needsMemory: boolean;
  /** pode executar ações reais (tarefas, automações, memória) */
  allowActions: boolean;
  reasons: string[];
};

export type AssistantTaskComplexity = "simple" | "medium" | "complex";

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const has = (t: string, words: string[]) => words.some((w) => t.includes(w));
const hasWholePhrase = (t: string, words: string[]) =>
  words.some((word) => new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(t));

const FRESH = [
  "hoje", "agora", "atual", "atualmente", "ultima", "ultimas", "ultimo", "recente",
  "noticia", "noticias", "cotacao", "preco de", "precos", "dolar", "euro", "bitcoin",
  "clima", "tempo em", "previsao", "lancamento", "lancou", "versao mais", "resultado",
  "placar", "campeonato", "eleicao", "em 2025", "em 2026", "este ano", "nova lei",
  "mudou", "quem e o presidente", "quanto custa",
];
const RESEARCH = ["pesquise", "pesquisa", "busque", "procure na internet", "fontes", "referencias", "estudo sobre"];
const NEXORA = ["nexora", "ai builder", "creditos", "credito", "meu plano", "plano pro", "publicar site", "assinatura", "trial", "teste gratis"];
const MEMORY = ["lembra", "lembre", "memoria", "meu projeto", "eu disse", "falei antes", "minhas preferencias", "guardar", "memorize"];
const ACTION = [
  "crie", "criar", "adicione", "adicionar", "agende", "agendar", "me lembre", "lembrete",
  "automacao", "automatize", "conclua", "concluir", "marque como", "exclua", "excluir",
  "apague", "atualize", "renomeie", "salve", "memorize", "tarefa",
];
const TEACH = ["me ensine", "ensina", "aprender", "explique como funciona", "passo a passo", "exercicio", "plano de estudo", "estudar"];
const EXPLAIN = ["explique", "o que e", "como funciona", "por que", "diferenca entre", "resuma"];
const ANALYZE = ["analise", "analisar", "compare", "comparar", "avalie", "metrica", "dados", "tabela", "planilha", "grafico"];
const CREATE = ["escreva", "crie um texto", "roteiro", "campanha", "post", "gere", "monte", "elabore", "plano de"];
const CODE = ["codigo", "code", "bug", "erro no", "typescript", "javascript", "python", "sql", "api", "funcao", "regex", "stacktrace"];

/** Extrai consultas de pesquisa a partir da mensagem (sem inventar termos). */
function buildQueries(message: string): string[] {
  const clean = message
    .replace(/^(pesquise|pesquisar|busque|procure|me diga|qual e|qual é|quais)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const base = clean.slice(0, 180);
  const out = [base];
  const year = new Date().getFullYear();
  if (!/\d{4}/.test(base)) out.push(`${base} ${year}`);
  return out.filter(Boolean).slice(0, 2);
}

export function routeRequest(message: string, opts?: { hasHistory?: boolean }): RouteDecision {
  const t = norm(message);
  const reasons: string[] = [];

  const explicitResearch = has(t, RESEARCH);
  const fresh = has(t, FRESH);
  const needsNexoraKb = hasWholePhrase(t, NEXORA);
  const needsMemory = has(t, MEMORY) || Boolean(opts?.hasHistory);
  const allowActions = has(t, ACTION);

  let mode: AssistantMode = "conversa";
  if (allowActions) { mode = "execucao"; reasons.push("pedido de ação real"); }
  else if (explicitResearch || fresh) { mode = "pesquisa"; reasons.push("informação potencialmente recente"); }
  else if (has(t, CODE)) { mode = "programacao"; reasons.push("assunto técnico/código"); }
  else if (has(t, TEACH)) { mode = "professor"; reasons.push("intenção de aprendizado"); }
  else if (has(t, ANALYZE)) { mode = "analise"; reasons.push("análise de dados/comparação"); }
  else if (has(t, CREATE)) { mode = "criacao"; reasons.push("produção de conteúdo"); }
  else if (has(t, EXPLAIN)) { mode = "explicacao"; reasons.push("pedido de explicação"); }

  // KB da Nexora nunca depende de pesquisa externa.
  const needsResearch = (explicitResearch || fresh) && !needsNexoraKb;
  if (needsNexoraKb) reasons.push("assunto sobre a própria Nexora");

  return {
    mode,
    needsResearch,
    queries: needsResearch ? buildQueries(message) : [],
    needsNexoraKb,
    needsMemory,
    allowActions,
    reasons,
  };
}

/** Seleciona profundidade sem limitar o Assistente a uma lista de matérias. */
export function taskComplexityForRoute(route: RouteDecision, message: string): AssistantTaskComplexity {
  const t = norm(message);
  if (
    route.mode === "programacao" ||
    route.mode === "analise" ||
    /\b(demonstre|prove|derive|avalie criticamente|redacao|ensaio|equacao diferencial|algoritmo)\b/.test(t)
  ) return "complex";
  if (["professor", "criacao", "explicacao", "pesquisa"].includes(route.mode)) return "medium";
  return "simple";
}
