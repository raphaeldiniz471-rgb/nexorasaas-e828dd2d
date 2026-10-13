/**
 * Intelligence Router — decide, sem intervenção do usuário, quais fontes o
 * Assistente IA precisa usar para responder (conhecimento base, pesquisa web,
 * memória, contexto, base de conhecimento Nexora, ferramentas/ações).
 * Determinístico e testável: nada de IA aqui, apenas classificação.
 */
import { interpretQuery } from "./epistemic";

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
  "nesse momento", "neste momento", "no momento", "ao vivo", "tempo real", "ate agora", "atualizado",
  "quantos gols", "quantos seguidores", "quantas assistencias", "quantos titulos", "quem ganhou", "quem venceu", "quem lidera",
  "classificacao", "artilheiro", "proximo jogo", "jogo de", "copa do mundo", "brasileirao", "libertadores",
  "champions", "ranking", "quem e o atual", "quem e a atual", "atual campeao", "ultimo jogo", "taxa selic",
  "inflacao", "ipca", "esta semana", "ontem", "semana passada", "mes passado", "em 2027",
];
const FRESH_RE = /\b(quant[oa]s (gols|titulos|seguidores|habitantes|pontos|medalhas|vitorias)\b.{0,40}(tem|possui|marcou|fez|soma|ganhou)|qual (e|foi) o (placar|resultado|valor|preco))\b/;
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

/** Consultas pelo interpretador epistêmico (preserva o assunto completo). */
function buildQueries(message: string): string[] {
  return interpretQuery(message.slice(0, 300)).queries.slice(0, 3);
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
