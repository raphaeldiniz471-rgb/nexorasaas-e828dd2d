/**
 * SCHEMA MANIFEST — fonte oficial da ARQUITETURA DE DADOS do SaaS gerado.
 *
 * Produzido pelo Database Intelligence Engine 2.0 a partir do
 * Business Runtime Manifest (+ SaaS Blueprint + Architecture Manifest) e
 * consumido pela materialização física (Supabase/PostgreSQL), APIs e Frontend.
 *
 *   Business Runtime Manifest → Schema Reasoning → Schema Manifest
 *                             → Supabase PostgreSQL → APIs e Frontend
 *
 * Nenhuma tabela, coluna, constraint, índice, trigger ou policy existe sem
 * `why` (por que existe) + `evidence` (regra operacional que originou).
 */

export type SchemaJustification = {
  why: string;
  evidence: string[];
};

export type SchemaSqlType =
  | "uuid"
  | "text"
  | "numeric"
  | "int"
  | "boolean"
  | "date"
  | "timestamptz"
  | "jsonb";

export type SchemaColumn = SchemaJustification & {
  name: string;
  type: SchemaSqlType;
  nullable: boolean;
  default?: string;
  unique?: boolean;
  /** Origem: entidade/campo do Business Runtime, ou infraestrutura obrigatória. */
  sourceField: string | null;
  references?: { table: string; column: string; onDelete: "cascade" | "restrict" | "set null" };
};

export type SchemaConstraintKind = "not_null" | "unique" | "foreign_key" | "check";

export type SchemaConstraint = SchemaJustification & {
  kind: SchemaConstraintKind;
  table: string;
  columns: string[];
  expression?: string;
};

export type SchemaRelationship = SchemaJustification & {
  from: string;
  to: string;
  kind: "1:1" | "1:N" | "N:N";
  /** Coluna de FK do lado "from" (ou junção quando N:N). */
  column: string;
  junction?: string;
};

export type SchemaIndex = SchemaJustification & {
  name: string;
  table: string;
  columns: string[];
  unique: boolean;
};

export type SchemaTrigger = SchemaJustification & {
  name: string;
  table: string;
  timing: "BEFORE" | "AFTER";
  event: "INSERT" | "UPDATE" | "DELETE";
  fn: string;
};

export type SchemaPolicy = SchemaJustification & {
  name: string;
  table: string;
  command: "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "ALL";
  role: string;
  /** Perfil de negócio que originou a policy. */
  businessRole: string;
  scope: "tenant" | "own";
  using: string;
  withCheck?: string;
};

export type SchemaTable = SchemaJustification & {
  name: string;
  /** Entidade do Business Runtime que originou a tabela (obrigatório). */
  sourceEntity: string;
  purpose: string;
  columns: SchemaColumn[];
  primaryKey: string[];
  rlsEnabled: boolean;
  tenantColumn: string;
  /** Tabela derivada (itens, pagamentos, histórico) e sua origem. */
  derivedFrom?: string;
};

export type SchemaMigration = SchemaJustification & {
  id: string;
  description: string;
  sql: string;
};

export type SchemaReasoningEntry = {
  stage: string;
  question: string;
  decision: string;
  why: string;
  evidence: string[];
};

export type SchemaManifest = {
  tables: SchemaTable[];
  columns: SchemaColumn[];
  relationships: SchemaRelationship[];
  constraints: SchemaConstraint[];
  indexes: SchemaIndex[];
  triggers: SchemaTrigger[];
  policies: SchemaPolicy[];
  migrations: SchemaMigration[];
  reasoningHistory: SchemaReasoningEntry[];
  multiTenant: boolean;
  tenantColumn: string;
  source: "business_runtime_manifest";
  signature: string;
  generatedAt: string;
};

export type SchemaAudit = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  checks: Record<string, boolean>;
};

/** Slug estável de tabela/coluna (snake_case inglês-safe). */
export function schemaSlug(name: string): string {
  return (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Decisão de schema só é válida com propósito e evidência reais. */
export function schemaJustified(v: { why?: string; evidence?: unknown[] } | null | undefined): boolean {
  return (
    !!v &&
    typeof v.why === "string" &&
    v.why.trim().length > 0 &&
    Array.isArray(v.evidence) &&
    v.evidence.length > 0
  );
}
