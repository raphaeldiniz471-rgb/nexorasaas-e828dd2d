/**
 * NEXORA — FINAL SECURITY / INTEGRITY GATE.
 *
 * generated = true AND fidelity_pass = true AND semantic_leakage = false AND
 * unknown_factual_claims = 0 AND raw_prompt_leak = 0 AND
 * internal_metadata_leak = 0 AND brand_integrity = pass  →  APPROVED
 */
import { SEVERITY_WEIGHT, type FidelityReport, type FidelityViolation } from "../generation-fidelity/types";
import { stripHtml } from "../generation-fidelity/rules";
import { normalize } from "../semantic-sanitizer/patterns";
import { needsGlobalRecompose } from "./local-recompose";
import {
  DIMENSION_OF_CODE,
  type IntegrityDimension,
  type IntegrityResult,
  type IntegrityScores,
  type ProvenanceLedger,
} from "./types";

const DIMENSIONS: IntegrityDimension[] = [
  "semanticIntegrity",
  "factualIntegrity",
  "instructionIntegrity",
  "brandIntegrity",
  "structuralIntegrity",
  "copyIntegrity",
  "provenanceIntegrity",
  "visualIntentIntegrity",
];

export function computeIntegrityScores(violations: FidelityViolation[]): IntegrityScores {
  const scores = {} as IntegrityScores;
  for (const d of DIMENSIONS) scores[d] = 100;
  for (const v of violations) {
    const d = DIMENSION_OF_CODE(v.code);
    scores[d] = Math.max(0, scores[d] - SEVERITY_WEIGHT[v.severity]);
  }
  scores.overallIntegrityScore = Math.round(DIMENSIONS.reduce((a, d) => a + scores[d], 0) / DIMENSIONS.length);
  return scores;
}

const has = (violations: FidelityViolation[], pred: (c: string) => boolean): number =>
  violations.filter((v) => pred(v.code)).length;

export function evaluateGenerationIntegrity(args: {
  html: string;
  report: FidelityReport;
  ledger?: ProvenanceLedger;
  rawPrompt?: string;
  /** já houve tentativa de correção local/global? */
  exhausted?: boolean;
}): IntegrityResult {
  const { html, report, ledger } = args;
  const violations = report.violations;
  const generated = Boolean(html && stripHtml(html).length > 40);

  // Fato sem origem: tanto a leitura de proveniência quanto a de fidelidade
  // (INVENTED_*) contam como afirmação factual não fundamentada.
  const unknown = has(
    violations,
    (c) => c.startsWith("UNKNOWN_FACT") || c === "UNAUTHORIZED_FACT" || c.startsWith("INVENTED"),
  );
  const metadataLeak = has(violations, (c) => c === "INTERNAL_METADATA_LEAK" || c.includes("INTERNAL_FIELD"));
  const brandFail = has(violations, (c) => c.startsWith("BRAND"));
  const semanticLeak = has(
    violations,
    (c) => c.includes("LEAK") && !c.startsWith("UNKNOWN_FACT") && c !== "INTERNAL_METADATA_LEAK",
  );

  // RAW PROMPT ZERO: nenhum trecho longo do pedido pode existir como copy.
  let rawPromptUsage = has(violations, (c) => c === "RAW_PROMPT_LEAK");
  if (args.rawPrompt && ledger) {
    const n = normalize(stripHtml(html));
    for (const sentence of args.rawPrompt.split(/(?<=[.!?\n])\s+|\n+/)) {
      const s = normalize(sentence);
      if (s.split(" ").length >= 7 && n.includes(s)) {
        rawPromptUsage += 1;
        break;
      }
    }
  }

  const scores = computeIntegrityScores(violations);
  const checklist = {
    generated,
    fidelity_pass: report.passed,
    semantic_leakage: semanticLeak > 0,
    unknown_factual_claims: unknown,
    raw_prompt_leak: rawPromptUsage,
    internal_metadata_leak: metadataLeak,
    brand_integrity: (brandFail ? "fail" : "pass") as "pass" | "fail",
  };

  const approved =
    checklist.generated &&
    checklist.fidelity_pass &&
    !checklist.semantic_leakage &&
    checklist.unknown_factual_claims === 0 &&
    checklist.raw_prompt_leak === 0 &&
    checklist.internal_metadata_leak === 0 &&
    checklist.brand_integrity === "pass";

  const verdict: IntegrityResult["verdict"] = approved
    ? "APPROVED"
    : args.exhausted || needsGlobalRecompose(violations)
      ? "SAFE_FALLBACK"
      : "RECOMPOSE";

  return {
    verdict,
    approved,
    scores,
    checklist,
    violations,
    rawPromptUsageInGeneration: rawPromptUsage,
  };
}
