/**
 * NEXORA STABILITY — ARCHITECTURE MAP (Fase 1).
 * 
 * Documentação viva do fluxo de criação do AI Builder V3.
 */

export const BUILDER_V3_FLOW = {
  INGRESS: {
    entry: 'src/routes/index.tsx (NexoraBuilderUI)',
    classifier: 'src/lib/project-intent-classifier.ts',
    router: 'src/lib/project-pipeline-dispatcher.server.ts'
  },
  EXECUTION: {
    application: 'src/lib/application-engine.server.ts',
    saas: 'src/lib/saas-pipeline.server.ts',
    website: 'src/lib/website-engine.server.ts'
  },
  ENFORCEMENT: {
    quality: 'src/lib/project-quality-gate.server.ts',
    security: 'src/lib/security-intelligence.server.ts',
    contamination: 'src/lib/project-context-contamination-auditor.server.ts',
    shadow: 'B6.3 STALE_SHADOW_ARTIFACT'
  },
  DELIVERY: {
    sync: 'src/lib/artifact-materialization-gate.server.ts',
    persistence: 'src/lib/system-spec-version-registry.server.ts',
    cache: 'src/lib/runtime-invalidation-contract.server.ts'
  }
};

export function getFlowTrace(intent: string) {
  const common = [BUILDER_V3_FLOW.INGRESS.entry, BUILDER_V3_FLOW.INGRESS.classifier, BUILDER_V3_FLOW.INGRESS.router];
  if (intent === 'application') {
    return [...common, BUILDER_V3_FLOW.EXECUTION.application, BUILDER_V3_FLOW.ENFORCEMENT.quality];
  }
  return [...common, BUILDER_V3_FLOW.EXECUTION.saas, BUILDER_V3_FLOW.ENFORCEMENT.quality];
}
