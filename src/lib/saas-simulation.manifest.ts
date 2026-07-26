/**
 * SAAS SIMULATION MANIFEST — fonte oficial da VALIDAÇÃO PRÉ-ENTREGA.
 *
 * Produzido pelo SaaS Simulation Engine a partir do Business Runtime Manifest
 * (+ Schema Manifest + Frontend Manifest) e consumido pelo Autonomous QA Agent.
 *
 *   Business Runtime → Database Intelligence → Frontend/UI
 *                    → SaaS Simulation → Autonomous QA → Publicação
 *
 * Nenhum teste existe sem `objective`, `input`, `expectedResult` e `evidence`.
 */

export type SimulationStatus = "passed" | "failed" | "warning";

export type SimulationCategory =
  | "permission"
  | "workflow"
  | "business_rule"
  | "database"
  | "frontend"
  | "journey";

/** Agente responsável por corrigir a falha detectada. */
export type SimulationAgent =
  | "database_agent"
  | "backend_agent"
  | "frontend_agent"
  | "ui_composer"
  | "business_runtime";

export type SimulatedUser = {
  id: string;
  role: string;
  scope: "tenant" | "own";
  entities: string[];
  /** Ações permitidas ao perfil (união das permissões do Runtime). */
  actions: string[];
};

export type SimulationTestCase = {
  id: string;
  category: SimulationCategory;
  objective: string;
  input: string;
  expectedResult: string;
  actualResult: string;
  evidence: string[];
  status: SimulationStatus;
  persona: string | null;
  entity: string | null;
};

export type SimulationScenario = {
  id: string;
  name: string;
  entity: string;
  persona: string;
  steps: string[];
  evidence: string[];
};

export type SimulationJourneyStep = {
  actor: string;
  action: string;
  expected: string;
  status: SimulationStatus;
};

export type SimulationUserJourney = {
  id: string;
  name: string;
  entity: string;
  critical: boolean;
  steps: SimulationJourneyStep[];
  status: SimulationStatus;
  evidence: string[];
};

export type SimulationFailure = {
  testId: string;
  category: SimulationCategory;
  severity: "critical" | "warning";
  cause: string;
  responsibleAgent: SimulationAgent;
  recommendation: string;
};

export type SimulationValidationEntry = {
  stage: string;
  question: string;
  decision: string;
  evidence: string[];
};

export type SaasSimulationManifest = {
  scenarios: SimulationScenario[];
  userJourneys: SimulationUserJourney[];
  testCases: SimulationTestCase[];
  simulatedUsers: SimulatedUser[];
  permissionsTests: SimulationTestCase[];
  workflowTests: SimulationTestCase[];
  failures: SimulationFailure[];
  recommendations: string[];
  validationHistory: SimulationValidationEntry[];
  coverage: {
    entities: number;
    personas: number;
    journeys: number;
    tests: number;
    passed: number;
    failed: number;
  };
  source: "business_runtime_manifest";
  signature: string;
  generatedAt: string;
};

export type SaasSimulationAudit = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  checks: Record<string, boolean>;
};

export type AutonomousQAReport = {
  criticalIssues: SimulationFailure[];
  warnings: SimulationFailure[];
  passedTests: number;
  totalTests: number;
  recommendations: string[];
  finalDecision: "APPROVED" | "REPROVED";
};

/** Slug estável (mesma normalização dos demais manifests). */
export function simulationSlug(name: string): string {
  return (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Teste só é válido com objetivo, entrada, resultado esperado e evidência. */
export function simulationTestValid(t: SimulationTestCase | null | undefined): boolean {
  return (
    !!t &&
    t.objective.trim().length > 0 &&
    t.input.trim().length > 0 &&
    t.expectedResult.trim().length > 0 &&
    Array.isArray(t.evidence) &&
    t.evidence.length > 0
  );
}
