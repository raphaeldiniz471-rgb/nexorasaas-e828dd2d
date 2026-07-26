/**
 * BUSINESS RUNTIME MANIFEST — fonte oficial da LÓGICA OPERACIONAL do SaaS.
 *
 * Produzido pelo Business Runtime Intelligence Engine a partir do
 * Documento Mestre + SaaS Blueprint Manifest, e consumido pelo Database
 * Manifest, Backend/API e Frontend Manifest.
 *
 *   Documento Mestre → Product Reasoning → SaaS Blueprint
 *                    → Business Runtime → Database → Backend → Frontend → UI → QA
 *
 * Nenhuma entidade, regra, estado, workflow ou permissão entra aqui sem
 * `why` (por que existe) + `evidence` (o que no MD/Blueprint justifica).
 */

/** Base de rastreabilidade obrigatória em toda decisão operacional. */
export type RuntimeJustification = {
  why: string;
  evidence: string[];
};

export type BusinessFieldType =
  | "text"
  | "long_text"
  | "number"
  | "money"
  | "date"
  | "datetime"
  | "boolean"
  | "enum"
  | "reference";

export type BusinessField = RuntimeJustification & {
  name: string;
  label: string;
  type: BusinessFieldType;
  required: boolean;
  /** Entidade referenciada quando `type === "reference"`. */
  references?: string;
};

export type BusinessAction = "create" | "read" | "update" | "delete" | "approve" | "export";

export type BusinessEntity = RuntimeJustification & {
  /** Slug estável da entidade. */
  key: string;
  label: string;
  /** Finalidade — entidade sem propósito é bloqueada na auditoria. */
  purpose: string;
  /** Módulo do Blueprint que originou a entidade. */
  module: string;
  fields: BusinessField[];
  /** Estados possíveis (ciclo de vida) — vazio = entidade sem workflow. */
  lifecycle: string[];
  /** Perfis que operam a entidade. */
  actors: string[];
};

export type BusinessRelationship = RuntimeJustification & {
  from: string;
  to: string;
  type: "one_to_many" | "many_to_one" | "many_to_many";
};

export type BusinessStateTransition = RuntimeJustification & {
  entity: string;
  state: string;
  /** Condição para ENTRAR no estado. */
  entryCondition: string;
  /** Condição para SAIR do estado. */
  exitCondition: string;
  /** Perfis autorizados a promover a transição. */
  requiredPermissions: string[];
  /** Próximos estados válidos — estado sem saída e não-final é inválido. */
  next: string[];
  final: boolean;
};

export type BusinessRuleDefinition = {
  rule: string;
  reason: string;
  evidence: string[];
  affectedEntities: string[];
};

export type BusinessWorkflow = RuntimeJustification & {
  trigger: string;
  conditions: string[];
  actions: string[];
  result: string;
  entity: string;
};

export type BusinessAutomation = RuntimeJustification & {
  id: string;
  trigger: string;
  actions: string[];
  entity: string;
};

export type BusinessPermission = RuntimeJustification & {
  role: string;
  entity: string;
  actions: BusinessAction[];
  /** Escopo do acesso: todos os registros do tenant ou apenas os próprios. */
  scope: "tenant" | "own";
};

export type BusinessValidationRule = RuntimeJustification & {
  entity: string;
  field: string | null;
  rule: string;
};

export type RuntimeReasoningEntry = {
  stage: string;
  decision: string;
  why: string;
  evidence: string[];
};

export type BusinessRuntimeManifest = {
  entities: BusinessEntity[];
  relationships: BusinessRelationship[];
  businessRules: BusinessRuleDefinition[];
  states: BusinessStateTransition[];
  workflows: BusinessWorkflow[];
  automations: BusinessAutomation[];
  permissions: BusinessPermission[];
  validationRules: BusinessValidationRule[];
  reasoningHistory: RuntimeReasoningEntry[];
  source: "master_document+product_blueprint";
  signature: string;
  generatedAt: string;
};

export type BusinessRuntimeAudit = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  checks: Record<string, boolean>;
};

/** Slug estável (mesma normalização usada no Product Blueprint). */
export function runtimeSlug(name: string): string {
  return (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Decisão só é válida com propósito e evidência reais. */
export function hasJustification(v: { why?: string; evidence?: unknown[] } | null | undefined): boolean {
  return (
    !!v &&
    typeof v.why === "string" &&
    v.why.trim().length > 0 &&
    Array.isArray(v.evidence) &&
    v.evidence.length > 0
  );
}
