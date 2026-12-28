import { preferredName as pickName } from "./memory-config";
/**
 * Native Brain — motor de resposta 100% local (zero IA externa).
 * Fonte de verdade: dados do usuário + base de conhecimento (assistant_knowledge).
 */
import type { AssistantPlan } from "./agent.server";
import type { AssistantLevel } from "./levels";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Avalia expressões aritméticas simples sem eval/IA. */
export function calc(expr: string): number | null {
  const clean = expr
    .replace(/,/g, ".")
    .replace(/x/gi, "*")
    .replace(/÷/g, "/")
    .replace(/[^0-9+\-*/().\s^%]/g, "")
    .trim();
  if (!clean || !/[0-9]/.test(clean) || !/[+\-*/^%]/.test(clean)) return null;
  const tokens = clean.match(/\d+(\.\d+)?|[+\-*/()^%]/g);
  if (!tokens) return null;
  let i = 0;
  const peek = () => tokens[i];
  const parseExpr = (): number => {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") { const op = tokens[i++]; const r = parseTerm(); v = op === "+" ? v + r : v - r; }
    return v;
  };
  const parseTerm = (): number => {
    let v = parsePow();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = tokens[i++]; const r = parsePow();
      v = op === "*" ? v * r : op === "/" ? v / r : v % r;
    }
    return v;
  };
  const parsePow = (): number => {
    const base = parseUnary();
    if (peek() === "^") { i++; return Math.pow(base, parsePow()); }
    return base;
  };
  const parseUnary = (): number => {
    if (peek() === "-") { i++; return -parseUnary(); }
    if (peek() === "(") { i++; const v = parseExpr(); if (peek() === ")") i++; return v; }
    const t = tokens[i++];
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  };
  const out = parseExpr();
  if (i < tokens.length || !Number.isFinite(out)) return null;
  return out;
}

type Doc = { title: string; content: string; category?: string };

/** Extrai documentos do bloco de conhecimento montado pelo Knowledge Engine. */
export function docsFromBlocks(blocks: string[]): Doc[] {
  const kb = blocks.find((b) => b.startsWith("BASE DE CONHECIMENTO"));
  if (!kb) return [];
  return kb
    .split(/\n## /)
    .slice(1)
    .map((chunk) => {
      const [head, ...rest] = chunk.split("\n");
      return { title: head.replace(/\s*\(.*\)\s*$/, "").trim(), content: rest.join("\n").trim() };
    })
    .filter((d) => d.content);
}

/** Executa uma promessa com limite de tempo; nunca lança. */
export async function safe<T>(p: () => Promise<T>, ms = 7000): Promise<T | null> {
  try {
    return await Promise.race([
      p(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
    ]);
  } catch {
    return null;
  }
}

/**
 * Decide o que o Assistente responde sozinho e o que exige pesquisa externa.
 * Determinístico, testável e sem IA.
 */
export type AnswerRoute = "local" | "conhecimento" | "pesquisa" | "conversa";

const FRESH_HINTS = [
  "hoje", "agora", "atual", "atualmente", "ultima", "ultimas", "ultimo", "recente", "noticia",
  "noticias", "cotacao", "dolar", "euro", "bitcoin", "clima", "previsao", "placar", "campeonato",
  "eleicao", "quanto custa", "preco", "lancamento", "quem e o presidente", "este ano", "em 2026",
];
const LOCAL_HINTS = [
  "tarefa", "pendencia", "to-do", "agenda", "compromisso", "reuniao", "automacao", "minhas memorias",
  "que horas", "que dia", "data de hoje", "meu plano", "meus creditos", "nexora", "ai builder",
];
const CHAT_HINTS = ["oi", "ola", "bom dia", "boa tarde", "boa noite", "tudo bem", "obrigado", "valeu"];

const SOURCE_STOP_WORDS = new Set([
  "a", "ao", "as", "como", "da", "das", "de", "do", "dos", "e", "em", "explique", "fale", "me", "o", "os",
  "para", "por", "qual", "que", "quem", "sobre", "um", "uma", "funciona", "funcionam", "funcionar", "ocorre", "acontece", "serve", "servem", "surgiu", "significa", "porque", "onde", "quando", "quais", "existe", "pode", "fazer",
]);

/** Impede que o primeiro resultado enciclopédico de outro assunto vire resposta. */
export function sourceMatchesQuestion(question: string, source: string): boolean {
  const terms = norm(question)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((term) => term.length >= 3 && !SOURCE_STOP_WORDS.has(term));
  if (!terms.length) return false;
  const hay = norm(source);
  return terms.every((term) => hay.includes(term));
}

export function classifyQuestion(message: string): AnswerRoute {
  const q = norm(message).trim();
  if (!q) return "conversa";
  if (CHAT_HINTS.some((w) => q === w || q.startsWith(`${w} `) || q.startsWith(`${w},`))) return "conversa";
  if (solveMath(message)) return "local";
  if (LOCAL_HINTS.some((w) => new RegExp(`\\b${w}`).test(q))) return "local";
  if (FRESH_HINTS.some((w) => q.includes(w))) return "pesquisa";
  if (/\b(pesquise|pesquisar|busque|procure|fontes|referencias)\b/.test(q)) return "pesquisa";
  return "conhecimento";
}

/** Consulta enciclopédica (Wikipédia pt → en). Sem IA externa. */
export async function encyclopedia(query: string): Promise<{ title: string; extract: string; url: string } | null> {
  for (const lang of ["pt", "en"]) {
    try {
      const url = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(
        query,
      )}&gsrlimit=1&prop=extracts&exintro=1&explaintext=1&redirects=1`;
      const res = await fetch(url, {
        headers: { "user-agent": "NexoraAssistant/1.0" },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) continue;
      const json: any = await res.json();
      const pages = json?.query?.pages;
      const page: any = pages && Object.values(pages)[0];
      const extract = String(page?.extract ?? "").trim();
      if (extract.length > 80) {
        return {
          title: String(page.title),
          extract: extract.split("\n").slice(0, 6).join("\n"),
          url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(String(page.title).replace(/ /g, "_"))}`,
        };
      }
    } catch {
      /* segue para o próximo idioma */
    }
  }
  return null;
}

const NUM_WORDS: Record<string, string> = {
  zero: "0", um: "1", uma: "1", dois: "2", duas: "2", tres: "3", quatro: "4", cinco: "5",
  seis: "6", sete: "7", oito: "8", nove: "9", dez: "10", onze: "11", doze: "12", treze: "13",
  quatorze: "14", catorze: "14", quinze: "15", dezesseis: "16", dezessete: "17", dezoito: "18",
  dezenove: "19", vinte: "20", trinta: "30", quarenta: "40", cinquenta: "50", sessenta: "60",
  setenta: "70", oitenta: "80", noventa: "90", cem: "100", cento: "100", mil: "1000",
};

const fmt = (n: number) => {
  const r = Number(n.toFixed(10));
  return Number.isInteger(r) ? String(r) : r.toLocaleString("pt-BR", { maximumFractionDigits: 6 });
};

const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));

/** Resolve perguntas matemáticas em linguagem natural. Retorna texto ou null. */
export function solveMath(raw: string): string | null {
  let s = norm(raw).replace(/[?!]+/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^(resolva|resolve|calcule|calcula|encontre|ache)( a| o)?( equacao| conta| expressao)?:?\s+(?=.*\d)/, "");
  if (!/[0-9]/.test(s) && !/\b(zero|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quinze|vinte|trinta|cem|mil)\b/.test(s)) return null;

  // raiz quadrada
  const sqrtM = s.match(/raiz (?:quadrada )?(?:de )?(-?\d+(?:[.,]\d+)?)/);
  if (sqrtM) {
    const n = Number(sqrtM[1].replace(",", "."));
    if (n < 0) return "Não existe raiz quadrada real de número negativo.";
    return `**${fmt(Math.sqrt(n))}**`;
  }
  // fatorial
  const factM = s.match(/(?:fatorial de |^)(\d{1,3})\s*!|fatorial de (\d{1,3})/);
  if (factM) {
    const n = Number(factM[1] ?? factM[2]);
    if (n <= 170) return `**${fmt(fact(n))}**`;
  }
  // porcentagem: "20% de 300" / "quanto é 15 por cento de 80"
  const pctM = s.match(/(-?\d+(?:[.,]\d+)?)\s*(?:%|por ?cento)\s*(?:de|do|da)\s*(-?\d+(?:[.,]\d+)?)/);
  if (pctM) {
    const p = Number(pctM[1].replace(",", ".")), v = Number(pctM[2].replace(",", "."));
    return `**${fmt((p / 100) * v)}** (${fmt(p)}% de ${fmt(v)})`;
  }
  // equação linear simples: 2x + 3 = 11
  const eqM = s.match(/^[^=]*=[^=]*$/) && /x/.test(s) ? s : null;
  if (eqM) {
    const sol = solveLinear(eqM);
    if (sol !== null) return `**x = ${fmt(sol)}**`;
  }

  // palavras → operadores
  s = s
    .replace(/\bdividir\s+(-?\d+(?:[.,]\d+)?)\s+por\b/g, "$1 /")
    .replace(/\bmais\b|\bsomado (?:a|com)\b|\badicionado a\b|\be\b(?=\s*\d)/g, "+")
    .replace(/\bmenos\b|\bsubtraido de\b|\btirando\b/g, "-")
    .replace(/\bvezes\b|\bmultiplicado por\b|\bx\b/g, "*")
    .replace(/\b(?:dividido|divido|dividir|divisao)\s+por\b|\bdividido\b|\bsobre\b/g, "/")
    .replace(/\belevado (?:a|ao quadrado)\b/g, "^")
    .replace(/\bao quadrado\b/g, "^2")
    .replace(/\bao cubo\b/g, "^3");
  // números por extenso
  s = s.replace(/[a-z]+/g, (w) => NUM_WORDS[w] ?? ` ${w} `);
  // remove tudo que não é matemático
  const expr = s
    .replace(/[^0-9+\-*/().,%^\s]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[+*/^%\s]+/, "")
    .replace(/[+\-*/^%\s]+$/, "")
    .trim();
  if (!/[+\-*/^%]/.test(expr)) return null;
  const value = calc(expr);
  if (value === null) return null;
  return `**${fmt(value)}**`;
}

/** Resolve equações lineares do tipo ax + b = c. */
function solveLinear(eq: string): number | null {
  const [lhs, rhs] = eq.split("=");
  const side = (t: string) => {
    let a = 0, b = 0;
    const terms = t.replace(/\s+/g, "").replace(/-/g, "+-").split("+").map((x) => x.trim()).filter(Boolean);
    for (const term of terms) {
      if (/x/.test(term)) {
        const c = term.replace(/\*?x/, "").replace(",", ".").trim();
        a += c === "" || c === "+" ? 1 : c === "-" ? -1 : Number(c);
      } else {
        const n = Number(term.replace(",", "."));
        if (!Number.isFinite(n)) return null;
        b += n;
      }
    }
    return { a, b };
  };
  const L = side(lhs), R = side(rhs);
  if (!L || !R) return null;
  const a = L.a - R.a, b = R.b - L.b;
  if (!a || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  return b / a;
}

export type NativePlanParams = {
  message: string;
  context: any;
  extraBlocks?: string[];
  history?: { role: string; content: string }[];
  level?: AssistantLevel;
  userId?: string | null;
  voiceMode?: boolean;
};

export async function nativePlan(params: NativePlanParams): Promise<AssistantPlan> {
  try {
    return await nativePlanInner(params);
  } catch {
    return {
      reply: "Tive um problema ao processar isso agora. Pode repetir de outra forma?",
      intent: "erro_interno",
      actions: [],
      suggestions: [{ label: "Minhas tarefas", prompt: "Quais são minhas tarefas em aberto?" }],
    };
  }
}

async function nativePlanInner(params: NativePlanParams): Promise<AssistantPlan> {
  const level = params.level ?? "simple";
  const lower = norm(params.message);

  // Objetivo autônomo (exclusivo Plus): "objetivo: ..." / "execute para mim ..."
  const goalMatch = /^\s*objetivo\s*:\s*(.+)$/i.exec(params.message) ?? /\bexecute (?:isso )?para mim\b[:,]?\s*(.+)$/i.exec(params.message);
  if (goalMatch?.[1]) {
    if (level !== "plus") {
      return {
        reply: "A execução autônoma de objetivos é exclusiva do nível Plus. No seu nível atual eu monto o plano completo e você aprova cada etapa.",
        intent: "run_goal_blocked",
        actions: [],
        suggestions: [{ label: "Montar o plano", prompt: `Monte o plano de etapas para: ${goalMatch[1]}` }],
      };
    }
    return {
      reply: "Vou planejar, executar e verificar as etapas desse objetivo agora.",
      intent: "executar_objetivo",
      actions: [{ type: "run_goal", goal: goalMatch[1].trim() }],
      suggestions: [{ label: "Ver histórico", prompt: "Mostre o histórico das execuções." }],
    };
  }

  const isQuestion = /^\s*(como|o que|oque|qual|quais|onde|por ?que|quando|quanto|existe|da pra|dá pra)\b/.test(lower) || /\?\s*$/.test(lower);
  // Comando de plataforma: "cria um aplicativo/app/site/saas chamado X ..." → projeto em Meus projetos.
  const appM = !isQuestion && params.message.match(/\b(?:cri[ae]r?|fa[cç]a|fazer|mont[ae]r?|ger[ae]r?)\s+(?:um|uma|o|a)?\s*(?:novo\s+)?(aplicativo|app|site|saas|sistema|loja|projeto)\b([^]*)/i);
  if (appM) {
    const rest = appM[2].trim();
    const named = rest.match(/(?:chamad[oa]|com o nome(?: de)?|nome)\s+["“']?([\p{L}\d][\p{L}\d .&'-]{1,60}?)["”']?(?=[,.;!]|\s+(?:para|pra|que|com|e deixa|e salva)\b|$)/iu);
    if (!named) {
      return { reply: `Posso criar esse ${appM[1].toLowerCase()} agora. Qual nome você quer dar a ele? Ou prefere que eu sugira um nome pelo tipo de negócio?`, intent: "criar_app", actions: [], suggestions: [] };
    }
    const name = named[1].trim();
    return {
      reply: `Pronto, abri o projeto ${name} em Meus projetos. Quer que eu já descreva as telas, ou prefere abrir e montar junto comigo?`,
      intent: "criar_app",
      actions: [{ type: "create_app", name, prompt: params.message.trim() }],
      suggestions: [{ label: "Abrir projetos", prompt: "Quais são meus projetos?" }],
    };
  }
  // Memória contínua: "lembre(-se) que ..." / "guarda que ..." vira memória permanente.
  const remM = !isQuestion && params.message.match(/^\s*(?:nexora,?\s*)?(?:lembr[ae](?:-se)?|guard[ae]|anot[ae]|memoriz[ae]|salv[ae] na mem[oó]ria)\s+(?:de\s+)?que\s+(.{3,400})$/i);
  if (remM) {
    const value = remM[1].trim().replace(/[.!]+$/, "");
    const key = value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").slice(0, 40).replace(/^_|_$/g, "");
    return { reply: `Guardado. Vou lembrar que ${value}.`, intent: "salvar_memoria", actions: [{ type: "save_memory", key: key || "nota", value, category: "geral" }], suggestions: [] };
  }
  const wantsPdf = !isQuestion && /\bpdf\b/.test(lower) && /\b(cri\w*|ger\w*|transform\w*|fa[cç]\w*|mont\w*|export\w*|coloc\w*|salv\w*|baix\w*)\b/.test(lower);
  const pdfWithTopic = /\b(sobre|a respeito|acerca|apostila|mapa mental)\b/.test(lower);
  if (wantsPdf && !pdfWithTopic) {
    const prior = [...(params.history ?? [])].reverse().find((turn) => turn.role === "assistant" && turn.content.trim())?.content;
    const content = prior ?? params.message.replace(/\b(crie|criar|gere|gerar|fa[cç]a|transforme)\b/gi, "").trim();
    if (!content) return { reply: "Qual conteúdo você quer colocar no PDF?", intent: "criar_pdf", actions: [], suggestions: [] };
    return {
      reply: "Vou transformar esse conteúdo em um PDF.", intent: "criar_pdf",
      actions: [{ type: "create_pdf", title: "Material Nexora", content }], suggestions: [],
    };
  }

  // Camada de intenções generativas (ensinar, exercícios, correção, resumo,
  // tradução, textos, ideias, roteiros, curso, avaliação, apostila, vídeos).
  let detectedGenerativeIntent: ReturnType<typeof import("./intents.server").detectIntent> = null;
  try {
    const { detectIntent, resolveIntentTurn } = await import("./intents.server");
    detectedGenerativeIntent = detectIntent(params.message);
    const intentPlan = await resolveIntentTurn({
      message: params.message,
      level,
      userId: params.userId ?? null,
      history: params.history,
    });
    if (intentPlan) return intentPlan;
  } catch (error) {
    if (detectedGenerativeIntent) {
      console.error("[assistant] intenção generativa falhou:", (error as Error)?.message);
      return {
        reply: "Não consegui concluir este material com qualidade suficiente agora. Tente novamente em instantes.",
        intent: `${detectedGenerativeIntent.intent}_falhou`,
        actions: [],
        suggestions: [{ label: "Tentar novamente", prompt: params.message }],
      };
    }
  }
  if (detectedGenerativeIntent) {
    return {
      reply: "Não consegui concluir este material com qualidade suficiente agora. Tente novamente em instantes.",
      intent: `${detectedGenerativeIntent.intent}_falhou`,
      actions: [],
      suggestions: [{ label: "Tentar novamente", prompt: params.message }],
    };
  }


  const wantsStudyPlan = !isQuestion && /\b(plano de estudo|plano de estudos|cronograma de estudo)\b/.test(lower);
  if (wantsStudyPlan) {
    if (level === "simple") return { reply: "Planos de estudo completos ficam disponíveis no nível Médio. Posso começar agora com uma explicação, exemplos e exercícios sobre o tema.", intent: "study_plan_blocked", actions: [], suggestions: [{ label: "Começar uma aula", prompt: params.message.replace(/plano de estudos?/i, "aula") }] };
    const subject = params.message.replace(/^.*?(?:plano de estudos?|cronograma de estudo|curso de)\s*/i, "").replace(/[.?!]+$/, "").trim() || "Tema escolhido";
    const topics = [
      `Fundamentos de ${subject}`, `Conceitos essenciais de ${subject}`, `Prática orientada de ${subject}`,
      `Exercícios de ${subject}`, `Revisão e avaliação de ${subject}`,
    ];
    return {
      reply: `Estruturei um plano progressivo de **${subject}** com fundamentos, prática, exercícios, revisão e avaliação.`,
      intent: "criar_plano_estudos",
      actions: [{ type: "create_study_plan", title: `Plano de ${subject}`, subject, goal: params.message, topics }],
      suggestions: [{ label: "Começar a primeira aula", prompt: `Comece a primeira aula do meu plano de ${subject}.` }],
    };
  }

  // 0. Diálogo de criação de automação (perguntas antes de criar)
  if (!isQuestion && /\b(crie uma automa\w*|automatiz\w*|me lembre|agende)\b/.test(lower) && level === "simple") {
    return { reply: "Automações ficam disponíveis a partir do nível Médio. No Simples, posso criar uma tarefa comum para você.", intent: "automation_blocked", actions: [], suggestions: [{ label: "Criar tarefa", prompt: params.message.replace(/automa[cç][aã]o|automatizar|me lembre|agende/gi, "crie uma tarefa") }] };
  }
  const wizard = await safe(async () => {
    const { automationTurn } = await import("./automation-wizard.server");
    return automationTurn(params.message, params.history ?? []);
  }, 3000);
  if (wizard) return wizard;

  const msg = params.message.trim();
  const q = norm(msg);
  const ctx = params.context;
  const suggestions = [
    { label: "Minhas tarefas", prompt: "Quais são minhas tarefas em aberto?" },
    { label: "Minha agenda", prompt: "O que tenho na agenda hoje?" },
  ];
  const plan = (reply: string, intent = "conversar"): AssistantPlan => ({ reply, intent, actions: [], suggestions });

  // 0.1 Nome preferido do usuário (memória permanente)
  const nameM = msg.match(
    /(?:me chame de|me chama de|pode me chamar de|quero ser chamado de|quero ser chamada de|meu nome (?:e|é)|prefiro ser chamado de|prefiro ser chamada de)\s+([\p{L}][\p{L}\s.'-]{1,40})/iu,
  );
  if (nameM) {
    const nome = pickName([{ key: "nome_preferido", value: nameM[1] }]) ?? nameM[1].trim();
    return {
      reply: `Combinado, **${nome}**. Vou te chamar assim daqui pra frente.`,
      intent: "salvar_memoria",
      actions: [{ type: "save_memory", key: "nome_preferido", value: nome, category: "identidade" }],
      suggestions,
    };
  }
  const preferredName = pickName(ctx?.memories ?? []);
  if (preferredName && /(como (voce |vc )?me chama|qual (e|é) o meu nome|meu nome)/.test(q)) {
    return plan(`Você é **${preferredName}**.`, "consultar_memoria");
  }

  // 0. Contexto do chat primeiro: continuações/validações e respostas a exercícios
  // vão ao raciocínio com histórico — nunca a cálculo solto ou busca lexical.
  const hasHistory = (params.history ?? []).some((t) => t.content?.trim());
  const followUp = /^(e )?(eu )?(estou|to|tô|esta|está|ta|tá) (certo|certa|correto|correta|errado|errada)|^(acertei|errei|esta certo|está certo|ta certo|tá certo|é isso|e isso|correto|certo)\b|^(por ?que|porque|como assim|e agora|continua|continue|explica melhor|e depois|proximo|próximo)\b|\b(sobre isso|disso|nisso|isso mesmo)\b/.test(q);
  const answerStatement = hasHistory && !/\?\s*$/.test(msg) && /\b(e|é|da|dá|sao|são|resultado|resposta)\b/.test(q) && /\d/.test(q) && !/^(quanto|calcule|calcula|resolva)/.test(q);
  if (followUp || answerStatement) {
    if (!hasHistory && followUp) return plan("Sobre o que exatamente? Me diga o assunto ou a resposta que você quer que eu confira.", "pedir_contexto");
    if (hasHistory) return plan("Não consegui analisar o contexto agora. Pode repetir sua resposta junto com a pergunta?", "sem_resposta");
  }

  // 1. Matemática em linguagem natural
  const mathAnswer = solveMath(msg);
  if (mathAnswer) return plan(mathAnswer, "calcular");

  // 2. Data e hora
  if (/(que horas|hora agora|data de hoje|que dia (e|é) hoje|hoje e dia)/.test(q)) {
    const d = new Date(ctx.now);
    return plan(`Agora são **${d.toLocaleString("pt-BR", { timeZone: ctx.timezone })}** (${ctx.timezone}).`, "consultar_tempo");
  }


  // 3. Dados reais do usuário
  if (/\b(tarefas?|pendencias?|to-?do)\b/.test(q)) {
    const pending = (ctx.tasks ?? []).filter((t: any) => t.status !== "completed");
    return plan(
      pending.length
        ? `Você tem **${pending.length} tarefa(s) em aberto**:\n${pending
            .slice(0, 10)
            .map((t: any) => `- **${t.title}**${t.due_date ? ` · prazo ${t.due_date}` : ""} (${t.priority})`)
            .join("\n")}`
        : "Você não tem tarefas em aberto agora.",
      "consultar_tarefas",
    );
  }
  if (/(agenda|compromisso|consulta|reuniao|horario marcado)/.test(q)) {
    const ap = ctx.appointments ?? [];
    return plan(
      ap.length
        ? `Sua agenda:\n${ap.slice(0, 10).map((a: any) => `- **${a.title}** · ${a.start_time ?? a.date ?? ""}`).join("\n")}`
        : "Não há compromissos registrados na sua agenda.",
      "consultar_agenda",
    );
  }
  if (/automacao/.test(q)) {
    const au = ctx.automations ?? [];
    return plan(
      au.length
        ? `Automações:\n${au.map((a: any) => `- **${a.name}** · ${a.is_active ? "ativa" : "pausada"}`).join("\n")}`
        : "Você ainda não tem automações criadas.",
      "consultar_automacoes",
    );
  }
  if (/(minhas? memorias?|memorias? (salvas?|sobre mim|que voce)|lembra de mim|meus dados salvos)/.test(q)) {
    const me = ctx.memories ?? [];
    return plan(
      me.filter((m: any) => m.key !== "__assistant_config").length ? `O que eu lembro de você:\n${me.filter((m: any) => m.key !== "__assistant_config").map((m: any) => `- ${m.key}: ${String(m.value ?? "").slice(0, 200)}`).join("\n")}` : "Ainda não guardei memórias suas.",
      "consultar_memoria",
    );
  }

  // 4. Base de conhecimento
  const docs = docsFromBlocks(params.extraBlocks ?? []);
  if (docs.length) {
    // Objetivo: só o documento mais relevante, resumido em até 2 frases, sem título.
    const sentences = docs[0].content.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
    return plan(sentences, "consultar_conhecimento");
  }

  // 5. Saudações
  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|tudo bem)\b/.test(q)) {
    return plan(`Olá${preferredName ? `, ${preferredName}` : ""}! Sou o Assistente Nexora. Posso responder sobre a plataforma, suas tarefas, agenda, automações e fazer cálculos.`);
  }

  // 6. Roteamento: o que respondo sozinho x o que preciso pesquisar
  const route = classifyQuestion(msg);
  const { interpretQuery } = await import("./epistemic");
  const topic = interpretQuery(msg).topic;

  const webSearch = async () => {
    const r = await safe(async () => {
      const { research, summarizeResearch } = await import("./research.server");
      const out = await research([topic], 4);
      return out.ok && out.hits.length && out.verdict?.status !== "insufficient" ? summarizeResearch(out) : null;
    }, 9000);
    return r ?? null;
  };

  // Nexora Talk (voz): sem raspagem síncrona — a IA rápida responde direto.
  if (topic.length > 2 && !params.voiceMode) {
    if (route === "pesquisa") {
      const web = await webSearch();
      if (web) return plan(web, "pesquisa_web");
      const wiki = await safe(() => encyclopedia(topic), 8000);
      if (wiki && sourceMatchesQuestion(topic, wiki.title)) return plan(`**${wiki.title}**\n\n${wiki.extract}`, "conhecimento_geral");
    } else {
      const wiki = await safe(() => encyclopedia(topic), 8000);
      if (wiki && sourceMatchesQuestion(topic, wiki.title)) return plan(`**${wiki.title}**\n\n${wiki.extract}`, "conhecimento_geral");
      const web = await webSearch();
      if (web) return plan(web, "pesquisa_web");
    }
  }

  return plan(
    route === "pesquisa"
      ? "Não consegui confirmar essa informação em fontes confiáveis agora. Tente de novo em instantes ou detalhe melhor."
      : "Não encontrei uma resposta confiável. Tente reformular ou ser mais específico.",
    "sem_resposta",
  );
}

