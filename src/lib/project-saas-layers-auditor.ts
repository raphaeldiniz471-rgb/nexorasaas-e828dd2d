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
  marketing: ["Home", "Planos"],                       // landing + pricing/CTA
  auth: ["Login", "Criar conta"],                      // signup + login
  product: ["Dashboard", "Configurações"],             // app shell
};

const has = (list: string[], name: string) => {
  const n = name.toLowerCase();
  return list.some((p) => p.toLowerCase().includes(n));
};

/** Valida se um projeto/gerado atende as 3 camadas do SaaS. */
export function auditSaaSLayers(
  bp: Pick<ProjectBlueprint, "categoria" | "layers">,
  generated: { pages: string[]; modules: string[] },
): SaaSLayersAudit {
  if (bp.categoria !== "saas") return { ok: true, errors: [], checks: [] };

  const checks: SaaSLayerCheck[] = (["marketing", "auth", "product"] as SaaSLayer[]).map((layer) => {
    const req = LAYER_REQUIREMENTS[layer];
    const missingPages = req.filter((p) => !has(generated.pages, p));
    const present = bp.layers.includes(layer) && missingPages.length === 0
      && (layer !== "product" || generated.modules.length >= 1);
    return { layer, present, missingPages };
  });

  const errors: string[] = [];
  for (const c of checks) {
    if (!c.present) {
      errors.push(`MISSING_SAAS_${c.layer.toUpperCase()}_LAYER`);
    }
  }
  return { ok: errors.length === 0, errors, checks };
}

export const SAAS_LAYERS_DIRECTIVE = `═══ REGRA 24 — SAAS EM 3 CAMADAS OBRIGATÓRIAS ═══
Todo SaaS é composto por: MARKETING (landing, benefícios, funcionalidades, planos, FAQ, CTA "Criar conta"/"Entrar")
+ AUTH (cadastro, login, recuperação) + PRODUCT (dashboard, módulos do nicho, configurações).
Blueprint SaaS deve conter layers=["marketing","auth","product"]. layers.length !== 3 → BLOCK_GENERATION.
Auditoria compara blueprint × projeto: faltando qualquer camada emite
MISSING_SAAS_MARKETING_LAYER | MISSING_SAAS_AUTH_LAYER | MISSING_SAAS_PRODUCT_LAYER e reprova.
SaaS não é só landing. SaaS não é só painel. É software vendável — as 3 camadas juntas.`;
