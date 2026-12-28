/**
 * CREDIT POLICY — camada pura (sem rede, sem banco).
 *
 * Traduz intenções de produto em códigos oficiais de operação do Credit Engine.
 * O custo NUNCA vem do frontend: quem resolve valor é o catálogo
 * `credit_operation_types` no banco, lido pelo motor no servidor.
 */

/** Economia diária oficial: todo plano renova créditos a cada dia. */
export const FREE_DAILY_CREDITS = 50;
export const PRO_DAILY_CREDITS = 150;
export const PRO_PLUS_DAILY_CREDITS = 300;
export const CREDIT_TIMEZONE = "America/Sao_Paulo";

export type PlanSlug = "free" | "pro" | "pro_plus";

/** Créditos diários do plano (espelha credit_wallet_ensure no banco). */
export function planDailyCredits(plan: PlanSlug | string | null | undefined): number {
  if (plan === "pro_plus") return PRO_PLUS_DAILY_CREDITS;
  if (plan === "pro") return PRO_DAILY_CREDITS;
  return FREE_DAILY_CREDITS;
}

/** Texto humano do ciclo de créditos. */
export function planCycleLabel(plan: PlanSlug | string | null | undefined): string {
  return `${planDailyCredits(plan)} créditos por dia`;
}


/** Códigos oficiais (espelham credit_operation_types.code). */
export const OPERATION = {
  AI_QUESTION: "ai.question",
  TEXT_SMALL_EDIT: "text.small_edit",
  SIMPLE_CHANGE: "project.simple_change",
  VISUAL_SIMPLE: "visual.simple_change",
  COMPONENT: "component.generate",
  SECTION: "section.generate",
  CODE_ANALYZE: "code.analyze",
  BUG_SIMPLE: "bug.fix_simple",
  STRUCTURAL_CHANGE: "project.structural_change",
  CODE_REFACTOR: "code.refactor",
  PAGE: "page.create",
  IMAGE: "image.generate",
  AI_COMPLEX_CHANGE: "ai.complex_change",
  BUG_COMPLEX: "bug.fix_complex",
  LANDING: "landing.create",
  SITE: "site.create",
  DASHBOARD: "dashboard.create",
  APPLICATION: "application.create",
  SYSTEM: "system.create",
  EDU_PLAN: "edu.plan",
  EDU_LESSON: "edu.lesson",
  EDU_EXERCISE: "edu.exercise",
  EDU_SIMULATION: "edu.simulation",
  DOCUMENT: "document.generate",
} as const;

export type OperationCode = (typeof OPERATION)[keyof typeof OPERATION];

/** Intenções do AI Builder → operação econômica oficial. */
export const BUILDER_INTENT_OPERATION: Record<string, OperationCode> = {
  micro: OPERATION.TEXT_SMALL_EDIT,
  medium: OPERATION.VISUAL_SIMPLE,
  big: OPERATION.STRUCTURAL_CHANGE,
  full: OPERATION.SITE,
  premium: OPERATION.APPLICATION,
  sales: OPERATION.CODE_ANALYZE,
};

/** Experiência resolvida do projeto → operação de criação. */
export function operationForExperience(experience: string | null | undefined): OperationCode {
  const e = String(experience ?? "").toLowerCase();
  if (/system|erp|plataforma complexa/.test(e)) return OPERATION.SYSTEM;
  if (/app|application|aplicativo/.test(e)) return OPERATION.APPLICATION;
  if (/dashboard|painel/.test(e)) return OPERATION.DASHBOARD;
  if (/landing/.test(e)) return OPERATION.LANDING;
  return OPERATION.SITE;
}

export function builderIntentOperation(intent: string): OperationCode {
  return BUILDER_INTENT_OPERATION[intent] ?? OPERATION.SIMPLE_CHANGE;
}

/** Mensagens humanas de saldo insuficiente (pt-BR, sem erro genérico). */
export function insufficientCreditsMessage(input: {
  cost: number;
  balance: number;
  plan?: string | null;
  nextResetAt?: string | null;
}): string {
  const base = `Você ficou sem créditos. Esta ação usa ${input.cost} e você tem ${input.balance}.`;
  if (input.plan === "free" && input.nextResetAt) {
    const hours = Math.max(1, Math.ceil((new Date(input.nextResetAt).getTime() - Date.now()) / 3_600_000));
    return `${base} Seus créditos gratuitos serão renovados em ${hours} hora(s).`;
  }
  return `${base} Compre créditos para continuar criando.`;
}

/** Chave de idempotência determinística por tentativa de operação. */
export function buildIdempotencyKey(parts: Array<string | number | null | undefined>): string {
  return parts
    .map((p) => String(p ?? "").trim())
    .filter(Boolean)
    .join(":")
    .slice(0, 240);
}

/** Ações que NUNCA consomem créditos. */
export const FREE_ACTIONS = [
  "open_project",
  "navigate",
  "manual_edit",
  "manual_save",
  "view_dashboard",
  "view_history",
  "view_settings",
  "publish_existing_version",
] as const;

export function isFreeAction(action: string): boolean {
  return (FREE_ACTIONS as readonly string[]).includes(action);
}
