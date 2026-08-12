/**
 * NEXORA — PROJECT CONTEXT CONTAMINATION AUDITOR V3.
 * Auditoria de contaminação SaaS para projetos APPLICATION baseada em contexto e regras persistentes.
 */
import { type ProjectIntent } from "./project-intent-classifier";
import { getArchitecturalKnowledge } from "./architectural-knowledge.server";

export interface TraceEvidence {
  projectId: string;
  traceId: string;
  intent: string;
  provenance: "USER_REQUESTED" | "SAAS_SPEC" | "SYSTEM_POLICY" | "LEGACY" | "UNKNOWN";
  createdByBrain?: string;
  sourceRule?: string;
}


export type ContaminationLevel = "SAFE" | "WARNING" | "CONTAMINATED";

export type ContaminationFinding = {
  key: string;
  value: any;
  reason: string;
  level: ContaminationLevel;
  sourcePipeline?: string;
  origin?: string;
};

export type AuditContaminationResult = {
  ok: boolean;
  level: ContaminationLevel;
  score: number;
  findings: ContaminationFinding[];
  explanation: string;
  policyVersion: number;
};

// Tokens que indicam domínios, mas podem ser legítimos se o contexto permitir.
const AMBIGUOUS_TOKENS = [
  "pricing", "subscription", "plan", "billing", "checkout", 
  "payment", "invoice", "customer", "account", "user", "tenant",
  "contact", "service", "deal", "settings", "datasets"
];

export async function auditProjectContamination(
  intent: ProjectIntent,
  spec: any
): Promise<AuditContaminationResult> {
  if (intent !== "application") {
    return { ok: true, level: "SAFE", score: 0, findings: [], explanation: "Not an application project.", policyVersion: 3 };
  }

  // Carregar regras oficiais do banco de dados (V3)
  const rules = await getArchitecturalKnowledge("application", 3);
  const forbiddenRules = rules.filter(r => r.rule_level === "FORBIDDEN");

  const findings: ContaminationFinding[] = [];
  let score = 0;

  const specStr = JSON.stringify(spec).toLowerCase();
  const targetSpec = spec?.blueprint || spec || {};
  
  // 1. Análise Contextual de Termos Ambíguos
  // Só pontua se houver cluster de termos comerciais SEM justificativa funcional.
  const foundTokens = AMBIGUOUS_TOKENS.filter(t => specStr.includes(t));
  
  // Detecção de Estrutura Comercial Real (Landing + Pricing + Checkout) -> Peso Máximo
  const hasCommercialFunnel = specStr.includes("landing") && specStr.includes("pricing") && specStr.includes("checkout");
  if (hasCommercialFunnel) {
    score += 80;
    findings.push({
      key: "commercial_funnel_detected",
      value: true,
      level: "CONTAMINATED",
      reason: "Funil comercial SaaS completo detectado (Landing + Pricing + Checkout) em APPLICATION.",
      origin: "architectural_policy"
    });
  }

  // 2. Validação contra Regras Proibidas (architectural_knowledge)
  for (const rule of forbiddenRules) {
    const examples = Array.isArray(rule.examples) ? rule.examples : [];
    for (const ex of examples) {
      if (specStr.includes(String(ex).toLowerCase())) {
        score += 30;
        findings.push({
          key: `forbidden_rule:${rule.rule_name}`,
          value: ex,
          level: "WARNING",
          reason: `Uso de padrão proibido para APPLICATION: ${rule.description} (Exemplo: ${ex})`,
          origin: "architectural_policy"
        });
      }
    }
  }

  // 3. Verificação de Proveniência (Source Pipeline)
  const isSaaSSourced = spec?.sourcePipeline === "SAAS" || targetSpec?.sourcePipeline === "SAAS" || specStr.includes('"sourcepipeline":"saas"');
  if (isSaaSSourced) {
    score += 70;
    findings.push({
      key: "provenance_violation",
      value: "SAAS",
      level: "CONTAMINATED",
      reason: "Componentes detectados com proveniência do pipeline SAAS.",
      sourcePipeline: "SAAS",
      origin: "system_provenance"
    });
  }

  // 4. Detecção de Páginas de Marketing/Landing
  if (targetSpec.pages) {
    for (const page of targetSpec.pages) {
      const type = String(page.type || "").toLowerCase();
      const slug = String(page.slug || "").toLowerCase();
      
      if (type === "landing" || type === "marketing" || slug === "landing") {
        score += 50;
        findings.push({
          key: `structure:page:${slug}`,
          value: page.title,
          level: "CONTAMINATED",
          reason: `Página de marketing/landing detectada em projeto APPLICATION.`,
          sourcePipeline: page.sourcePipeline
        });
      }
    }
  }

  // 5. Verificação de Seções (Clusters de Seções SAAS)
  if (targetSpec.pages) {
    for (const page of targetSpec.pages) {
      if (page.sections) {
        for (const section of page.sections) {
          const kind = String(section.kind || "").toLowerCase();
          if (/pricing|testimonial|hero_marketing|feature_marketing/i.test(kind)) {
            score += 35;
            findings.push({
              key: `structure:section:${kind}`,
              value: kind,
              level: "WARNING",
              reason: `Seção de estilo SaaS detectada em APPLICATION: ${kind}.`,
              sourcePipeline: section.sourcePipeline
            });
          }
        }
      }
    }
  }

  // Classificação Final V3

  let level: ContaminationLevel = "SAFE";
  if (score >= 60) level = "CONTAMINATED";
  else if (score >= 30) level = "WARNING";

  return {
    ok: level !== "CONTAMINATED",
    level,
    score,
    findings,
    explanation: findings.map(f => f.reason).join(" | "),
    policyVersion: 3
  };
}

/** Sanitiza a especificação removendo rastros óbvios de contaminação SaaS */
export function sanitizeApplicationSpec(spec: any): any {
  if (!spec) return spec;
  const newSpec = JSON.parse(JSON.stringify(spec));
  
  // Remove menção ao pipeline SaaS
  if (newSpec.sourcePipeline === "SAAS") delete newSpec.sourcePipeline;
  if (newSpec.meta?.sourcePipeline === "SAAS") delete newSpec.meta.sourcePipeline;
  if (newSpec.landing?.sourcePipeline === "SAAS") delete newSpec.landing;
  
  // Remove páginas de landing/marketing automáticas
  if (newSpec.blueprint?.pages) {
    newSpec.blueprint.pages = newSpec.blueprint.pages.filter((p: any) => {
      const type = String(p.type || "").toLowerCase();
      const slug = String(p.slug || "").toLowerCase();
      return type !== "landing" && type !== "marketing" && slug !== "landing";
    });
  }
  
  // Remove seções comerciais óbvias
  if (newSpec.blueprint?.pages) {
    for (const page of newSpec.blueprint.pages) {
      if (page.sections) {
        page.sections = page.sections.filter((s: any) => {
          const kind = String(s.kind || "").toLowerCase();
          return !/pricing|testimonial|hero_marketing|feature_marketing/i.test(kind);
        });
      }
    }
  }

  return newSpec;
}
