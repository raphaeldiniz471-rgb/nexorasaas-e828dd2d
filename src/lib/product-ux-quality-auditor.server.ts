export interface UXAuditReport {
  score: number;
  findings: Array<{
    code: string;
    severity: "CRITICAL" | "WARNING" | "INFO";
    message: string;
  }>;
  status: "APPROVED" | "BLOCKED";
}

/**
 * NEXORA V36 — PRODUCT UX QUALITY AUDITOR.
 * Avalia a qualidade da experiência do produto e bloqueia se necessário.
 */
export function auditProductUX(spec: any): UXAuditReport {
  const findings: UXAuditReport["findings"] = [];
  const experience = spec.productExperience;
  
  if (!experience) {
    findings.push({
      code: "MISSING_PRODUCT_EXPERIENCE",
      severity: "CRITICAL",
      message: "Estratégia de experiência de produto não encontrada."
    });
  } else {
    // 1. Verificação de Fluxos Críticos
    if (!experience.strategy.informationArchitecture.criticalFlows.length) {
      findings.push({
        code: "BROKEN_FLOW",
        severity: "CRITICAL",
        message: "Nenhum fluxo crítico de usuário definido para o produto."
      });
    }

    // 2. Verificação de Navegação vs Tipo
    if (experience.type === "SAAS_PRODUCT" && experience.strategy.navigationStructure !== "SIDEBAR") {
      findings.push({
        code: "SUBOPTIMAL_NAVIGATION",
        severity: "WARNING",
        message: "Produtos SaaS geralmente performam melhor com navegação em Sidebar."
      });
    }

    // 3. Verificação de Feedback e Estados (Princípio V36)
    if (experience.strategy.stateRequirements.length < 3) {
      findings.push({
        code: "LOW_STATE_COVERAGE",
        severity: "CRITICAL",
        message: "Cobertura de estados de interação insuficiente."
      });
    }
  }

  const criticals = findings.filter(f => f.severity === "CRITICAL");
  const score = Math.max(0, 100 - (findings.length * 10) - (criticals.length * 20));

  return {
    score,
    findings,
    status: criticals.length > 0 ? "BLOCKED" : "APPROVED"
  };
}
