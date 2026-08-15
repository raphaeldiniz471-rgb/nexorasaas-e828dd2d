/**
 * NEXORA V30 — COMPOSITION AUDITOR
 * 
 * Validação de qualidade de composição de página. Detecta padrões repetitivos,
 * falta de hierarquia e ritmo visual pobre.
 */
import { LandingSection } from "./project-saas-landing-visual-auditor";

export type CompositionAuditResult = {
  ok: boolean;
  score: number;
  errors: string[];
  findings: string[];
};

export function auditPageComposition(sections: LandingSection[]): CompositionAuditResult {
  const errors: string[] = [];
  const findings: string[] = [];
  let score = 100;

  if (sections.length < 3) {
    errors.push("COMPOSITION_TOO_SHORT");
    score -= 40;
  }

  // 1. Detectar padrões repetitivos (Ex: Hero -> Cards -> Cards -> Cards)
  // Remediation: SECTION_RHYTHM_AUDITOR (V37_FINAL)
  let consecutiveSameKind = 0;
  let lastKind = "";
  for (const s of sections) {
    if (s.kind === lastKind && s.kind !== "spacer") {
      consecutiveSameKind++;
    } else {
      consecutiveSameKind = 0;
    }
    if (consecutiveSameKind >= 2) {
      const severity = consecutiveSameKind >= 3 ? "HIGH" : "MEDIUM";
      errors.push(`REPETITIVE_PATTERN_DETECTED:${s.kind}`);
      findings.push(`VISUAL_RHYTHM_FATIGUE: Seção '${s.kind}' repetida ${consecutiveSameKind + 1} vezes.`);
      score -= (severity === "HIGH" ? 30 : 15);
    }
    lastKind = s.kind;
  }


  // 2. Verificar Hierarquia (Deve ter um Primary Focus)
  const hasPrimary = sections.some(s => (s.props as any)?.composition?.hierarchy === "primary");
  if (!hasPrimary) {
    errors.push("MISSING_VISUAL_HIERARCHY");
    score -= 15;
  }

  // 3. Verificar Ritmo (Alternância de Densidade/Espaçamento)
  const densities = sections.map(s => (s.props as any)?.composition?.density).filter(Boolean);
  const allSameDensity = densities.length > 2 && new Set(densities).size === 1;
  if (allSameDensity) {
    findings.push("MONOTONOUS_RHYTHM_DETECTED");
    score -= 10;
  }

  // 4. Whitespace Intelligence check
  const hasWhitespaceIntent = sections.some(s => (s.props as any)?.composition?.spacing);
  if (!hasWhitespaceIntent) {
    findings.push("ARBITRARY_WHITESPACE_DETECTED");
    score -= 10;
  }

  return {
    ok: score >= 70 && errors.length === 0,
    score: Math.max(0, score),
    errors,
    findings
  };
}
