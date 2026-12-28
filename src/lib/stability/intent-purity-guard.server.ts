/**
 * NEXORA STABILITY — INTENT PURITY GUARD (Fase 6).
 * 
 * Garante que o output de cada agente respeite a pureza do Intent Lock.
 * Bloqueia contaminação cruzada (ex: SaaS em Application).
 */
import { type ProjectIntent } from "../project-intent-classifier";
import { auditProjectContamination } from "../project-context-contamination-auditor.server";

export class PurityViolationError extends Error {
  constructor(public intent: ProjectIntent, public reason: string) {
    super(`PURITY_VIOLATION: ${reason} (Intent: ${intent})`);
    this.name = 'PurityViolationError';
  }
}

export async function validateIntentPurity(intent: ProjectIntent, artifact: any): Promise<void> {
  if (intent !== 'application') return;

  const audit = await auditProjectContamination(intent, artifact);
  if (audit.level === 'CONTAMINATED') {
    throw new PurityViolationError(intent, audit.explanation);
  }
}
