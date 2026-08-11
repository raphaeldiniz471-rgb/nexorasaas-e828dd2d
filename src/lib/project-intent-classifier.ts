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
    regex: /\b(site\s+institucional|p[áa]gina\s+institucional|landing\s*page|hotsite|portf[óo]lio|blog)\b/i,
  },
  {
    intent: "saas",
    regex: /\b(saas|s\.a\.a\.s|micro\s*saas|plataforma\s+de\s+gest[ãa]o|software\s+como\s+servi[çc]o|multi[-\s]*tenant)\b/i,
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
    regex: /\b(aplicativo|app\b|aplica[çc][ãa]o\s+funcional|web\s*app)\b/i,
  },
];

export function classifyProjectIntent(prompt: string): ProjectIntent | null {
  const text = (prompt || "").toLowerCase();
  if (!text.trim()) return null;
  
  // Prioridade 1: SaaS explícito
  if (/\b(saas|s\.a\.a\.s)\b/i.test(text)) return "saas";
  
  // Prioridade 2: Application (se não for SaaS explícito)
  if (/\b(aplicativo|app\b|aplica[çc][ãa]o)\b/i.test(text)) return "application";

  for (const { intent, regex } of RULES) {
    if (regex.test(text)) return intent;
  }
  
  // Fallback baseado em palavras-chave
  if (text.includes("gestão") || text.includes("dashboard")) return "saas";
  if (text.includes("site") || text.includes("landing")) return "website";
  
  return null;
}

export function requiresDiscoveryInterview(prompt: string): boolean {
  const intent = classifyProjectIntent(prompt);
  
  // APPLICATION nunca tem entrevista automática
  if (intent === "application") return false;
  
  // SAAS sempre tem
  if (intent === "saas" || intent === "marketplace" || intent === "internal") return true;
  
  // WEBSITE/Ecommerce só se for complexo (regra mantida)
  const COMPLEXITY_RX = /\b(multi[-\s]*tenant|assinaturas?|planos?|permiss[õo]es|dashboard|painel)\b/i;
  if (COMPLEXITY_RX.test(prompt)) return true;
  
  return false;
}
