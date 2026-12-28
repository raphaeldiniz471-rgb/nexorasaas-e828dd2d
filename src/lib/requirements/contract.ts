/**
 * NEXORA — REQUIREMENTS CONTRACT v1.
 *
 * Estrutura tipada que representa a COMPREENSÃO do produto pedido pelo
 * usuário. Responde "o que precisa existir", nunca "como implementar".
 * Nada aqui é SQL, comando, segredo ou código executável — apenas dados.
 */

export const REQUIREMENTS_CONTRACT_VERSION = "requirements.v1" as const;

export type ExtractionType = "explicit" | "inferred" | "assumed" | "unknown";
export type Confidence = "HIGH" | "MEDIUM" | "LOW";

export type SourceTrace = {
  source: "user_prompt" | "conversation" | "existing_contract" | "llm_inference" | "system_default";
  evidence: string;
  extractionType: ExtractionType;
};

export type Requirement = {
  id: string; // REQ-001
  kind:
    | "product"
    | "user"
    | "entity"
    | "relationship"
    | "feature"
    | "workflow"
    | "rule"
    | "state"
    | "screen"
    | "api"
    | "integration"
    | "notification"
    | "permission"
    | "auth"
    | "data"
    | "nonfunctional"
    | "constraint";
  statement: string;
  confidence: Confidence;
  sourceTrace: SourceTrace;
};

export type RequirementRef = string; // REQ-XXX

export type ProductUnderstanding = {
  productName: string;
  productType: "application" | "internal_tool" | "marketplace" | "portal";
  businessDomain: string;
  primaryGoal: string;
  targetUsers: string[];
  mainProblem: string;
  coreValue: string;
  explicit: string[];
  inferred: string[];
  assumed: string[];
  unknown: string[];
};

export type FieldRequirement = {
  name: string;
  type: string;
  required: boolean;
  unique?: boolean;
  justification: RequirementRef;
};

export type EntityRequirement = {
  name: string; // snake_case plural, canônico
  description: string;
  fields: FieldRequirement[];
  requiredFields: string[];
  optionalFields: string[];
  uniqueFields: string[];
  relationships: string[]; // nomes de outras entidades
  constraints: string[];
  lifecycle: string[]; // vazio quando a entidade não tem ciclo de vida
  confidence: Confidence;
  requirementId: RequirementRef;
  sourceTrace: SourceTrace;
};

export type RelationshipRequirement = {
  id: string;
  from: string;
  to: string;
  field: string;
  type: "one-to-one" | "one-to-many" | "many-to-one" | "many-to-many";
  required: boolean;
  requirementId: RequirementRef;
};

export type RoleRequirement = {
  role: string;
  description: string;
  permissions: string[];
  accessibleScreens: string[];
  allowedActions: string[];
  restrictions: string[];
  confidence: Confidence;
  requirementId: RequirementRef;
};

export type PermissionRequirement = {
  permission: string; // entity.action
  entity: string;
  action: "read" | "create" | "update" | "delete" | "manage";
  roles: string[];
  requirementId: RequirementRef;
};

export type WorkflowRequirement = {
  id: string;
  name: string;
  trigger: string;
  actor: string;
  steps: string[];
  conditions: string[];
  actions: string[];
  result: string;
  failureStates: string[];
  entities: string[];
  confidence: Confidence;
  requirementId: RequirementRef;
};

export type StateMachineRequirement = {
  entity: string;
  field: string;
  states: string[];
  initial: string;
  transitions: { from: string; to: string; allowedRoles: string[]; condition?: string }[];
  requirementId: RequirementRef;
};

export type BusinessRuleRequirement = {
  ruleId: string;
  description: string;
  trigger: string;
  conditions: string[];
  action: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  enforcementLayer: "DATABASE" | "BACKEND" | "FRONTEND" | "DATABASE_AND_BACKEND";
  entities: string[];
  requirementId: RequirementRef;
};

export type ScreenStateRequirement = {
  loading: string;
  empty: string;
  success: string;
  error: string;
  permissionDenied: string;
  notFound: string;
  unavailable: string;
};

export type ScreenRequirement = {
  screenId: string;
  name: string;
  route: string;
  purpose: string;
  actors: string[];
  dataSources: string[];
  actions: string[];
  components: string[];
  permissions: string[];
  states: ScreenStateRequirement;
  emptyState: string;
  loadingState: string;
  errorState: string;
  requirementId: RequirementRef;
};

export type ApiRequirement = {
  id: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  actor: string;
  permission: string;
  input: string[];
  output: string;
  validation: string[];
  errors: string[];
  businessRules: string[];
  requirementId: RequirementRef;
};

export type IntegrationRequirement = {
  provider: string;
  purpose: string;
  required: "required" | "optional" | "unknown";
  credentials: string[];
  events: string[];
  inputs: string[];
  outputs: string[];
  failureBehavior: string;
  requirementId: RequirementRef;
};

export type NotificationRequirement = {
  event: string;
  channel: "email" | "whatsapp" | "push" | "in_app" | "unresolved";
  recipient: string;
  templateRequirement: string;
  timing: string;
  condition: string;
  requirementId: RequirementRef;
};

export type DataRequirements = {
  tables: string[];
  uniqueConstraints: string[];
  foreignKeys: string[];
  indexes: string[];
  nullableFields: string[];
  tenantIsolation: "required" | "user_isolation" | "public";
  auditRequirements: string[];
};

export type AuthenticationRequirement = {
  required: boolean;
  strategies: string[]; // vazio + unresolved quando não há informação
  authenticationStrategy: "resolved" | "unresolved";
  sessionRequirements: string[];
  passwordReset: boolean;
  invites: boolean;
  requirementId: RequirementRef;
};

export type ConflictRecord = {
  conflictId: string;
  requirements: RequirementRef[];
  description: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
};

export type OpenQuestion = {
  id: string;
  question: string;
  classification: "BLOCKING" | "NON_BLOCKING";
  conservativeDecision?: string;
};

export type RequirementsMetadata = {
  contractVersion: typeof REQUIREMENTS_CONTRACT_VERSION;
  generatedAt: string;
  prompt: string;
  intent: "application";
  engine: "llm" | "deterministic" | "llm+deterministic";
  model?: string;
  traceId: string;
  durationMs: number;
};

export type RequirementsContract = {
  metadata: RequirementsMetadata;
  product: ProductUnderstanding;
  requirements: Requirement[];
  users: string[];
  roles: RoleRequirement[];
  entities: EntityRequirement[];
  relationships: RelationshipRequirement[];
  features: { id: string; name: string; confidence: Confidence; requirementId: RequirementRef }[];
  workflows: WorkflowRequirement[];
  businessRules: BusinessRuleRequirement[];
  states: StateMachineRequirement[];
  screens: ScreenRequirement[];
  navigation: string[];
  apiRequirements: ApiRequirement[];
  integrations: IntegrationRequirement[];
  notifications: NotificationRequirement[];
  permissions: PermissionRequirement[];
  authentication: AuthenticationRequirement;
  authorization: { model: "rbac"; enforcement: ("DATABASE" | "BACKEND" | "FRONTEND")[] };
  dataRequirements: DataRequirements;
  nonFunctionalRequirements: { id: string; category: string; statement: string; confidence: Confidence }[];
  constraints: string[];
  assumptions: string[];
  openQuestions: OpenQuestion[];
  conflicts: ConflictRecord[];
  confidence: { overall: Confidence; score: number; lowConfidenceRequirements: RequirementRef[] };
  excluded: string[]; // negações explícitas do usuário ("sem pagamento online")
};

/** Gerador de ids estáveis REQ-001, REQ-002... */
export function requirementIdFactory(start = 0) {
  let n = start;
  return () => `REQ-${String(++n).padStart(3, "0")}`;
}

export const emptyScreenStates = (entity: string): ScreenStateRequirement => ({
  loading: `Exibir skeleton enquanto ${entity} carrega`,
  empty: `Exibir estado vazio com ação primária de criar ${entity}`,
  success: `Listar ${entity} com paginação e busca`,
  error: `Exibir erro recuperável com ação de tentar novamente`,
  permissionDenied: `Ocultar ações e exibir aviso de permissão insuficiente`,
  notFound: `Exibir registro inexistente e retorno para a lista`,
  unavailable: `Exibir indisponibilidade de rede/serviço sem perder o formulário`,
});
