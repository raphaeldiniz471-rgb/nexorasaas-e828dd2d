/**
 * NEXORA OPERATIONAL KNOWLEDGE BASE (NOKB) — contratos.
 *
 * Este módulo descreve o CONHECIMENTO OPERACIONAL do Assistente: como executar
 * cada capacidade (etapas, regras, ferramentas, validações, erros, recuperação,
 * exemplos e níveis). O catálogo TypeScript é a fonte de autoria; o banco
 * Supabase é a fonte consultada em execução (com fallback para o catálogo).
 */
import type { AssistantCapability, AssistantLevel } from "../levels";

export type NokbStep = {
  name: string;
  objective: string;
  instruction: string;
  input: string;
  output: string;
  tool?: string;
  condition?: string;
  validation: string;
  error: string;
  recovery: string;
  next: string;
};

export type NokbInput = {
  name: string;
  label: string;
  kind?: "text" | "number" | "boolean" | "file" | "date" | "list";
  required?: boolean;
  description?: string;
  example?: string;
};

export type NokbOutput = { name: string; kind: string; description: string; validation: string };
export type NokbRule = { type: "must" | "must_not" | "should"; statement: string; severity?: "high" | "medium" | "low" };
export type NokbValidation = { code: string; question: string; method: string; blocking?: boolean };
export type NokbExample = { input: string; output: string; note?: string };
export type NokbCounterexample = { input: string; wrong: string; reason: string };
export type NokbTest = {
  name: string;
  kind: "simple" | "complex" | "incomplete" | "ambiguous" | "context" | "context_switch" | "tool_error" | "file_error" | "integration_error" | "permission" | "level" | "partial" | "invalid_result";
  scenario: string;
  input: string;
  expectation: string;
};

export type NokbCapability = {
  slug: string;
  name: string;
  description: string;
  objective: string;
  domain: string;
  category: string;
  minLevel: AssistantLevel;
  maxLevel?: AssistantLevel;
  complexity: "low" | "medium" | "high";
  assistantCapability?: AssistantCapability;
  whenToUse: string;
  whenNotToUse: string;
  preconditions: string;
  requiresTools?: boolean;
  requiresPermission?: boolean;
  supportsMultistep?: boolean;
  supportsBackground?: boolean;
  supportsAutomation?: boolean;
  version?: number;
  tags: string[];
  inputs: NokbInput[];
  outputs: NokbOutput[];
  rules: NokbRule[];
  validations: NokbValidation[];
  errors: string[];
  tools: { slug: string; purpose: string; required?: boolean }[];
  dependsOn: string[];
  steps: NokbStep[];
  examples: NokbExample[];
  counterexamples: NokbCounterexample[];
  tests: NokbTest[];
  sources?: string[];
};

export type NokbErrorDef = {
  code: string;
  title: string;
  detection: string;
  severity: "low" | "medium" | "high" | "critical";
  retryable: boolean;
  maxRetries: number;
  alternative: string;
  stopWhen: string;
  userMessage: string;
  recovery: { strategy: string; steps: string[] };
};

export type NokbTool = {
  slug: string;
  name: string;
  description: string;
  whenToUse: string;
  howToUse: string;
  inputs: string[];
  outputs: string[];
  failureModes: string[];
  implementation: string;
  minLevel: AssistantLevel;
};

export type NokbPolicy = { slug: string; name: string; statement: string; appliesTo: string; blocking: boolean };
export type NokbDecisionRule = { pattern: string; intent: string; capability: string; priority: number; requiresContext?: boolean; notes?: string };
export type NokbDomain = { slug: string; name: string; description: string };

export type NokbWorkflowTemplate = {
  slug: string;
  name: string;
  description: string;
  minLevel: AssistantLevel;
  trigger: Record<string, unknown>;
  retryPolicy: Record<string, unknown>;
  timeoutSeconds: number;
  errorPolicy: Record<string, unknown>;
  completionCondition: string;
  steps: { name: string; kind: string; config: Record<string, unknown>; dependsOn?: string[]; parallel?: boolean }[];
  conditions: { step: string; expression: string; onTrue: string; onFalse: string }[];
};

/** Estados reais de execução — proibida falsa conclusão. */
export const NOKB_EXECUTION_STATES = [
  "PLANEJADO",
  "EM_EXECUCAO",
  "CONCLUIDO",
  "FALHOU",
  "BLOQUEADO",
  "AGUARDANDO_DADOS",
] as const;
export type NokbExecutionState = (typeof NOKB_EXECUTION_STATES)[number];
