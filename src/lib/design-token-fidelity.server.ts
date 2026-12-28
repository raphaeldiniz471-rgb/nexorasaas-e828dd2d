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

  // 1. Prioridade Crítica — COLOR_TOKEN_INTEGRITY
  // Detecta divergências entre planned token e rendered token.
  for (const [key, value] of Object.entries(expectedTokens.colors || {})) {
    if (generatedTokens.colors?.[key] !== value) {
      findings.push({
        code: "COLOR_TOKEN_INTEGRITY_VIOLATION",
        type: "TOKEN_VIOLATION",
        severity: "HIGH",
        reason: `TOKEN_DRIFT_DETECTED: Cor '${key}' diverge da intenção criativa P0.`,
        expected: value,
        actual: generatedTokens.colors?.[key]
      });
    }
  }

  // 2. Validação de Spacing (Regra R24 Contract)
  const spacingValues = new Set(Object.values(expectedTokens.spacing || {}));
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

/**
 * TOKEN_DRIFT_REMEDIATION: Força a persistência exata da intenção visual
 * antes da materialização final.
 */
export function enforceTokenIntegrity(spec: any, intent: any): any {
  if (!spec.designSystem) spec.designSystem = { tokens: { colors: {} } };
  if (!spec.designSystem.tokens.colors) spec.designSystem.tokens.colors = {};
  
  const expectedColors = intent.tokens?.colors || {};
  for (const [key, value] of Object.entries(expectedColors)) {
    if (spec.designSystem.tokens.colors[key] !== value) {
      console.log(`[TokenIntegrity] Remediating drift: ${key} -> ${value}`);
      spec.designSystem.tokens.colors[key] = value;
    }
  }
  return spec;
}

