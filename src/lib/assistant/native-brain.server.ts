/**
 * Native Brain — motor de resposta 100% local (zero IA externa).
 * Fonte de verdade: dados do usuário + base de conhecimento (assistant_knowledge).
 */
import type { AssistantPlan } from "./agent.server";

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

/** Consulta enciclopédica (Wikipédia pt → en). Sem IA externa. */
export async function encyclopedia(query: string): Promise<{ title: string; extract: string; url: string } | null> {
  for (const lang of ["pt", "en"]) {
    try {
      const url = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(
        query,
      )}&gsrlimit=1&prop=extracts&exintro=1&explaintext=1&redirects=1`;
      const res = await fetch(url, { headers: { "user-agent": "NexoraAssistant/1.0" } });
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

const MATH_WORDS =
  /\b(quanto|quantos|quanta|vale|valem|e|eh|é|igual|da|dá|resultado|calcule|calcular|calcula|soma|somar|mais|menos|vezes|dividido|por|de|o|a)\b/g;

export async function nativePlan(params: {
  message: string;
  context: any;
  extraBlocks?: string[];
}): Promise<AssistantPlan> {
  const msg = params.message.trim();
  const q = norm(msg);
  const ctx = params.context;
  const suggestions = [
    { label: "Minhas tarefas", prompt: "Quais são minhas tarefas em aberto?" },
    { label: "Minha agenda", prompt: "O que tenho na agenda hoje?" },
  ];
  const plan = (reply: string, intent = "conversar"): AssistantPlan => ({ reply, intent, actions: [], suggestions });

  // 1. Matemática (aceita frases como "quanto é 2+2")
  const mathExpr = q
    .replace(/[?!.]/g, " ")
    .replace(MATH_WORDS, " ")
    .replace(/\s+/g, " ")
    .trim();
  const math = calc(mathExpr);
  if (math !== null && /^[\s\d.,+\-*/()^%x÷=]+$/i.test(mathExpr)) {
    return plan(`**${Number(math.toFixed(10))}**`, "calcular");
  }

  // 2. Data e hora
  if (/(que horas|hora agora|data de hoje|que dia (e|é) hoje|hoje e dia)/.test(q)) {
    const d = new Date(ctx.now);
    return plan(`Agora são **${d.toLocaleString("pt-BR", { timeZone: ctx.timezone })}** (${ctx.timezone}).`, "consultar_tempo");
  }


  // 3. Dados reais do usuário
  if (/(tarefa|pendencia|to-?do)/.test(q)) {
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
  if (/(memoria|lembra de mim|meus dados salvos)/.test(q)) {
    const me = ctx.memories ?? [];
    return plan(
      me.length ? `O que eu lembro de você:\n${me.map((m: any) => `- ${m.content}`).join("\n")}` : "Ainda não guardei memórias suas.",
      "consultar_memoria",
    );
  }

  // 4. Base de conhecimento
  const docs = docsFromBlocks(params.extraBlocks ?? []);
  if (docs.length) {
    const top = docs.slice(0, 2);
    return plan(top.map((d) => `**${d.title}**\n\n${d.content}`).join("\n\n---\n\n"), "consultar_conhecimento");
  }

  // 5. Saudações
  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|tudo bem)\b/.test(q)) {
    return plan("Olá! Sou o Assistente Nexora. Posso responder sobre a plataforma, suas tarefas, agenda, automações e fazer cálculos.");
  }

  // 6. Conhecimento universal (enciclopédia + web aberta, sem IA externa)
  const topic = msg.replace(/^(o que (e|é)|quem (e|é)|me (explique|fale sobre)|explique|defina|qual (e|é))\s+/i, "").replace(/\?+$/, "").trim();
  if (topic.length > 2) {
    const wiki = await encyclopedia(topic);
    if (wiki) {
      return plan(`**${wiki.title}**\n\n${wiki.extract}\n\nFonte: [Wikipédia](${wiki.url})`, "conhecimento_geral");
    }
    try {
      const { research, formatResearchBlock } = await import("./research.server");
      const r = await research([topic], 4);
      if (r.ok && r.hits.length) {
        return plan(formatResearchBlock(r), "pesquisa_web");
      }
    } catch {
      /* sem rede: cai no aviso abaixo */
    }
  }

  return plan(
    "Não consegui encontrar uma resposta confiável para isso agora. Tente reformular a pergunta ou ser mais específico.",
    "sem_resposta",
  );
}

