/**
 * Nexora Local Brain — motor de resposta 100% local, sem IA externa.
 *
 * Determinístico, baseado em:
 *  - Detecção de intenção por palavras-chave (PT-BR)
 *  - Base de conhecimento (KB) por correspondência de título
 *  - Regras ativas (bloqueio por palavras banidas)
 *  - Personalidade / tom / estilo aplicados via templates
 *  - Memória curta (últimas mensagens) para variar saudação
 *
 * Zero dependências, zero rede, zero custo.
 */
import { NEXORA_KB } from "@/lib/nexora-knowledge";

export interface LocalBrainConfig {
  displayName: string;
  personality: string;
  tone: string;
  goal: string;
  commStyle: string;
  greeting: string;
  welcome?: string;
  language: string;
  bannedWords: string;
  requiredWords: string;
  emojisAllowed: boolean;
  slangAllowed: boolean;
  maxLength: number;
  creativity: number;
  precision: number;
  transferHuman?: boolean;
  hours?: string;
  awayMessage?: string;
  firstMessage?: string;
  lastMessage?: string;
  rules: { name: string; active: boolean; priority?: string; content?: string }[];
  kb?: { title: string; type?: string; content?: string; keywords?: string }[];
  triggers?: {
    match: string;
    mode?: "contains" | "exact" | "starts" | "regex";
    response: string;
    active?: boolean;
    priority?: "alta" | "media" | "baixa";
    caseSensitive?: boolean;
  }[];
}


export interface LocalBrainMessage {
  role: "user" | "assistant";
  content: string;
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const has = (s: string, kws: string[]) => kws.some((k) => s.includes(k));

type Intent =
  | "saudacao"
  | "despedida"
  | "agradecimento"
  | "preco"
  | "agendar"
  | "humano"
  | "ajuda"
  | "sobre"
  | "contato"
  | "duvida_kb"
  | "afirmacao"
  | "negacao"
  | "desconhecido";

function detectIntent(text: string): Intent {
  const t = norm(text);
  if (has(t, ["oi", "ola", "bom dia", "boa tarde", "boa noite", "e ai", "hey", "hello"])) return "saudacao";
  if (has(t, ["tchau", "ate mais", "flw", "obrigado, tchau", "encerrar", "sair"])) return "despedida";
  if (has(t, ["obrigado", "obrigada", "valeu", "grato", "brigado"])) return "agradecimento";
  if (has(t, ["preco", "preço", "valor", "quanto custa", "plano", "planos", "mensalidade", "custo"])) return "preco";
  if (has(t, ["agendar", "marcar", "reuniao", "reunião", "horario", "horário", "demo", "demonstracao", "demonstração"]))
    return "agendar";
  if (has(t, ["humano", "atendente", "pessoa", "falar com alguem", "suporte humano"])) return "humano";
  if (has(t, ["ajuda", "help", "socorro", "como funciona", "duvida", "dúvida"])) return "ajuda";
  if (has(t, ["quem e voce", "quem é você", "o que voce faz", "sobre voce", "sobre a nexora", "sobre vocês"]))
    return "sobre";
  if (has(t, ["contato", "email", "telefone", "whatsapp", "falar", "chamar"])) return "contato";
  if (has(t, ["sim", "claro", "com certeza", "positivo", "ok", "beleza"])) return "afirmacao";
  if (has(t, ["nao", "não", "negativo", "nem"])) return "negacao";
  return "desconhecido";
}

function findKB(text: string, kb: LocalBrainConfig["kb"]): { title: string; content?: string } | null {
  const merged: NonNullable<LocalBrainConfig["kb"]> = [
    ...(kb ?? []),
    ...NEXORA_KB.map((k) => ({ title: k.title, content: k.content, keywords: k.keywords })),
  ];
  if (!merged.length) return null;
  const t = norm(text);
  const tokens = t.split(/\s+/).filter((w) => w.length > 3);
  let best: { title: string; content?: string; score: number } | null = null;
  for (const item of merged) {
    const title = norm(item.title || "");
    const kws = (item.keywords || "").split(/[,;\n]/).map((s) => norm(s.trim())).filter(Boolean);
    let score = 0;
    for (const tok of tokens) if (title && title.includes(tok)) score += 2;
    for (const k of kws) if (k && t.includes(k)) score += 4;
    if (title && t.includes(title)) score += 5;
    if (score > (best?.score ?? 1)) best = { title: item.title, content: item.content, score };
  }
  return best ? { title: best.title, content: best.content } : null;
}

function suggestTopics(text: string, kb: LocalBrainConfig["kb"]): string[] {
  const merged: NonNullable<LocalBrainConfig["kb"]> = [
    ...(kb ?? []),
    ...NEXORA_KB.map((k) => ({ title: k.title, content: k.content, keywords: k.keywords })),
  ];
  const t = norm(text);
  const tokens = t.split(/\s+/).filter((w) => w.length > 3);
  const scored = merged.map((item) => {
    const title = norm(item.title || "");
    const kws = (item.keywords || "").split(/[,;\n]/).map((s) => norm(s.trim())).filter(Boolean);
    let score = 0;
    for (const tok of tokens) if (title.includes(tok)) score += 1;
    for (const k of kws) if (k && t.includes(k)) score += 2;
    return { title: item.title, score };
  });
  const ranked = scored.filter((s) => s.title).sort((a, b) => b.score - a.score);
  const top = ranked.filter((s) => s.score > 0).slice(0, 3).map((s) => s.title);
  if (top.length) return top;
  // sem sinal → sugere temas âncora
  const anchors = ["planos e preços", "criar um site com IA", "publicação e domínio", "integrações e pagamentos"];
  return anchors;
}

function matchTrigger(text: string, triggers: LocalBrainConfig["triggers"]): string | null {
  if (!triggers?.length) return null;
  const ordered = [...triggers]
    .filter((t) => t.active !== false && t.match && t.response)
    .sort((a, b) => {
      const rank = (p?: string) => (p === "alta" ? 0 : p === "media" ? 1 : 2);
      return rank(a.priority) - rank(b.priority);
    });
  for (const tr of ordered) {
    const hay = tr.caseSensitive ? text : norm(text);
    const needle = tr.caseSensitive ? tr.match : norm(tr.match);
    const mode = tr.mode || "contains";
    try {
      if (mode === "exact" && hay.trim() === needle.trim()) return tr.response;
      if (mode === "starts" && hay.startsWith(needle)) return tr.response;
      if (mode === "contains" && hay.includes(needle)) return tr.response;
      if (mode === "regex" && new RegExp(tr.match, tr.caseSensitive ? "" : "i").test(text)) return tr.response;
    } catch { /* regex inválida */ }
  }
  return null;
}


function checkBanned(text: string, banned: string): string | null {
  const list = banned.split(/[,;\n]/).map((s) => norm(s.trim())).filter(Boolean);
  if (!list.length) return null;
  const t = norm(text);
  return list.find((w) => t.includes(w)) ?? null;
}

function ruleBlock(text: string, rules: LocalBrainConfig["rules"]): string | null {
  const t = norm(text);
  for (const r of rules) {
    if (!r.active) continue;
    const kws = (r.content || "").split(/[,;\n]/).map((s) => norm(s.trim())).filter(Boolean);
    if (kws.some((k) => t.includes(k))) return r.name;
  }
  return null;
}

function stylize(text: string, cfg: LocalBrainConfig): string {
  let out = text.trim();
  // required words: garante inclusão suave
  const req = cfg.requiredWords.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  for (const w of req) {
    if (!norm(out).includes(norm(w))) out += ` (${w})`;
  }
  if (!cfg.emojisAllowed) out = out.replace(/[\p{Extended_Pictographic}]/gu, "");
  if (cfg.maxLength > 0 && out.length > cfg.maxLength) out = out.slice(0, cfg.maxLength - 1) + "…";
  return out;
}

function greetingVariant(cfg: LocalBrainConfig, history: LocalBrainMessage[], userName?: string) {
  const already = history.some((m) => m.role === "assistant");
  if (!already && cfg.greeting) return userName ? `${cfg.greeting} Prazer, ${userName}!` : cfg.greeting;
  const hi = userName ? `, ${userName}` : "";
  const base = [
    `Olá${hi}! Sou ${cfg.displayName}, será um prazer atendê-lo.`,
    `Oi${hi}! Aqui é ${cfg.displayName}. Como posso ajudar hoje?`,
    `Bom te ver por aqui${hi}. Sou ${cfg.displayName} e estou à disposição.`,
  ];
  return base[Math.floor(Math.random() * base.length)];
}

function extractName(text: string): string | null {
  const patterns = [
    /meu nome (?:é|eh) ([a-zà-ú]+)/i,
    /me chamo ([a-zà-ú]+)/i,
    /(?:eu )?sou (?:o |a )?([a-zà-ú]+)/i,
    /aqui (?:é|eh) (?:o |a )?([a-zà-ú]+)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m && m[1] && m[1].length > 1 && m[1].length < 20) {
      return m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    }
  }
  return null;
}

function rememberName(history: LocalBrainMessage[]): string | null {
  for (const m of history) {
    if (m.role === "user") {
      const n = extractName(m.content);
      if (n) return n;
    }
  }
  return null;
}

function isQuestion(text: string): boolean {
  if (text.trim().endsWith("?")) return true;
  const t = norm(text);
  return /\b(o que|qual|quais|quando|onde|por que|porque|como|quem|quanto|posso|voce pode|tem |ha |existe)\b/.test(t);
}

function summarizeTopic(text: string): string {
  const clean = text.replace(/[?!.,;]+$/g, "").trim();
  const stripped = clean.replace(/^(o que|qual|quais|quando|onde|por que|porque|como|quem|quanto)\s+(é|eh|sao|são|seria|seriam|posso|vc|voce|você)?\s*/i, "");
  return stripped.length > 90 ? stripped.slice(0, 90).trim() + "…" : stripped;
}

function ackPhrase(userName?: string): string {
  const opts = userName
    ? [`Certo, ${userName}.`, `Entendi, ${userName}.`, `Perfeito, ${userName}.`, `Ótimo, ${userName}.`]
    : ["Certo.", "Entendi perfeitamente.", "Compreendido.", "Ótimo."];
  return opts[Math.floor(Math.random() * opts.length)];
}

/**
 * Retorna true quando o cérebro determinístico NÃO tem uma resposta específica
 * (nenhum gatilho, nenhuma KB relevante e intenção desconhecida). Nesse caso,
 * o chamador deve acionar o fallback com IA para responder de forma profissional.
 */
export function needsAiFallback(message: string, cfg: LocalBrainConfig): boolean {
  if (checkBanned(message, cfg.bannedWords)) return false;
  if (ruleBlock(message, cfg.rules)) return false;
  if (matchTrigger(message, cfg.triggers)) return false;
  const kbHit = findKB(message, cfg.kb);
  if (kbHit && kbHit.content && kbHit.content.trim().length > 0) return false;
  const intent = detectIntent(message);
  if (intent !== "desconhecido") return false;
  if (extractName(message)) return false;
  return true;
}

export function localBrainReply(
  message: string,
  history: LocalBrainMessage[],
  cfg: LocalBrainConfig,
): string {
  const userName = extractName(message) || rememberName(history) || undefined;

  const banned = checkBanned(message, cfg.bannedWords);
  if (banned) {
    return stylize(
      `Peço desculpas${userName ? `, ${userName}` : ""}, mas não posso tratar de assuntos envolvendo "${banned}". Posso te ajudar com algo relacionado à ${cfg.displayName}?`,
      cfg,
    );
  }
  const blocked = ruleBlock(message, cfg.rules);
  if (blocked) {
    return stylize(
      `Sinto muito${userName ? `, ${userName}` : ""}, essa solicitação foi bloqueada pela regra "${blocked}". Se preferir, posso te transferir para um atendente humano.`,
      cfg,
    );
  }

  // 1) Gatilhos personalizados (controle total do OWNER — prioridade máxima)
  const triggered = matchTrigger(message, cfg.triggers);
  if (triggered) {
    let out = triggered;
    if (userName) out = out.replace(/\{nome\}/gi, userName);
    out = out.replace(/\{assistente\}/gi, cfg.displayName);
    return stylize(out, cfg);
  }

  const kbHit = findKB(message, cfg.kb);
  const intent = detectIntent(message);
  const topic = summarizeTopic(message);
  const question = isQuestion(message);

  // 2) KB com conteúdo é resposta autoritativa quando não é saudação/despedida
  if (kbHit && kbHit.content && kbHit.content.trim().length > 0 && intent !== "saudacao" && intent !== "despedida" && intent !== "agradecimento") {
    const prefix = userName ? `${userName}, ` : "";
    return stylize(`${prefix}${kbHit.content.trim()}`, cfg);
  }


  let core = "";
  switch (intent) {
    case "saudacao":
      core = `${greetingVariant(cfg, history, userName)} ${cfg.welcome || "Em que posso ajudar hoje?"}`;
      break;
    case "despedida":
      core = cfg.lastMessage || `Foi um prazer conversar com você${userName ? `, ${userName}` : ""}. Estarei por aqui sempre que precisar.`;
      break;
    case "agradecimento":
      core = `Eu que agradeço${userName ? `, ${userName}` : ""}! Fico feliz em poder ajudar. Precisando de mais alguma coisa, é só me chamar.`;
      break;
    case "preco":
      core = `${ackPhrase(userName)} A Nexora tem um plano gratuito para você começar sem custo e o Plano Pro a partir de R$ 29,90/mês, que libera recursos extras (mais projetos, domínio próprio, mais IA e menos limitações). Quer que eu te explique qual faz mais sentido para o seu uso?`;
      break;
    case "agendar":
      core = `${ackPhrase(userName)} Ficarei feliz em agendar. Poderia me informar uma data e horário de preferência? Assim confirmo a reunião com o time.`;
      break;
    case "humano":
      core = cfg.transferHuman
        ? `Claro${userName ? `, ${userName}` : ""}. Vou transferir você para um atendente humano${cfg.hours ? ` (horário de atendimento: ${cfg.hours})` : ""}. Um instante, por favor.`
        : `No momento nosso atendimento humano está indisponível${userName ? `, ${userName}` : ""}, mas posso registrar sua solicitação e retornaremos o quanto antes.`;
      break;
    case "ajuda":
      core = `Claro${userName ? `, ${userName}` : ""}, estou à disposição. Posso te ajudar com dúvidas sobre a ${cfg.displayName}, agendamentos, planos e transferência para um atendente. Sobre qual desses assuntos você gostaria de falar?`;
      break;
    case "sobre":
      core = `Com prazer${userName ? `, ${userName}` : ""}. Sou ${cfg.displayName}. ${cfg.goal || "Estou aqui para tirar dúvidas, orientar e apresentar as melhores soluções para você."}`;
      break;
    case "contato":
      core = `Claro${userName ? `, ${userName}` : ""}. Você pode falar conosco por aqui mesmo, e a qualquer momento posso encaminhar sua solicitação para um atendente humano.`;
      break;
    case "afirmacao":
      core = `Excelente${userName ? `, ${userName}` : ""}! Pode me dar mais detalhes sobre "${topic}"? Assim consigo te ajudar da melhor forma.`;
      break;
    case "negacao":
      core = `Sem problemas${userName ? `, ${userName}` : ""}. Posso te ajudar com outro assunto?`;
      break;
    default:
      if (extractName(message) && !kbHit) {
        core = `Prazer em conhecê-lo, ${userName}! Como posso te ajudar hoje?`;
      } else if (kbHit) {
        core = `${ackPhrase(userName)} Sobre "${kbHit.title}": ${kbHit.content || "encontrei este item na nossa base de conhecimento e posso te detalhar melhor, é só pedir."}`;
      } else {
        // Fallback autônomo e educado: reconhece o tópico, oferece direções reais da Nexora
        const suggestions = suggestTopics(message, cfg.kb);
        const opener = question
          ? `${ackPhrase(userName)} Entendi sua pergunta sobre "${topic}".`
          : `${ackPhrase(userName)} Anotei o que você disse sobre "${topic}".`;
        const bridge = question
          ? `Ainda não tenho essa resposta exata no meu repertório, mas posso te ajudar com muita coisa aqui na ${cfg.displayName}.`
          : `Para eu te orientar da melhor forma, me conta um pouco mais de contexto.`;
        const hint = suggestions.length
          ? ` Alguns temas em que consigo te ajudar agora: ${suggestions.join(", ")}. Sobre qual desses (ou outro) você quer falar?`
          : ` Se preferir, posso te transferir para um atendente humano para resolver com mais precisão.`;
        core = `${opener} ${bridge}${hint}`;
      }
  }


  if (kbHit && intent !== "desconhecido" && intent !== "saudacao" && intent !== "despedida") {
    core += ` (Relacionado à nossa base: ${kbHit.title}.)`;
  }

  const toneTag = (cfg.tone || "").toLowerCase();
  if (toneTag.includes("formal")) {
    core = core
      .replace(/\boi\b/gi, "Olá")
      .replace(/\bvocê\b/gi, "o(a) senhor(a)")
      .replace(/\bte ajudar\b/gi, "auxiliá-lo(a)")
      .replace(/\bpra\b/gi, "para");
  }
  if (cfg.emojisAllowed && (cfg.creativity ?? 60) >= 70 && intent === "saudacao") core += " 👋";

  return stylize(core, cfg);
}
