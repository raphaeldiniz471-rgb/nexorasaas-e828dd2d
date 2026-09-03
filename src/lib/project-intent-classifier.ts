import { analyzeSaasPromptCompleteness } from "./saas-prompt-completeness";
/**
 * Nexora — Classificador Único de Intenção de Projeto.
 *
 * WEBSITE, SAAS ou APPLICATION.
 */

export type ProjectIntent =
  | "saas"
  | "application"
  | "website"
  | "marketplace"
  | "internal"
  | "ecommerce";

const RULES: { intent: ProjectIntent; regex: RegExp }[] = [
  {
    intent: "website",
    regex: /\b(site\s+institucional|p[áa]gina\s+institucional|landing\s*page|hotsite|portf[óo]lio|blog|site\s+para\s+cl[íi]nica)\b/i,
  },
  {
    intent: "saas",
    regex: /\b(saas|s\.a\.a\.s|micro\s*saas|plataforma\s+de\s+gest[ãa]o|software\s+como\s+servi[çc]o|multi[-\s]*tenant|saas\s+de\s+gest[ãa]o)\b/i,
  },
  {
    intent: "marketplace",
    regex: /\b(marketplace|multi[-\s]*vendedor)\b/i,
  },
  {
    intent: "ecommerce",
    regex: /\b(loja\s+(online|virtual)|e-?commerce)\b/i,
  },
  {
    intent: "application",
    regex: /\b(aplicativo|app\b|aplica[çc][ãa]o\s+funcional|web\s*app|aplicativo\s+de\s+lista\s+de\s+tarefas|aplicativo\s+mobile|aplicativo\s+web)\b/i,
  },
];

/** Normaliza texto: lowercase, sem acentos, pontuação virando espaço. */
function normalizeText(input: string): string {
  return (input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const APPLICATION_KEYWORD_RX =
  /\b(aplicativos?|apps?|aplicacoes?|aplicacao|web\s*apps?|mobile\s*apps?|sistema\s+com\s+login|painel\s+(para|pra)\s+(eu\s+)?(gerenciar|controlar)|ferramenta\s+interna|controle\s+de\s+\w+|gerenciador\s+de\s+\w+)\b/;

/**
 * POLARIDADE DE CLÁUSULA (V39.3).
 * "Não use layout padrão de SaaS" NÃO é um pedido de SaaS.
 * Remove cláusulas negativas antes de qualquer classificação por palavra-chave.
 */
const NEGATIVE_CLAUSE_RX =
  /(^|\b)(nao|n[ãa]o|sem|evite|evitar|evitando|nada de|jamais|nunca|proibido|fuja de|longe de|no |avoid|without|never|don t|do not|dont|sin |evita|evitar)\b/;

const NEGATIVE_MARKER_WORD_RX =
  /\b(nao|não|sem|evite|evitar|evitando|jamais|nunca|proibido|avoid|without|never|dont|sin)\b/i;

/** Mantém apenas o trecho POSITIVO da cláusula (antes do marcador negativo). */
function cutAtNegativeMarker(clause: string): string {
  const match = NEGATIVE_MARKER_WORD_RX.exec(clause);
  if (!match) return clause.trim();
  return clause.slice(0, match.index).trim();
}

export function stripNegativeClauses(prompt: string): string {
  const lines = (prompt || "").split(/\r?\n/);
  const kept: string[] = [];
  let inheritedNegative = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      inheritedNegative = false;
      continue;
    }
    const lineNorm = normalizeText(line);
    const lineIsNegativeHeader = NEGATIVE_CLAUSE_RX.test(lineNorm) && /[:—-]\s*$/.test(line);
    if (lineIsNegativeHeader) {
      inheritedNegative = true;
      continue;
    }
    // Item de lista continua herdando a negação do cabeçalho ("Não use:")
    const isListItem = /^([-*•]|\d+[.)])\s+/.test(line);
    if (inheritedNegative && isListItem) continue;
    if (inheritedNegative && !isListItem) inheritedNegative = false;

    for (const clause of line.split(/[;,.]+/)) {
      const c = clause.trim();
      if (!c) continue;
      // POLARIDADE PARCIAL: "Crie um aplicativo sem landing page" mantém o
      // pedido positivo ("Crie um aplicativo") e descarta só o trecho negativo.
      const positivePart = cutAtNegativeMarker(c);
      if (positivePart) kept.push(positivePart);
    }
  }
  return kept.join(". ");
}

/** FONTE ÚNICA: intenção explícita de aplicativo no prompt. */
export function detectExplicitApplicationIntent(prompt: string): boolean {
  return APPLICATION_KEYWORD_RX.test(normalizeText(stripNegativeClauses(prompt)));
}

export function classifyProjectIntent(prompt: string, existingSpec?: any): ProjectIntent | null {
  // 1. APPLICATION INTENT LOCK: Prioridade máxima para o estado persistido
  if (existingSpec?.projectIntent) {
    return existingSpec.projectIntent as ProjectIntent;
  }
  if (existingSpec?.intention?.intent) {
     return existingSpec.intention.intent as ProjectIntent;
  }

  const raw = (prompt || "").toLowerCase();
  if (!raw.trim()) return null;

  // Só o que o usuário PEDIU (cláusulas negativas removidas) classifica o projeto.
  const text = stripNegativeClauses(prompt).toLowerCase() || raw;

  // 2. APPLICATION KEYWORD GATE — precede qualquer classificação SaaS.
  if (detectExplicitApplicationIntent(prompt)) return "application";

  // 3. PEDIDO EXPLÍCITO DE SITE é soberano sobre palavras-chave de software.
  const explicitWebsite = EXPLICIT_WEBSITE_RX.test(text);

  const hasSaasKeyword = /\b(saas|s\.a\.a\.s)\b/i.test(text);
  if (hasSaasKeyword && !explicitWebsite) return "saas";

  if (explicitWebsite) {
    if (/\b(loja\s+(online|virtual)|e-?commerce)\b/i.test(text)) return "ecommerce";
    return "website";
  }

  for (const { intent, regex } of RULES) {
    if (regex.test(text)) return intent;
  }
  
  // Fallback baseado em palavras-chave operacionais
  if (text.includes("gestão") || text.includes("dashboard") || text.includes("erp") || text.includes("crm")) {
     // Se for dashboard genérico ou sistema de gestão, o padrão é SaaS a menos que "aplicativo" seja dito
     return "saas";
  }
  if (text.includes("site") || text.includes("landing") || text.includes("página")) return "website";
  
  return null;
}


/** O prompt já responde tudo o que a entrevista perguntaria? */
export function isSaasPromptSelfSufficient(prompt: string): boolean {
  try {
    // Import estático evitado de propósito? Não: mantido estático abaixo.
    return analyzeSaasPromptCompleteness(prompt).complete;
  } catch {
    return false;
  }
}

/** Pedido explícito de SITE (marketing/conteúdo) — soberano sobre heurística. */
const EXPLICIT_WEBSITE_RX =
  /\b(site|website|web\s*site|landing\s*page|hotsite|one\s*page|p[áa]gina\s+(web|inicial|institucional)|portf[óo]lio)\b/i;

/** Sinais REAIS de software (não bastam palavras de marketing como "planos"). */
const SOFTWARE_SIGNALS: RegExp[] = [
  /\bmulti[-\s]*tenant\b/i,
  /\bassinaturas?\s+recorrentes?\b/i,
  /\b(login|cadastro)\s+de\s+(usu[áa]rios?|clientes?)\b/i,
  /\bpainel\s+(administrativo|de\s+controle|do\s+cliente)\b/i,
  /\bdashboard\s+(com|de)\s+(dados|m[ée]tricas|indicadores)\b/i,
  /\bbanco\s+de\s+dados\b/i,
  /\bpermiss[õo]es\s+de\s+acesso\b/i,
  /\bperfis?\s+de\s+(usu[áa]rio|acesso)\b/i,
  /\b(crud|api\s+pr[óo]pria|autentica[çc][ãa]o)\b/i,
];

export function requiresDiscoveryInterview(prompt: string, existingSpec?: any): boolean {
  const intent = classifyProjectIntent(prompt, existingSpec);

  // 3. APPLICATION DEVE TER UM FLUXO PRÓPRIO -> Bypassa entrevista
  // CUIDADO: Se o prompt for muito curto ou insuficiente, a UI pode ainda forçar o briefing,
  // mas o dispatcher não deve abrir o SaasDiscoveryWizard.
  if (intent === "application") return false;

  // SAAS: entrevista SÓ quando o prompt não responde tudo. Prompt completo
  // (tipo, módulos, perfis, acessos, modelo de negócio e landing) inicia a
  // construção imediatamente.
  if (intent === "saas" || intent === "marketplace" || intent === "internal") {
    return !isSaasPromptSelfSufficient(prompt);
  }

  // WEBSITE/Ecommerce: pedido explícito de SITE NUNCA abre entrevista de SaaS.
  // Palavras de marketing ("planos", "agendamento", "painel") não transformam
  // um site em software — só sinais reais de aplicação, e mesmo assim apenas
  // quando o usuário não pediu explicitamente um site.
  if (EXPLICIT_WEBSITE_RX.test(prompt)) return false;

  const positive = stripNegativeClauses(prompt) || prompt;
  const signals = SOFTWARE_SIGNALS.filter((rx) => rx.test(positive)).length;
  return signals >= 2;
}
