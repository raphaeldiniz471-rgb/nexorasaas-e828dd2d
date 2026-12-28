/**
 * NEXORA V9 — RUNTIME VISUAL GATE.
 *
 * Decide entre PASS / REPAIR / BLOCK antes da publicação. Nunca roda no
 * visitante final: só na geração, na edição e na publicação.
 */
import type { ProjectDesignTokens } from "../design-tokens/types";
import type { VisualConstraints } from "../visual-intent/visual-constraints";
import { auditComputedStyles, type RuntimeSnapshot } from "./computed-style-auditor";
import { computeRuntimeFingerprint, type RuntimeFingerprint } from "./runtime-visual-fingerprint";
import { validateRuntimeConstraints, type RuntimeValidationReport } from "./runtime-constraint-validator";

export type RuntimeGateDecision = "PASS" | "REPAIR" | "BLOCK";

export type RuntimeGateResult = {
  decision: RuntimeGateDecision;
  score: number;
  fingerprint: RuntimeFingerprint | null;
  validation: RuntimeValidationReport | null;
  snapshotSource: RuntimeSnapshot["source"] | "NOT_MEASURED";
  reasons: string[];
  repairDirective: string;
  telemetry: Record<string, string | number>;
};

export type RuntimeGateInput = {
  html: string;
  tokens?: ProjectDesignTokens | null;
  constraints?: VisualConstraints | null;
  extraCss?: string;
  /** publicação exige contexto canônico; preview apenas mede */
  strict?: boolean;
  snapshot?: RuntimeSnapshot;
};

const CRITICAL = new Set([
  "RUNTIME_SERIF_FORBIDDEN",
  "RUNTIME_SERIF_REQUIRED",
  "RUNTIME_ROUNDED_FORBIDDEN",
  "RUNTIME_PILL_FORBIDDEN",
  "RUNTIME_SHADOW_FORBIDDEN",
  "RUNTIME_MOTION_FORBIDDEN",
  "RUNTIME_GRADIENT_FORBIDDEN",
  "RUNTIME_CENTERED_FORBIDDEN",
  "RUNTIME_FULL_BLEED_MISSING",
]);

export function runRuntimeVisualGate(input: RuntimeGateInput): RuntimeGateResult {
  const reasons: string[] = [];
  if (!input.html || input.html.trim().length < 40) {
    return {
      decision: input.strict ? "BLOCK" : "REPAIR",
      score: 0,
      fingerprint: null,
      validation: null,
      snapshotSource: "NOT_MEASURED",
      reasons: ["HTML ausente ou vazio no runtime"],
      repairDirective: "Gere o HTML antes de validar o runtime.",
      telemetry: { htmlLength: input.html?.length ?? 0 },
    };
  }

  const snapshot = input.snapshot ?? auditComputedStyles(input.html, { extraCss: input.extraCss });
  const fingerprint = computeRuntimeFingerprint(snapshot);

  if (!input.tokens) {
    // Sem contexto canônico não existe verdade para comparar: medimos e sinalizamos.
    reasons.push("CANONICAL_CONTEXT_MISSING: projeto sem tokens canônicos para validação de runtime");
    return {
      decision: input.strict ? "REPAIR" : "PASS",
      score: 60,
      fingerprint,
      validation: null,
      snapshotSource: snapshot.source,
      reasons,
      repairDirective: input.strict ? "Migre o projeto para o plano visual canônico antes de publicar." : "",
      telemetry: { nodes: snapshot.nodes.length, source: snapshot.source, runtimeHash: fingerprint.hash },
    };
  }

  const validation = validateRuntimeConstraints(snapshot, input.tokens, input.constraints ?? undefined);
  const critical = validation.violations.filter((v) => CRITICAL.has(v.code) && v.severity === "error");
  const errors = validation.violations.filter((v) => v.severity === "error");

  let decision: RuntimeGateDecision = "PASS";
  if (critical.length) decision = input.strict ? "BLOCK" : "REPAIR";
  else if (errors.length) decision = "REPAIR";

  for (const v of validation.violations) reasons.push(`${v.code}: ${v.message} — ${v.evidence}`);

  const repairDirective = decision === "PASS"
    ? ""
    : [
        "CORREÇÃO OBRIGATÓRIA DE RUNTIME (o site renderizado traiu a direção/restrição):",
        ...validation.violations.map((v) => `- ${v.message} (evidência: ${v.evidence})`),
      ].join("\n");

  return {
    decision,
    score: validation.score,
    fingerprint,
    validation,
    snapshotSource: snapshot.source,
    reasons,
    repairDirective,
    telemetry: {
      nodes: snapshot.nodes.length,
      source: snapshot.source,
      runtimeHash: fingerprint.hash,
      violations: validation.violations.length,
      critical: critical.length,
      score: validation.score,
      sections: fingerprint.sections.length,
    },
  };
}
