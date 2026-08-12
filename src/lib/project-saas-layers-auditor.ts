/**
 * Nexora — Regra 24: SaaS composto por 3 camadas obrigatórias.
 * Marketing (landing pública + planos + CTA) · Auth (cadastro/login/reset) · Product (dashboard + módulos + settings).
 * Nenhuma camada pode faltar. Faltou uma → BLOCK_GENERATION.
 */
import type { ProjectBlueprint, SaaSLayer } from "./project-blueprint-resolver";

export type SaaSLayerCheck = {
  layer: SaaSLayer;
  present: boolean;
  missingPages: string[];
};

export type SaaSLayersAudit = {
  ok: boolean;
  errors: string[];       // MISSING_SAAS_*_LAYER
  checks: SaaSLayerCheck[];
};

const LAYER_REQUIREMENTS: Record<SaaSLayer, string[]> = {
  marketing: ["Home", "Planos"],                                   // landing + pricing/CTA
  auth: ["Login", "Criar conta", "Recuperar senha"],               // signup + login + reset
  product: ["Dashboard", "Configurações"],                         // app shell
};

/** Seções mínimas da landing pública de qualquer SaaS. */
export const REQUIRED_LANDING_KINDS = [
  "hero", "benefits", "features", "how-it-works",
  "testimonials", "pricing", "faq", "cta",
];


/** CTAs primários proibidos na landing SaaS. */
const FORBIDDEN_PRIMARY_CTA = /whats|whatsapp|falar (com|conosco)|fale conosco/i;

const has = (list: string[], name: string) => {
  const n = name.toLowerCase();
  return list.some((p) => p.toLowerCase().includes(n));
};

/** Valida se um projeto/gerado atende as 3 camadas do SaaS. */
export function auditSaaSLayers(
  bp: Pick<ProjectBlueprint, "categoria" | "layers">,
  generated: {
    pages: string[];
    modules: string[];
    landingSectionKinds?: string[];
    primaryCta?: string | null;
    signupCtaHref?: string | null;
    loginCtaHref?: string | null;
    dashboardRequiresAuth?: boolean;
    landingIsDashboard?: boolean;
  },
  projectIntent?: string,
): SaaSLayersAudit {
  // Se for aplicativo e a categoria foi detectada como saas pelo blueprint, 
  // permitimos que o orquestrador filtre via Taxonomia, mas aqui marcamos como ok se for application
  // para evitar duplicação de lógica, embora o orchestrator já vá tratar o errorCode.
  // No entanto, para ser explícito:
  const isApp = projectIntent === "application";
  const cat = bp.categoria || "saas";
  
  if (cat !== "saas" && !isApp) return { ok: true, errors: [], checks: [] };

  console.log(`[layers-auditor] cat=${cat} intent=${projectIntent} layers=[${bp.layers.join(",")}]`);


  // Log de auditoria para trace de decisão
  console.log(`[layers-auditor] category=${bp.categoria} intent=${projectIntent} isApp=${isApp}`);



  const checks: SaaSLayerCheck[] = (["marketing", "auth", "product"] as SaaSLayer[]).map((layer) => {
    const req = LAYER_REQUIREMENTS[layer];
    const missingPages = req.filter((p) => !has(generated.pages, p));
    let present = bp.layers.includes(layer) && missingPages.length === 0;
    if (layer === "product") present = present && generated.modules.length >= 1;
    if (layer === "marketing" && generated.landingSectionKinds) {
      const kinds = generated.landingSectionKinds.map((k) => k.toLowerCase());
      const missingKinds = REQUIRED_LANDING_KINDS.filter((k) => !kinds.includes(k));
      if (missingKinds.length) {
        present = false;
        missingPages.push(...missingKinds.map((k) => `section:${k}`));
      }
    }
    return { layer, present, missingPages };
  });

  const errors: string[] = [];
  for (const c of checks) {
    if (!c.present) {
      errors.push(`MISSING_SAAS_${c.layer.toUpperCase()}_LAYER`);
    }
  }
  if (generated.primaryCta && FORBIDDEN_PRIMARY_CTA.test(generated.primaryCta)) {
    errors.push("FORBIDDEN_PRIMARY_CTA");
  }
  // Contrato: CTAs devem apontar para /signup e /login
  const signup = (generated.signupCtaHref ?? "").toLowerCase();
  const login = (generated.loginCtaHref ?? "").toLowerCase();
  if (signup && !/^\/signup(\/|$|\?)/.test(signup)) errors.push("CTA_SIGNUP_ROUTE_INVALID");
  if (login && !/^\/login(\/|$|\?)/.test(login)) errors.push("CTA_LOGIN_ROUTE_INVALID");
  // Contrato: Dashboard não pode ser a landing pública; deve exigir auth.
  if (generated.landingIsDashboard) errors.push("LANDING_IS_DASHBOARD");
  if (generated.dashboardRequiresAuth === false) errors.push("DASHBOARD_NOT_GATED");
  return { ok: errors.length === 0, errors, checks };
}


export const SAAS_LAYERS_DIRECTIVE = `═══ REGRA 24 — SAAS EM 3 CAMADAS OBRIGATÓRIAS ═══
Todo SaaS é composto por: MARKETING (landing, benefícios, funcionalidades, planos, FAQ, CTA "Criar conta"/"Entrar")
+ AUTH (cadastro, login, recuperação) + PRODUCT (dashboard, módulos do nicho, configurações).
Blueprint SaaS deve conter layers=["marketing","auth","product"]. layers.length !== 3 → BLOCK_GENERATION.
Auditoria compara blueprint × projeto: faltando qualquer camada emite
MISSING_SAAS_MARKETING_LAYER | MISSING_SAAS_AUTH_LAYER | MISSING_SAAS_PRODUCT_LAYER e reprova.
SaaS não é só landing. SaaS não é só painel. É software vendável — as 3 camadas juntas.`;
