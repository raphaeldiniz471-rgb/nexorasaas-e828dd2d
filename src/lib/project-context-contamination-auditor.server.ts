/**
 * NEXORA — PROJECT CONTEXT CONTAMINATION AUDITOR.
 * Auditoria de contaminação SaaS para projetos APPLICATION baseada em contexto e estrutura.
 */
import { type ProjectIntent } from "./project-intent-classifier";

export type ContaminationLevel = "SAFE" | "WARNING" | "CONTAMINATED";

export type ContaminationFinding = {
  key: string;
  value: any;
  reason: string;
  level: ContaminationLevel;
  sourcePipeline?: string;
};

export type AuditContaminationResult = {
  ok: boolean;
  level: ContaminationLevel;
  score: number;
  findings: ContaminationFinding[];
  explanation: string;
};

// Tokens que indicam domínios de faturamento, mas podem ser legítimos
const DOMAIN_TOKENS = [
  "pricing", "subscription", "plan", "billing", "checkout", 
  "payment", "invoice", "customer", "account", "user", "tenant"
];

export function auditProjectContamination(
  intent: ProjectIntent,
  spec: any
): AuditContaminationResult {
  // NORMALIZAÇÃO: Algumas partes do sistema passam spec.blueprint, outras a spec raiz
  const targetSpec = spec?.blueprint || spec || {};
  
  if (intent !== "application") {
    return { ok: true, level: "SAFE", score: 0, findings: [], explanation: "Not an application project." };
  }

  const findings: ContaminationFinding[] = [];
  let score = 0;

  const specStr = JSON.stringify(spec).toLowerCase();
  
  // 1. Análise de Tokens de Domínio (Peso Baixo)
  const foundDomainTokens = DOMAIN_TOKENS.filter(t => specStr.includes(t));
  if (foundDomainTokens.length > 0) {
    const tokenScore = Math.min(foundDomainTokens.length * 5, 25);
    score += tokenScore;
    
    if (foundDomainTokens.length >= 3) {
      findings.push({
        key: "domain_tokens_cluster",
        value: foundDomainTokens,
        level: "WARNING",
        reason: `Múltiplos termos de domínio financeiro detectados (${foundDomainTokens.join(", ")}).`,
      });
    }
  }

  // 2. Análise Estrutural (Peso Alto)
  if (targetSpec.pages) {
    for (const page of targetSpec.pages) {
      const slug = String(page.slug || "").toLowerCase();
      const type = String(page.type || "").toLowerCase();
      const source = String(page.sourcePipeline || "").toUpperCase();
      
      if (type === "landing" || /landing|marketing/i.test(slug)) {
        score += 50;
        findings.push({
          key: `structure:page:${slug}`,
          value: page.title,
          level: "CONTAMINATED",
          reason: `Estrutura de "Landing Page" (${slug}) injetada em projeto APPLICATION.`,
          sourcePipeline: source
        });
      }
      
      if (page.sections) {
        for (const section of page.sections) {
          const kind = String(section.kind || "").toLowerCase();
          const sSource = String(section.sourcePipeline || "").toUpperCase();
          if (/pricing|testimonial|feature|cta|hero|commercial/i.test(kind)) {
            score += 30;
            findings.push({
              key: `structure:section:${kind}`,
              value: section.kind,
              level: "CONTAMINATED",
              reason: `Componente de marketing "${kind}" detectado na página "${slug}".`,
              sourcePipeline: sSource
            });
          }
        }
      }
    }
  }

  // 3. Verificação de Origem (Source Pipeline) - Peso Crítico
  const hasSaasPipeline = specStr.includes('"sourcepipeline":"saas"') || 
                          (spec?.meta?.sourcePipeline === "SAAS") ||
                          (spec?.sourcePipeline === "SAAS") ||
                          (targetSpec?.sourcePipeline === "SAAS");

  if (hasSaasPipeline) {
    score += 70;
    findings.push({
      key: "pipeline_evidence",
      value: "SAAS",
      level: "CONTAMINATED",
      reason: "Evidência direta de componentes originados no pipeline SAAS.",
      sourcePipeline: "SAAS"
    });
  }

  // Classificação Final
  let level: ContaminationLevel = "SAFE";
  if (score >= 100) level = "CONTAMINATED"; 
  else if (score >= 40) level = "WARNING";

  // LOG PARA DEPURAÇÃO (Após cálculo de level e score)
  if (spec?.projectId?.startsWith('test-')) {
    const findingsSummary = findings.map(f => `${f.key}:${f.level}`).join(',');
    console.log(`[Auditor:Debug] ${spec.projectId} intent=${intent} score=${score} level=${level} findings=[${findingsSummary}]`);
  }

  const explanation = findings.length > 0 
    ? `Audit: Score ${score}. Findings: ${findings.map(f => f.reason).join(" | ")}`
    : "No SaaS contamination detected.";

  return { ok: level !== "CONTAMINATED", level, score, findings, explanation };
}

export function sanitizeApplicationSpec(spec: any): any {
  if (!spec || typeof spec !== "object") return spec;
  const clean = { ...spec };
  const targetSpec = clean.blueprint || clean;
  if (clean.landing && clean.landing.sourcePipeline === "SAAS") delete clean.landing;
  if (targetSpec.pages) {
    targetSpec.pages = targetSpec.pages.filter((p: any) => {
      if (p.type === "dashboard") return true;
      if (p.sourcePipeline === "APPLICATION") return true;
      return !(/landing|marketing|commercial/i.test(p.slug));
    });
  }
  return clean;
}
