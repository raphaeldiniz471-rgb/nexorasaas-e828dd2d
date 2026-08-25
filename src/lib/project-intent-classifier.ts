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
  /\b(aplicativos?|apps?|aplicacoes?|aplicacao|web\s*apps?|mobile\s*apps?)\b/;

/** FONTE ÚNICA: intenção explícita de aplicativo no prompt. */
export function detectExplicitApplicationIntent(prompt: string): boolean {
  return APPLICATION_KEYWORD_RX.test(normalizeText(prompt));
}

export function classifyProjectIntent(prompt: string, existingSpec?: any): ProjectIntent | null {
  // 1. APPLICATION INTENT LOCK: Prioridade máxima para o estado persistido
  if (existingSpec?.projectIntent) {
    return existingSpec.projectIntent as ProjectIntent;
  }
  if (existingSpec?.intention?.intent) {
     return existingSpec.intention.intent as ProjectIntent;
  }

  const text = (prompt || "").toLowerCase();
  if (!text.trim()) return null;

  // 2. APPLICATION KEYWORD GATE — precede qualquer classificação SaaS.
  if (detectExplicitApplicationIntent(prompt)) return "application";

  const hasSaasKeyword = /\b(saas|s\.a\.a\.s)\b/i.test(text);
  if (hasSaasKeyword) return "saas";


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
  
  // WEBSITE/Ecommerce só se for complexo
  const COMPLEXITY_RX = /\b(multi[-\s]*tenant|assinaturas?|planos?|permiss[õo]es|dashboard|painel|login|banco\s+de\s+dados)\b/i;
  if (COMPLEXITY_RX.test(prompt)) return true;
  
  return false;
}
