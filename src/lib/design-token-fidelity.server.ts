/**
 * NEXORA V37 — DESIGN TOKEN FIDELITY.
 * Auditoria de consistência entre código gerado e tokens definidos.
 */
export interface FidelityFinding {
  code: string;
  type: "TOKEN_VIOLATION" | "COMPONENT_MISMATCH" | "DOM_POLLUTION" | "CSS_CONFLICT" | "RESPONSIVE_FAILURE";
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  reason: string;
  path?: string;
  expected?: any;
  actual?: any;
}

export function auditDesignTokens(spec: any, intent: any): FidelityFinding[] {
  const findings: FidelityFinding[] = [];
  const generatedTokens = spec.designSystem?.tokens || {};
  const expectedTokens = intent.tokens || {};

  // 1. Validação de Cores
  for (const [key, value] of Object.entries(expectedTokens.colors || {})) {
    if (generatedTokens.colors?.[key] !== value) {
      findings.push({
        code: "COLOR_TOKEN_MISMATCH",
        type: "TOKEN_VIOLATION",
        severity: "HIGH",
        reason: `Cor '${key}' diverge da intenção criativa.`,
        expected: value,
        actual: generatedTokens.colors?.[key]
      });
    }
  }

  // 2. Validação de Spacing (Bloqueio de valores arbitrários)
  const spacingValues = new Set(Object.values(expectedTokens.spacing || {}));
  // Simulação de auditoria em componentes gerados
  const components = spec.blueprint?.pages?.flatMap((p: any) => p.sections || []) || [];
  components.forEach((comp: any) => {
    const margin = comp.props?.margin || comp.props?.m;
    if (margin && !spacingValues.has(margin) && typeof margin === "string" && !margin.startsWith("var(")) {
      findings.push({
        code: "ARBITRARY_SPACING_DETECTED",
        type: "TOKEN_VIOLATION",
        severity: "MEDIUM",
        reason: `Valor de espaçamento arbitrário '${margin}' detectado no componente ${comp.kind}.`,
        path: comp.kind,
        actual: margin
      });
    }
  });

  return findings;
}
