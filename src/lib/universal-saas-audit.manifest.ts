/**
 * UNIVERSAL SAAS AUDIT MANIFEST — contrato oficial da auditoria extrema.
 *
 * Produzido pelo agente `universal_saas_auditor`, que age como cliente,
 * usuário final, designer, especialista de produto e QA sobre o pipeline:
 *
 *   Entrada → Documento Mestre → Product Reasoning → Business Runtime
 *   → Database Intelligence → Páginas → SaaS → Simulação → QA → Publicação
 *
 * Nenhum teste existe sem `scenario`, `expectedBehavior`, `actualBehavior`
 * e `evidence`.
 */

export type AuditStatus = "passed" | "failed" | "warning";
export type AuditSeverity = "critical" | "high" | "medium" | "low" | "none";

export type AuditAgent =
  | "universal_saas_auditor"
  | "product_reasoning"
  | "business_runtime"
  | "database_intelligence"
  | "ui_composer"
  | "frontend_agent"
  | "saas_simulation"
  | "autonomous_qa";

export type AuditTest = {
  id: string;
  scenario: string;
  inputPrompt: string;
  expectedBehavior: string;
  actualBehavior: string;
  evidence: string[];
  status: AuditStatus;
  severity: AuditSeverity;
  responsibleAgent: AuditAgent;
};

/** Cliente simulado: exatamente o que um usuário real responderia. */
export type AuditClient = {
  id: string;
  industry: string;
  label: string;
  prompt: string;
  /** Documento Mestre resultante da entrevista. */
  master: unknown;
};

/** Produto materializado pelo pipeline para um cliente. */
export type GeneratedProduct = {
  clientId: string;
  industry: string;
  label: string;
  modules: string[];
  entities: string[];
  tables: string[];
  roles: string[];
  workflows: string[];
  dashboardWidgets: string[];
  landingBlocks: string[];
  landingHeadline: string;
  copySample: string[];
  qaStatus: "APPROVED" | "REPROVED" | "UNAVAILABLE";
  /** Assinatura estrutural usada nos testes de template. */
  fingerprint: string;
};

export type AuditScore = {
  product: number;
  personalization: number;
  originality: number;
  ux: number;
  database: number;
  security: number;
  performance: number;
  userExperience: number;
  overall: number;
};

export type UniversalSaasAuditManifest = {
  generatedAt: string;
  testedIndustries: string[];
  generatedProducts: GeneratedProduct[];
  personalizationTests: AuditTest[];
  templateSimilarityTests: AuditTest[];
  pageStructureTests: AuditTest[];
  uxTests: AuditTest[];
  businessTests: AuditTest[];
  securityTests: AuditTest[];
  performanceTests: AuditTest[];
  finalScore: AuditScore;
  approved: boolean;
  blockers: AuditTest[];
};

export const AUDIT_SECTIONS = [
  "personalizationTests",
  "templateSimilarityTests",
  "pageStructureTests",
  "uxTests",
  "businessTests",
  "securityTests",
  "performanceTests",
] as const;

export type AuditSection = (typeof AUDIT_SECTIONS)[number];

export function allAuditTests(m: UniversalSaasAuditManifest): AuditTest[] {
  return AUDIT_SECTIONS.flatMap((k) => m[k]);
}

export function auditBlockers(m: UniversalSaasAuditManifest): AuditTest[] {
  return allAuditTests(m).filter(
    (t) => t.status === "failed" && (t.severity === "critical" || t.severity === "high"),
  );
}

/** Jaccard sobre tokens — usado nos testes de similaridade/template. */
export function jaccard(a: string[], b: string[]): number {
  const A = new Set(a.map((x) => x.toLowerCase().trim()).filter(Boolean));
  const B = new Set(b.map((x) => x.toLowerCase().trim()).filter(Boolean));
  if (!A.size && !B.size) return 1;
  let inter = 0;
  for (const v of A) if (B.has(v)) inter += 1;
  return inter / (A.size + B.size - inter);
}
