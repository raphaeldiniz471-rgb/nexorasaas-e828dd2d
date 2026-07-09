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
  kb?: { title: string; type?: string; content?: string }[];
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
  if (!kb?.length) return null;
  const t = norm(text);
  const tokens = t.split(/\s+/).filter((w) => w.length > 3);
  let best: { title: string; content?: string; score: number } | null = null;
  for (const item of kb) {
    const title = norm(item.title || "");
    if (!title) continue;
    let score = 0;
    for (const tok of tokens) if (title.includes(tok)) score += 2;
    if (t.includes(title)) score += 5;
    if (score > (best?.score ?? 1)) best = { title: item.title, content: item.content, score };
  }
  return best ? { title: best.title, content: best.content } : null;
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

function greetingVariant(cfg: LocalBrainConfig, history: LocalBrainMessage[]) {
  const already = history.some((m) => m.role === "assistant");
  if (!already && cfg.greeting) return cfg.greeting;
  const base = [
    `Oi! Sou ${cfg.displayName}.`,
    `Olá! Aqui é ${cfg.displayName}.`,
    `Oi, tudo bem? Sou ${cfg.displayName}.`,
  ];
  return base[Math.floor(Math.random() * base.length)];
}

export function localBrainReply(
  message: string,
  history: LocalBrainMessage[],
  cfg: LocalBrainConfig,
): string {
  // 1. Regras (bloqueio de conteúdo do próprio usuário)
  const banned = checkBanned(message, cfg.bannedWords);
  if (banned) {
    return stylize(
      `Não posso tratar de assuntos envolvendo "${banned}". Posso te ajudar em outra coisa relacionada à ${cfg.displayName}?`,
      cfg,
    );
  }
  const blocked = ruleBlock(message, cfg.rules);
  if (blocked) {
    return stylize(
      `Essa solicitação foi bloqueada pela regra "${blocked}". Se precisar, posso te transferir para um atendente.`,
      cfg,
    );
  }

  // 2. KB primeiro (mais específico)
  const kbHit = findKB(message, cfg.kb);
  const intent = detectIntent(message);

  let core = "";
  switch (intent) {
    case "saudacao":
      core = `${greetingVariant(cfg, history)} ${cfg.welcome || "Como posso ajudar hoje?"}`;
      break;
    case "despedida":
      core = cfg.lastMessage || "Foi ótimo falar com você. Até a próxima!";
      break;
    case "agradecimento":
      core = "Imagina! Estou aqui sempre que precisar.";
      break;
    case "preco":
      core = "Trabalhamos com planos flexíveis. Posso te enviar uma proposta ou te levar até a página de planos — o que prefere?";
      break;
    case "agendar":
      core = "Perfeito. Me diga uma data e horário aproximado que confirmo a reunião com o time.";
      break;
    case "humano":
      core = cfg.transferHuman
        ? `Vou transferir para um atendente humano${cfg.hours ? ` (horário: ${cfg.hours})` : ""}. Um momento…`
        : "No momento não há atendimento humano ativo, mas posso registrar sua solicitação.";
      break;
    case "ajuda":
      core = `Posso te ajudar com: dúvidas sobre a Nexora, agendamentos, planos e transferência para um atendente. Sobre o que você quer falar?`;
      break;
    case "sobre":
      core = `Sou ${cfg.displayName}. ${cfg.goal || "Estou aqui para tirar dúvidas e apresentar soluções."}`;
      break;
    case "contato":
      core = "Você pode falar com a gente por aqui mesmo ou solicitar transferência para um atendente humano.";
      break;
    case "afirmacao":
      core = "Ótimo! Me conta mais detalhes para eu seguir com você.";
      break;
    case "negacao":
      core = "Sem problema. Posso te ajudar em outra coisa?";
      break;
    default:
      core = kbHit
        ? `Sobre "${kbHit.title}": ${kbHit.content || "encontrei esse item na base de conhecimento. Quer que eu detalhe?"}`
        : `Entendi. Sobre "${message.slice(0, 80)}" — pode me dar um pouco mais de contexto para eu te ajudar melhor?`;
  }

  if (kbHit && intent !== "desconhecido" && intent !== "saudacao") {
    core += ` (relacionado: ${kbHit.title})`;
  }

  // 3. Aplicação de tom leve
  const toneTag = (cfg.tone || "").toLowerCase();
  if (toneTag.includes("formal")) core = core.replace(/\boi\b/gi, "Olá").replace(/\bvocê\b/gi, "o(a) senhor(a)");
  if (cfg.emojisAllowed && (cfg.creativity ?? 60) >= 70 && intent === "saudacao") core += " 👋";

  return stylize(core, cfg);
}
