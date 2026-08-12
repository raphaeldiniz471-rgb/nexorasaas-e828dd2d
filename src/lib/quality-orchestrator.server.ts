/**
 * NEXORA — QUALITY ORCHESTRATOR (Fase 10).
 * Decide se uma falha deve bloquear ou ser ignorada com base na Taxonomia e Intent.
 */
import { QUALITY_GATE_TAXONOMY, type QualityGateCategory } from "./quality-gate-taxonomy";
import type { ProjectIntent } from "./project-intent-classifier";

export type Decision = "BLOCK" | "WARN" | "IGNORE";

export function getQualityDecision(
  errorCode: string,
  intent: ProjectIntent | "application" | "saas" | "website" | string
): Decision {
  const rule = QUALITY_GATE_TAXONOMY[errorCode];
  
  // Se não existe na taxonomia, tratamos como SHARED_CRITICAL por segurança (Zero Trust)
  if (!rule) {
    // Exceções conhecidas do legado que ainda não foram migradas para a taxonomia formal
    if (errorCode.startsWith("MISSING_SAAS_")) {
      return intent === "application" ? "IGNORE" : "BLOCK";
    }
    // Suprime erros de runtime não suportados para APPLICATION
    if (errorCode === "UNSUPPORTED_SECTION_RUNTIME" && intent === "application") {
      return "IGNORE";
    }
    return "BLOCK";
  }

  const { category } = rule;
  const i = String(intent).toLowerCase();

  // 1. SHARED_CRITICAL — NUNCA IGNORAR
  if (category === "SHARED_CRITICAL") return "BLOCK";

  // 2. SAAS_ONLY
  if (category === "SAAS_ONLY") {
    return i === "saas" ? "BLOCK" : "IGNORE";
  }

  // 3. WEBSITE_ONLY
  if (category === "WEBSITE_ONLY") {
    return i === "website" ? "BLOCK" : "IGNORE";
  }

  // 4. APPLICATION_REQUIRED
  if (category === "APPLICATION_REQUIRED") {
    return i === "application" ? "BLOCK" : "WARN";
  }

  // 5. SHARED_WARNING
  if (category === "SHARED_WARNING") return "WARN";

  return "IGNORE";
}
