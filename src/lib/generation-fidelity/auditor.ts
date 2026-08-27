/**
 * NEXORA V41 — GENERATION FIDELITY AUDITOR (orquestrador).
 *
 * Pergunta central: "O site realmente representa aquilo que o usuário pediu —
 * e somente aquilo que possui fundamento suficiente?"
 */
import {
  auditBusinessCoherence,
  auditConstraints,
  auditCopy,
  auditFacts,
  auditIdentity,
  auditIntent,
  auditSections,
  auditStructureAndMetadata,
  auditTestimonials,
  auditVisual,
} from "./auditors";
import { auditInternalMetadata, auditUnknownFacts } from "../generation-integrity/unknown-facts";
import { filterIllustrativeViolations } from "../generation-integrity/illustrative-mode";
import { auditFirewallLeakage } from "./firewall-leakage-auditor";
import { auditSemanticLeakage } from "./leakage-auditor";
import { buildReport } from "./score";
import type { FidelityAuditInput, FidelityReport, FidelityViolation } from "./types";

export function auditGenerationFidelity(input: FidelityAuditInput): FidelityReport {
  const { html, ctx } = input;
  if (!html || html.trim().length < 40) {
    return buildReport([
      {
        code: "NO_HTML",
        dimension: "content",
        severity: "CRITICAL",
        message: "Nenhum HTML avaliável foi gerado.",
        repair: "Gere o site novamente respeitando o contexto semântico.",
      },
    ]);
  }

  const violations: FidelityViolation[] = [
    ...auditIdentity(html, ctx),
    ...auditBusinessCoherence(html, ctx),
    ...auditFacts(html, ctx),
    ...auditTestimonials(html, ctx),
    ...auditSections(html, ctx),
    ...auditIntent(html, ctx),
    ...auditVisual(html, ctx, input.plannedSections),
    ...auditCopy(html, ctx),
    ...auditStructureAndMetadata(html, ctx),
    ...auditConstraints(html, ctx),
    ...auditSemanticLeakage(html, ctx, input.clean),
    ...auditFirewallLeakage(html, input.firewall),
    ...auditUnknownFacts(html, input.ledger),
    ...auditInternalMetadata(html),
  ];

  // deduplica por código + evidência
  const seen = new Set<string>();
  const unique = violations.filter((v) => {
    const k = `${v.code}:${v.evidence ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  // Evita dupla penalização: quando o mesmo trecho já foi apontado por outro
  // auditor, a leitura de proveniência não soma um segundo peso.
  const claimed = new Set(
    unique.filter((v) => !v.code.startsWith("UNKNOWN_FACT")).map((v) => (v.evidence ?? "").trim()),
  );
  const deduped = unique.filter(
    (v) => !v.code.startsWith("UNKNOWN_FACT") || !claimed.has((v.evidence ?? "").trim()),
  );

  // Briefing raso: conteúdo ilustrativo plausível é permitido (bom senso),
  // exceto contato/endereço/promoção inventados, que continuam críticos.
  const final = input.ledger?.illustrative ? filterIllustrativeViolations(deduped) : deduped;

  return buildReport(final);
}
