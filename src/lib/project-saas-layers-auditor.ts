/**
 * Nexora — Regra 24: SaaS composto por 3 camadas obrigatórias.
 */
import type { ProjectBlueprint, SaaSLayer } from "./project-blueprint-resolver";

export type SaaSLayerCheck = {
  layer: SaaSLayer;
  present: boolean;
  missingPages: string[];
};

export type SaaSLayersAudit = {
  ok: boolean;
  errors: string[];
  checks: SaaSLayerCheck[];
};

const LAYER_REQUIREMENTS: Record<SaaSLayer, string[]> = {
  marketing: ["Home", "Planos"],
  auth: ["Login", "Criar conta", "Recuperar senha"],
  product: ["Dashboard", "Configurações"],
};

export const REQUIRED_LANDING_KINDS = [
  "hero", "benefits", "features", "how-it-works",
  "testimonials", "pricing", "cta", // FAQ removido de obrigatório para permitir variação de ritmo V30
];

const FORBIDDEN_PRIMARY_CTA = /whats|whatsapp|falar (com|conosco)|fale conosco/i;

const has = (list: string[], name: string) => {
  const n = name.toLowerCase();
  return list.some((p) => p.toLowerCase().includes(n));
};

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
  const isApp = projectIntent === "application";
  const cat = bp.categoria || "saas";
  
  if (cat !== "saas" && !isApp) return { ok: true, errors: [], checks: [] };

  const checks: SaaSLayerCheck[] = (["marketing", "auth", "product"] as SaaSLayer[]).map((layer) => {
    const req = LAYER_REQUIREMENTS[layer];
    const missingPages = req.filter((p) => !has(generated.pages, p));
    let present = (bp.layers || ["marketing", "auth", "product"]).includes(layer) && missingPages.length === 0;
    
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

  if (isApp) return { ok: true, errors: [], checks };

  const errors: string[] = [];
  for (const c of checks) {
    if (!c.present) {
      errors.push(`MISSING_SAAS_${c.layer.toUpperCase()}_LAYER`);
    }
  }
  if (generated.primaryCta && FORBIDDEN_PRIMARY_CTA.test(generated.primaryCta)) {
    errors.push("FORBIDDEN_PRIMARY_CTA");
  }
  const signup = (generated.signupCtaHref ?? "").toLowerCase();
  const login = (generated.loginCtaHref ?? "").toLowerCase();
  if (signup && !/^\/signup(\/|$|\?)/.test(signup)) errors.push("CTA_SIGNUP_ROUTE_INVALID");
  if (login && !/^\/login(\/|$|\?)/.test(login)) errors.push("CTA_LOGIN_ROUTE_INVALID");
  if (generated.landingIsDashboard) errors.push("LANDING_IS_DASHBOARD");
  if (generated.dashboardRequiresAuth === false) errors.push("DASHBOARD_NOT_GATED");
  return { ok: errors.length === 0, errors, checks };
}
