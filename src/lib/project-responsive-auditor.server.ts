/**
 * NEXORA V33 — RESPONSIVE QUALITY AUDITOR
 * 
 * Validador de qualidade responsiva, detecção de overflow e legibilidade.
 */
import { ResponsiveStrategy, BlockResponsiveConfig } from "./responsive-intelligence-engine.server";

export type ResponsiveFinding = {
  code: string;
  reason: string;
  severity: "low" | "medium" | "high";
  viewport?: string;
};

export type ResponsiveAuditResult = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  score: number;
  findings: ResponsiveFinding[];
};

export function auditResponsiveQuality(
  strategy: ResponsiveStrategy,
  blocks: any[]
): ResponsiveAuditResult {
  const findings: ResponsiveFinding[] = [];
  let score = 100;

  // 1. Verificação de Tipografia Fluida
  if (!strategy.typography.fluid) {
    findings.push({
      code: "STATIC_TYPOGRAPHY_DETECTED",
      reason: "O projeto utiliza tipografia estática, o que pode causar quebras em viewports intermediárias.",
      severity: "medium"
    });
    score -= 10;
  }

  // 2. Verificação de Prioridade de Conteúdo (P0 Check)
  const hasP0 = blocks.some(b => {
    const resp = b.props?.responsiveConfig as BlockResponsiveConfig;
    return resp?.priority === "P0";
  });

  if (!hasP0) {
    findings.push({
      code: "MISSING_CRITICAL_CONTENT_PRIORITY",
      reason: "Nenhum elemento de prioridade P0 detectado para viewports mobile.",
      severity: "high"
    });
    score -= 30;
  }

  // 3. Verificação de Overflow (Simulado por densidade)
  const avgDensity = blocks.length > 10 ? "high" : "normal";
  if (avgDensity === "high" && strategy.layout.gap.mobile === strategy.layout.gap.desktop) {
    findings.push({
      code: "RESPONSIVE_OVERFLOW_RISK",
      reason: "Gaps mobile idênticos ao desktop em página de alta densidade sugerem risco de overflow horizontal.",
      severity: "medium"
    });
    score -= 15;
  }

  return {
    status: score < 60 ? "BLOCK_DELIVERY" : "APPROVED",
    score: Math.max(0, score),
    findings
  };
}
