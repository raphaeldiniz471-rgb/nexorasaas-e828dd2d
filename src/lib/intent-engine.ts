/**
 * Intent Engine — detecta a intenção do usuário e o tipo de projeto.
 * Responsabilidade única: classificar o prompt em { intent, projectType }
 * e encaminhar para o pipeline correto (SaaS / Marketplace / Landing / Admin).
 */

export type ProjectIntent =
  | "create_saas"
  | "create_marketplace"
  | "create_landing"
  | "create_admin"
  | "unknown";

export type ProjectType = "saas" | "marketplace" | "landing" | "admin";

export type IntentResult = {
  intent: ProjectIntent;
  projectType: ProjectType;
  confidence: number; // 0..1
  reasons: string[];
};

const RX = {
  marketplace: /marketplace|multi[- ]?loja|multi[- ]?vendedor|classificad/i,
  landing: /landing|institucional|site\s+(institucional|de\s+apresenta)|one[- ]?page/i,
  admin: /\b(admin|painel\s+interno|erp|back[- ]?office|sistema\s+interno)\b/i,
  saas: /\bsaas\b|aplica[cç][aã]o|plataforma|dashboard|gest[aã]o|sistema/i,
};

export function detectIntent(prompt: string, categoryHint?: string): IntentResult {
  const p = String(prompt ?? "");
  const c = String(categoryHint ?? "").toLowerCase();
  const reasons: string[] = [];

  let type: ProjectType = "saas";
  if (c.includes("marketplace") || RX.marketplace.test(p)) {
    type = "marketplace"; reasons.push("match:marketplace");
  } else if (c === "web" || c === "landing" || c.includes("institutional") || RX.landing.test(p)) {
    type = "landing"; reasons.push("match:landing");
  } else if (c.includes("admin") || c.includes("internal") || RX.admin.test(p)) {
    type = "admin"; reasons.push("match:admin");
  } else if (RX.saas.test(p)) {
    type = "saas"; reasons.push("match:saas");
  } else {
    reasons.push("default:saas");
  }

  const intent = (`create_${type}` as ProjectIntent);
  const confidence = reasons[0]?.startsWith("default") ? 0.5 : 0.9;
  return { intent, projectType: type, confidence, reasons };
}
