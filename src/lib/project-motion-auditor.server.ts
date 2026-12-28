/**
 * NEXORA V31 — MOTION QUALITY AUDITOR
 * 
 * Valida se o movimento do projeto respeita o Motion Budget,
 * acessibilidade e personalidade da marca.
 */
import { MotionStrategy } from "./motion-strategy-engine.server";

export type MotionAuditReport = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  score: number;
  findings: Array<{ code: string; reason: string; severity: "low" | "medium" | "high" }>;
};

export function auditMotionQuality(
  strategy: MotionStrategy,
  pageSections: any[]
): MotionAuditReport {
  const findings: MotionAuditReport["findings"] = [];
  let score = 100;

  // 1. Motion Budget Violation
  const animatedCount = pageSections.filter(s => s.props?.motion?.reveal).length;
  if (animatedCount > 8 && strategy.personality === "minimal") {
    score -= 20;
    findings.push({ 
      code: "MOTION_BUDGET_EXCEEDED", 
      reason: "Excesso de animações para uma marca Minimal.", 
      severity: "medium" 
    });
  }

  // 2. Repetitive Patterns
  const revealTypes = pageSections.map(s => s.props?.motion?.reveal?.type).filter(Boolean);
  const typeFreq = revealTypes.reduce((acc, t) => ({ ...acc, [t]: (acc[t] || 0) + 1 }), {} as Record<string, number>);
  if (Object.values(typeFreq).some((f: any) => (f as number) > 5)) {
    score -= 15;
    findings.push({ 
      code: "REPETITIVE_MOTION_PATTERN", 
      reason: "Mesmo tipo de animação de entrada usado excessivamente.", 
      severity: "low" 
    });
  }

  // 3. Accessibility / Performance
  const longDurations = pageSections.filter(s => (s.props?.motion?.reveal?.duration || 0) > 2.0).length;
  if (longDurations > 0) {
    score -= 25;
    findings.push({ 
      code: "EXCESSIVE_ANIMATION_DURATION", 
      reason: "Animações muito longas podem prejudicar a percepção de performance.", 
      severity: "high" 
    });
  }

  return {
    status: score < 60 ? "BLOCK_DELIVERY" : "APPROVED",
    score,
    findings
  };
}
