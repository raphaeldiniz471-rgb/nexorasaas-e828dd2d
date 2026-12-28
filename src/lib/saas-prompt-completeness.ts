/**
 * NEXORA — COMPLETUDE DO PROMPT DE SaaS.
 *
 * Regra: a entrevista (Discovery Wizard) só é exigida quando o prompt NÃO
 * responde tudo. Se o prompt já diz o que deve ser feito — tipo de sistema,
 * módulos, perfis de acesso, dashboards/áreas de login, modelo de negócio,
 * decisão de landing page e direção de design — o projeto começa a ser feito
 * imediatamente, com o Documento Mestre derivado do próprio prompt.
 *
 * 100% determinístico (sem IA) e reutilizado no cliente e no servidor.
 */
import { extractAnswersFromPrompt } from "./prompt-prefill";

export type SaasPromptDimension =
  | "systemType"
  | "modules"
  | "roles"
  | "access"
  | "business"
  | "landing"
  | "design"
  | "database";

export type SaasPromptCompleteness = {
  complete: boolean;
  score: number;
  missing: SaasPromptDimension[];
  answers: Record<string, unknown>;
};

/** Mínimo de dimensões respondidas para dispensar a entrevista. */
const REQUIRED: SaasPromptDimension[] = ["systemType", "modules", "roles", "access", "business", "landing"];
const MIN_PROMPT_LENGTH = 180;

const arr = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : []);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * Analisa o prompt e devolve, além do veredito, as respostas já normalizadas
 * para o Documento Mestre (mesmo formato do Discovery Wizard).
 */
export function analyzeSaasPromptCompleteness(prompt: string): SaasPromptCompleteness {
  const text = (prompt ?? "").trim();
  const { patch } = extractAnswersFromPrompt(text);

  const modules = arr(patch.modules);
  const roles = arr(patch.roles);
  const dashboards = arr(patch.dashboards);
  const logins = arr(patch.logins);
  const designStyles = arr(patch.designStyles);
  const dbFeatures = arr(patch.dbFeatures);

  const present: Record<SaasPromptDimension, boolean> = {
    systemType: !!str(patch.systemType),
    modules: modules.length >= 3,
    roles: roles.length >= 2,
    access: dashboards.length >= 1 || logins.length >= 1,
    business: !!str(patch.business),
    landing: typeof patch.hasLanding === "boolean",
    design: designStyles.length >= 1 || !!str(patch.palette) || !!str(patch.typography),
    database: dbFeatures.length >= 2,
  };

  const missing = (Object.keys(present) as SaasPromptDimension[]).filter((k) => !present[k]);
  const score = Math.round(((8 - missing.length) / 8) * 100);
  const requiredOk = REQUIRED.every((k) => present[k]);
  const complete = text.length >= MIN_PROMPT_LENGTH && requiredOk;

  return { complete, score, missing, answers: complete ? buildAnswersFromPrompt(text, patch) : patch };
}

/**
 * Completa o que o prompt não disse com padrões seguros e coerentes — usado
 * apenas quando o prompt já respondeu todas as dimensões obrigatórias.
 */
export function buildAnswersFromPrompt(prompt: string, prefill?: Record<string, unknown>): Record<string, unknown> {
  const patch = prefill ?? extractAnswersFromPrompt(prompt).patch;
  const roles = arr(patch.roles);
  const dashboards = arr(patch.dashboards);
  const logins = arr(patch.logins);
  const hasLanding = typeof patch.hasLanding === "boolean" ? patch.hasLanding : true;

  return {
    ...patch,
    name: str(patch.name) || "",
    sloganMode: str(patch.name) ? "ai" : "ai",
    description: str(patch.description) || prompt.slice(0, 400),
    systemType: str(patch.systemType) || "Outro",
    systemTypeCustom: str(patch.systemType) ? "" : prompt.slice(0, 60),
    modules: arr(patch.modules),
    roles,
    dashboards: dashboards.length ? dashboards : roles.slice(0, 3),
    logins: logins.length ? logins : roles.slice(0, 3),
    loginFeatures: arr(patch.loginFeatures).length ? arr(patch.loginFeatures) : ["Recuperação de senha"],
    hasLanding,
    landingPages: hasLanding ? (arr(patch.landingPages).length ? arr(patch.landingPages) : ["Início", "Preços", "Contato"]) : [],
    landingExtras: hasLanding ? arr(patch.landingExtras) : [],
    designStyles: arr(patch.designStyles).length ? arr(patch.designStyles) : ["Minimalista", "Premium"],
    dbFeatures: arr(patch.dbFeatures).length ? arr(patch.dbFeatures) : ["Tabelas", "Relacionamentos", "RLS", "Policies", "Auditoria"],
    // Origem explícita: nada foi respondido em entrevista.
    discoverySource: "prompt",
  };
}
