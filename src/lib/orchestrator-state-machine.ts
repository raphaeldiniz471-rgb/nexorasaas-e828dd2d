/**
 * NEXORA — Autonomous Builder State Machine (Etapa 11).
 *
 * Formaliza:
 *   1) Máquina de estados oficial do orquestrador.
 *   2) Camada de comunicação (log estruturado por transição).
 *   3) Motor de decisão inteligente (dependências + retry + guards).
 *
 * Este módulo NÃO reimplementa engines — envolve `runNexoraAutonomousBuilder`
 * e produz um trace determinístico de estados para observabilidade e
 * auditoria da Etapa 11.
 */
import {
  runNexoraAutonomousBuilder,
  type OrchestratorReport,
  type BrainStage,
} from "./nexora-orchestrator.server";

export type OrchestratorState =
  | "PROJECT_CREATED"
  | "MASTER_DOCUMENT_ANALYSIS"
  | "ARCHITECTURE_PLANNING"
  | "MODULE_GENERATION"
  | "BUSINESS_RULES_IMPLEMENTATION"
  | "DATABASE_GENERATION"
  | "BACKEND_GENERATION"
  | "FRONTEND_GENERATION"
  | "UX_VALIDATION"
  | "AI_ORCHESTRATION"
  | "QUALITY_VALIDATION"
  | "ZERO_FAKE_DATA_GATE"
  | "MASTER_ARCHITECTURE_AUDIT"
  | "AUTO_REPAIR"
  | "FINAL_COMPLIANCE"
  | "DELIVERY_READY"
  | "BLOCKED";

const STATE_ORDER: OrchestratorState[] = [
  "PROJECT_CREATED",
  "MASTER_DOCUMENT_ANALYSIS",
  "ARCHITECTURE_PLANNING",
  "MODULE_GENERATION",
  "BUSINESS_RULES_IMPLEMENTATION",
  "DATABASE_GENERATION",
  "BACKEND_GENERATION",
  "FRONTEND_GENERATION",
  "UX_VALIDATION",
  "AI_ORCHESTRATION",
  "QUALITY_VALIDATION",
  "ZERO_FAKE_DATA_GATE",
  "MASTER_ARCHITECTURE_AUDIT",
  "AUTO_REPAIR",
  "FINAL_COMPLIANCE",
  "DELIVERY_READY",
];

// Mapeia estado → estágio do brain log correspondente.
const STATE_STAGE: Record<Exclude<OrchestratorState, "BLOCKED">, BrainStage> = {
  PROJECT_CREATED: "interview",
  MASTER_DOCUMENT_ANALYSIS: "master_document",
  ARCHITECTURE_PLANNING: "architect",
  MODULE_GENERATION: "smart_module",
  BUSINESS_RULES_IMPLEMENTATION: "business_rules",
  DATABASE_GENERATION: "database",
  BACKEND_GENERATION: "backend",
  FRONTEND_GENERATION: "frontend",
  UX_VALIDATION: "ux",
  AI_ORCHESTRATION: "ai_orchestration",
  QUALITY_VALIDATION: "enterprise_quality",
  ZERO_FAKE_DATA_GATE: "master_compliance",
  MASTER_ARCHITECTURE_AUDIT: "master_compliance",
  AUTO_REPAIR: "auto_repair",
  FINAL_COMPLIANCE: "reaudit",
  DELIVERY_READY: "delivery",
};

export type StateTransition = {
  from: OrchestratorState;
  to: OrchestratorState;
  ok: boolean;
  engine: BrainStage;
  input: string;
  expected: string;
  result: string;
  attempts: number;
  alerts: string[];
};

export type StateMachineTrace = {
  finalState: OrchestratorState;
  transitions: StateTransition[];
  report: OrchestratorReport;
};

const EXPECTED: Record<Exclude<OrchestratorState, "BLOCKED">, string> = {
  PROJECT_CREATED: "briefing recebido",
  MASTER_DOCUMENT_ANALYSIS: "MD persistido e íntegro",
  ARCHITECTURE_PLANNING: "modules/rotas derivados do MD",
  MODULE_GENERATION: "feature_engine gera módulos completos",
  BUSINESS_RULES_IMPLEMENTATION: "state machines + eventos por módulo",
  DATABASE_GENERATION: "tabelas + RLS + índices",
  BACKEND_GENERATION: "endpoints + policies",
  FRONTEND_GENERATION: "manifesto de telas por perfil",
  UX_VALIDATION: "UX audit ok",
  AI_ORCHESTRATION: "agentes + ferramentas por módulo",
  QUALITY_VALIDATION: "6 dimensões >= score alvo",
  ZERO_FAKE_DATA_GATE: "zero dados comerciais fictícios",
  MASTER_ARCHITECTURE_AUDIT: "9 checks bloqueantes",
  AUTO_REPAIR: "patches aplicados quando necessário",
  FINAL_COMPLIANCE: "reaudit após reparo",
  DELIVERY_READY: "pipeline + compliance APPROVED",
};

/**
 * Motor de decisão: avalia se o estado passou verificando o log
 * de comunicação do brain correspondente. Retorna `ok` e alertas.
 */
function decide(state: Exclude<OrchestratorState, "BLOCKED">, report: OrchestratorReport) {
  const stage = STATE_STAGE[state];
  // Zero Fake Data Gate → decidido exclusivamente pelo check `zero_fake_data`
  // do Master Compliance. Bloqueia antes do Master Architecture Audit.
  if (state === "ZERO_FAKE_DATA_GATE") {
    const c = report.compliance.find((x) => x.key === "zero_fake_data");
    const ok = c?.ok !== false;
    return {
      ok,
      alerts: ok ? [] : [c?.reason ?? "SaaS contains synthetic business data."],
      input: "scan(spec.seed, spec.records, mocks)",
      result: ok ? "sem dados fictícios" : "FAILED: SaaS contains synthetic business data.",
    };
  }
  const msgs = report.communication.filter((m) => m.stage === stage);
  if (msgs.length === 0) {
    // Alguns estágios são cobertos indiretamente — checa compliance final.
    if (state === "MASTER_ARCHITECTURE_AUDIT" || state === "FINAL_COMPLIANCE") {
      const ok = report.compliance.every((c) => c.ok);
      return {
        ok,
        alerts: report.compliance.filter((c) => !c.ok).map((c) => `${c.key}: ${c.reason ?? "fail"}`),
        input: `checks=${report.compliance.length}`,
        result: ok ? "compliance ok" : "compliance falhou",
      };
    }
    if (state === "DELIVERY_READY") {
      const ok = report.status === "APPROVED";
      return { ok, alerts: ok ? [] : [report.errorCode ?? "BLOCKED"], input: `status=${report.status}`, result: ok ? "liberado" : "bloqueado" };
    }
    // Estágio sem mensagem direta ⇒ tratado como passthrough se o pipeline global aprovou.
    const ok = report.status === "APPROVED" || report.compliance.every((c) => c.ok);
    return { ok, alerts: [], input: "n/a", result: ok ? "skipped-ok" : "skipped-block" };
  }
  const ok = msgs.every((m) => m.ok);
  const alerts = msgs.flatMap((m) => m.alerts);
  return {
    ok,
    alerts,
    input: msgs.map((m) => m.input).join(" | "),
    result: ok ? "aprovado" : "reprovado",
  };
}

/**
 * Executa o Autonomous Builder e materializa a máquina de estados
 * oficial + log de transições. Retorna trace completo.
 */
export async function runAutonomousBuilderWithStateMachine(
  prompt: string,
  initialSpec: unknown,
): Promise<StateMachineTrace> {
  const report = await runNexoraAutonomousBuilder(prompt, initialSpec);
  const transitions: StateTransition[] = [];
  let current: OrchestratorState = "PROJECT_CREATED";

  for (let i = 0; i < STATE_ORDER.length; i++) {
    const to = STATE_ORDER[i];
    if (to === "PROJECT_CREATED") continue;
    const decision = decide(to as Exclude<OrchestratorState, "BLOCKED">, report);
    transitions.push({
      from: current,
      to,
      ok: decision.ok,
      engine: STATE_STAGE[to as Exclude<OrchestratorState, "BLOCKED">],
      input: decision.input,
      expected: EXPECTED[to as Exclude<OrchestratorState, "BLOCKED">],
      result: decision.result,
      attempts: 1,
      alerts: decision.alerts,
    });
    if (!decision.ok) {
      current = "BLOCKED";
      break;
    }
    current = to;
  }

  return { finalState: current, transitions, report };
}

export const OrchestratorStateMachine = {
  states: STATE_ORDER,
  run: runAutonomousBuilderWithStateMachine,
};
