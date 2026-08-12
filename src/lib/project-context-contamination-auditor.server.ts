/**
 * NEXORA — PROJECT CONTEXT CONTAMINATION AUDITOR.
 * Detecta e remove artefatos SaaS de projetos APPLICATION.
 */
import { type ProjectIntent } from "./project-intent-classifier";

const SAAS_CONTAMINATION_TOKENS = [
  "pricing",
  "subscription",
  "plan_id",
  "tenant_id",
  "billing",
  "checkout",
  "marketing",
  "crm_",
  "sales_funnel",
  "landing_page",
  "conversion_rate",
  "testimonials",
  "pricing_table"
];

export type ContaminationFinding = {
  key: string;
  value: any;
  reason: string;
};

export function auditProjectContamination(
  intent: ProjectIntent,
  spec: any
): { ok: boolean; findings: ContaminationFinding[] } {
  if (intent !== "application") return { ok: true, findings: [] };

  const findings: ContaminationFinding[] = [];
  const blob = JSON.stringify(spec).toLowerCase();

  for (const token of SAAS_CONTAMINATION_TOKENS) {
    if (blob.includes(token)) {
      findings.push({
        key: token,
        value: "detected in spec blob",
        reason: `Token SaaS "${token}" detectado em projeto APPLICATION.`
      });
    }
  }

  // Checagem estrutural de seções proibidas em APPLICATION
  if (spec.blueprint?.pages) {
    for (const page of spec.blueprint.pages) {
      if (/(pricing|billing|subscription|plans|marketing)/i.test(page.slug)) {
        findings.push({
          key: `page:${page.slug}`,
          value: page.title,
          reason: `Página SaaS "${page.slug}" detectada em projeto APPLICATION.`
        });
      }
    }
  }

  return { ok: findings.length === 0, findings };
}

/**
 * Remove cirurgicamente artefatos contaminados da spec.
 */
export function sanitizeApplicationSpec(spec: any): any {
  if (!spec || typeof spec !== "object") return spec;
  
  const clean = { ...spec };
  
  // Remove landing de marketing se existir
  if (clean.landing) {
    delete clean.landing;
  }

  // Filtra páginas proibidas
  if (clean.blueprint?.pages) {
    clean.blueprint.pages = clean.blueprint.pages.filter((p: any) => 
      !/(pricing|billing|subscription|plans|marketing|checkout)/i.test(p.slug)
    );
  }

  // Filtra navegação
  if (clean.navigation) {
    clean.navigation = clean.navigation.filter((n: any) =>
      !/(pre[çc]os|planos|assinatura|billing|marketing)/i.test(String(n.label || n.route).toLowerCase())
    );
  }

  return clean;
}
