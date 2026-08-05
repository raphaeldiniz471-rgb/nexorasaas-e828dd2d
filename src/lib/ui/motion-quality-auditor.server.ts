/**
 * NEXORA — MOTION QUALITY AUDITOR
 * 
 * Avalia a qualidade do Motion Strategy (MOTION_SCORE).
 */
import type { MotionStrategy } from "./motion-intelligence.server";

export type MotionAuditResult = {
  score: number;
  findings: string[];
  repaired: boolean;
};

export function auditMotionQuality(strategy: MotionStrategy): MotionAuditResult {
  let score = 10;
  const findings: string[] = [];
  let repaired = false;

  // 1. Validar Elegância vs Velocidade
  if (strategy.preset === "luxury" && strategy.speed === "fast") {
    score -= 2;
    findings.push("Luxury preset cannot have fast speed (Elegance violation)");
    strategy.speed = "slow";
    repaired = true;
  }

  // 2. Validar Consistência de Camadas
  if (strategy.intensity === "low" && strategy.depth_engine.floating_elements) {
    score -= 1;
    findings.push("Floating elements might be too distracting for low intensity");
  }

  // 3. Validar Performance
  if (!strategy.performance.prioritize_transform) {
    score -= 3;
    findings.push("Critical performance violation: transform not prioritized");
    strategy.performance.prioritize_transform = true;
    repaired = true;
  }

  // 4. Hierarquia de Animação
  if (strategy.entrance_animations.hierarchy.length < 3) {
    score -= 2;
    findings.push("Incomplete animation hierarchy");
  }

  return {
    score: Math.max(0, score),
    findings,
    repaired
  };
}
