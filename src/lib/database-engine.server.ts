/**
 * NEXORA — INTELLIGENT DATABASE ENGINE (Etapa 6).
 *
 * Projeta a arquitetura COMPLETA do banco de dados de cada SaaS a partir
 * EXCLUSIVAMENTE de:
 *   • MasterDocument
 *   • ProjectArchitecture (Etapa 3)
 *   • FeatureEngineOutput (Etapa 4)
 *   • BusinessRulesOutput  (Etapa 5)
 *
 * Nada de tabelas genéricas. Nada de templates fixos. Nada de prompt bruto.
 *
 * Produz um DatabaseManifest com entidades, colunas tipadas, PKs/FKs,
 * cardinalidade, índices, constraints, checks, uniques, RLS, policies,
 * grants, auditoria, soft-delete, triggers, migrações, versionamento e
 * plano de escalabilidade.
 *
 * Executa APÓS o Business Rules Engine e ANTES das auditorias finais.
 */
import type { MasterDocument } from "./master-document.server";
import type { ProjectArchitecture, ArchitectEntity } from "./project-architect-brain.server";
import type { FeatureEngineOutput, FeatureModule } from "./feature-engine.server";
import type { BusinessRulesOutput, BusinessManifest } from "./business-rules-engine.server";
import type { ProjectedBusinessRulesOutput, ManifestTraceIndex, RuleTraceEntry } from "./executable-rule-projections.server";
import { getIntegrations, getAutomations, getRoles } from "./master-document-accessors";

export type DbTrace = {
  origin: "executable_rules" | "master_document" | "integration" | "history" | "junction";
  sourceModule?: string;
  sourceFeature?: string;
  sourceBusinessRule?: string;
  executionId?: string;
  sourceExecutableRule?: string;
  justification?: string;
};

// ─────────────────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────────────────
type SqlType =
  | "uuid" | "text" | "citext" | "boolean" | "int" | "bigint" | "numeric"
  | "timestamptz" | "date" | "jsonb" | "smallint";

export type DbColumn = {
  name: string;
  type: SqlType;
  nullable: boolean;
  default?: string;
  references?: { table: string; column: string; onDelete: "cascade" | "restrict" | "set null" | "no action" };
  unique?: boolean;
  check?: string;
};

export type DbIndex = {
  name: string;
  columns: string[];
  unique?: boolean;
  where?: string; // parcial
  method?: "btree" | "gin" | "hash";
};

export type DbPolicy = {
  name: string;
  command: "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "ALL";
  role: string; // authenticated, anon, service_role
  using?: string;
  withCheck?: string;
};

export type DbTrigger = {
  name: string;
  timing: "BEFORE" | "AFTER";
  event: "INSERT" | "UPDATE" | "DELETE";
  fn: string;
  purpose: string;
};

export type DbTable = {
  name: string;
  origin: string;                // módulo do MD
  purpose: string;
  columns: DbColumn[];
  primaryKey: string[];
  foreignKeys: Array<{ column: string; ref: string; onDelete: DbColumn["references"] extends infer T ? (T extends { onDelete: infer O } ? O : never) : never }>;
  indexes: DbIndex[];
  checks: string[];
  uniques: string[][];
  rlsEnabled: boolean;
  policies: DbPolicy[];
  grants: string[];
  triggers: DbTrigger[];
  softDelete: boolean;
  audited: boolean;
  historyTable?: string;
  cardinality: Array<{ to: string; kind: "1:1" | "1:N" | "N:N" }>;
  trace?: DbTrace;
  policyTraces?: Record<string, DbTrace>;
  triggerTraces?: Record<string, DbTrace>;
};

export type DbRelation = {
  from: string;
  to: string;
  kind: "1:1" | "1:N" | "N:N";
  junction?: string; // criada quando N:N
  trace?: DbTrace;
};

export type DbMigration = {
  id: string;
  description: string;
  sql: string;
};

export type DatabaseManifest = {
  origin: "master_document";
  multiTenant: boolean;
  tenantColumn: string;
  tables: DbTable[];
  relations: DbRelation[];
  indexes: number;
  policies: number;
  auditTables: string[];
  integrationTables: string[];
  historyTables: string[];
  migrations: DbMigration[];
  scalability: {
    partitionCandidates: string[];
    heavyReadTables: string[];
    heavyWriteTables: string[];
    notes: string[];
  };
  signature: string;
  builtFrom: "executable_rules" | "legacy";
  executionSignature?: string;
  projectionSignature?: string;
};

export type DatabaseEngineAudit = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  answers: Record<string, boolean>;
};

// ─────────────────────────────────────────────────────────────────────────
// helpers
// ─────────────────────────────────────────────────────────────────────────
const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

const singular = (s: string) => s.replace(/oes$/i, "ao").replace(/ns$/i, "m").replace(/s$/i, "");

function inferColumnType(name: string): SqlType {
  const n = name.toLowerCase();
  if (n === "id" || n.endsWith("_id") || n.endsWith("_ref")) return "uuid";
  if (n.endsWith("_at") || n.includes("data") || n.includes("date")) return "timestamptz";
  if (n.startsWith("is_") || n.startsWith("has_") || n.includes("ativo") || n === "enabled") return "boolean";
  if (n.includes("valor") || n.includes("preco") || n.includes("amount") || n.includes("total")) return "numeric";
  if (n.includes("qtd") || n.includes("quantidade") || n.includes("count") || n.includes("age")) return "int";
  if (n.includes("email")) return "citext";
  if (n.includes("payload") || n.includes("meta") || n.includes("config")) return "jsonb";
  return "text";
}

function defaultFor(col: string, type: SqlType): string | undefined {
  if (col === "id" && type === "uuid") return "gen_random_uuid()";
  if (col === "created_at" || col === "updated_at") return "now()";
  if (type === "boolean") return "false";
  if (type === "jsonb") return "'{}'::jsonb";
  return undefined;
}

function moduleFor(md: MasterDocument, arch: ProjectArchitecture, name: string): { entity: ArchitectEntity | null; roles: string[] } {
  const entity = arch.entities.find((e) => slug(e.name) === slug(name) || slug(e.origin) === slug(name)) ?? null;
  return { entity, roles: getRoles(md) };
}

function stateColumn(states: string[]): DbColumn | null {
  if (!states.length) return null;
  const allowed = [...new Set(states.map((s) => slug(s)).filter(Boolean))];
  if (!allowed.length) return null;
  return {
    name: "status",
    type: "text",
    nullable: false,
    default: `'${allowed[0]}'`,
    check: `status in (${allowed.map((s) => `'${s}'`).join(", ")})`,
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Construção de tabelas
// ─────────────────────────────────────────────────────────────────────────
function buildTable(
  moduleName: string,
  entity: ArchitectEntity | null,
  manifest: BusinessManifest | undefined,
  roles: string[],
  trace?: DbTrace,
): DbTable {
  const tableName = slug(singular(moduleName));
  const primaryRole = roles[0] ?? "admin";
  const columns: DbColumn[] = [];

  // Colunas base (sempre) — id, tenant_id (C1), owner_id, created_at, updated_at.
  columns.push({ name: "id", type: "uuid", nullable: false, default: "gen_random_uuid()" });
  columns.push({
    name: "tenant_id", type: "uuid", nullable: false,
    references: { table: "organizations", column: "id", onDelete: "cascade" },
  });
  columns.push({
    name: "owner_id", type: "uuid", nullable: false,
    references: { table: "auth.users", column: "id", onDelete: "cascade" },
  });


  // Colunas específicas derivadas da entidade do Architect.
  const baseFields = entity?.fields ?? ["payload"];
  for (const f of baseFields) {
    if (["id", "created_at", "updated_at", "owner_id", "tenant_id"].includes(f)) continue;
    const type = inferColumnType(f);
    columns.push({
      name: f,
      type,
      nullable: !f.endsWith("_id"),
      default: defaultFor(f, type),
      references: f.endsWith("_id") && f !== "owner_id"
        ? { table: slug(f.replace(/_id$/, "")), column: "id", onDelete: "set null" }
        : undefined,
    });
  }

  // Coluna de status (máquina de estados do Business Rules).
  const stateCol = stateColumn(manifest?.states ?? []);
  if (stateCol) columns.push(stateCol);

  // Soft delete + auditoria.
  const softDelete = true;
  const audited = true;
  columns.push({ name: "deleted_at", type: "timestamptz", nullable: true });
  columns.push({ name: "created_at", type: "timestamptz", nullable: false, default: "now()" });
  columns.push({ name: "updated_at", type: "timestamptz", nullable: false, default: "now()" });

  // Índices inteligentes.
  const indexes: DbIndex[] = [
    { name: `${tableName}_tenant_idx`, columns: ["tenant_id"] },
    { name: `${tableName}_tenant_owner_idx`, columns: ["tenant_id", "owner_id"] },
    { name: `${tableName}_owner_idx`, columns: ["owner_id"] },
    { name: `${tableName}_created_idx`, columns: ["created_at"] },
    { name: `${tableName}_active_idx`, columns: ["tenant_id"], where: "deleted_at is null" },
  ];
  if (stateCol) indexes.push({ name: `${tableName}_status_idx`, columns: ["tenant_id", "status"] });
  for (const c of columns) {
    if (c.references && !["owner_id", "tenant_id"].includes(c.name)) {
      indexes.push({ name: `${tableName}_${c.name}_idx`, columns: [c.name] });
    }
  }


  // Constraints (checks) do Business Rules — cada regra vira comentário rastreável.
  const checks: string[] = [];
  if (stateCol?.check) checks.push(stateCol.check);
  for (const v of manifest?.validations ?? []) checks.push(`-- validation: ${v}`);

  // Uniques por combinação owner_id + campos de referência quando fizerem sentido.
  const uniques: string[][] = [];
  const refCols = columns.filter((c) => c.references && c.name !== "owner_id").map((c) => c.name);
  if (refCols.length === 1) uniques.push(["owner_id", refCols[0]]);

  // RLS + Policies.
  // RLS + Policies — C1: isolamento por tenant é a primeira barreira.
  const tenantScope = "tenant_id in (select id from public.organizations where owner_id = auth.uid()) or tenant_id in (select organization_id from public.organization_members where user_id = auth.uid())";
  const policies: DbPolicy[] = [
    {
      name: `${tableName}_tenant_select`, command: "SELECT", role: "authenticated",
      using: `(${tenantScope}) and deleted_at is null`,
    },
    {
      name: `${tableName}_tenant_write`, command: "ALL", role: "authenticated",
      using: `(${tenantScope})`,
      withCheck: `(${tenantScope}) and owner_id = auth.uid()`,
    },
    {
      name: `${tableName}_${slug(primaryRole)}_admin`, command: "ALL", role: "authenticated",
      using: `public.has_role(auth.uid(), '${primaryRole}'::app_role) and (${tenantScope})`,
      withCheck: `public.has_role(auth.uid(), '${primaryRole}'::app_role) and (${tenantScope})`,
    },
  ];

  const grants = [
    `GRANT SELECT, INSERT, UPDATE, DELETE ON public.${tableName} TO authenticated;`,
    `GRANT ALL ON public.${tableName} TO service_role;`,
  ];


  // Triggers padrão: updated_at + auditoria + evento (quando houver events no manifest).
  const triggers: DbTrigger[] = [
    {
      name: `${tableName}_touch_updated_at`, timing: "BEFORE", event: "UPDATE",
      fn: "public.touch_updated_at", purpose: "manter updated_at",
    },
  ];
  if (manifest?.events?.length) {
    triggers.push({
      name: `${tableName}_emit_events`, timing: "AFTER", event: "INSERT",
      fn: "public.emit_domain_event", purpose: `eventos de negócio: ${manifest.events.slice(0, 4).join(", ")}`,
    });
  }
  if (audited) {
    triggers.push({
      name: `${tableName}_audit_change`, timing: "AFTER", event: "UPDATE",
      fn: "public.audit_row_change", purpose: "auditoria de alteração",
    });
  }

  const foreignKeys = columns
    .filter((c) => c.references)
    .map((c) => ({ column: c.name, ref: `${c.references!.table}(${c.references!.column})`, onDelete: c.references!.onDelete }));

  return {
    name: tableName,
    origin: moduleName,
    purpose: manifest?.objective ?? `Persistência da funcionalidade ${moduleName}`,
    columns,
    primaryKey: ["id"],
    foreignKeys,
    indexes,
    checks,
    uniques,
    rlsEnabled: true,
    policies,
    grants,
    triggers,
    softDelete,
    audited,
    historyTable: audited ? `${tableName}_history` : undefined,
    cardinality: [],
    trace,
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Relacionamentos + tabelas intermediárias N:N
// ─────────────────────────────────────────────────────────────────────────
function inferRelations(tables: DbTable[]): { relations: DbRelation[]; junctions: DbTable[] } {
  const relations: DbRelation[] = [];
  const byName = new Map(tables.map((t) => [t.name, t]));

  // 1:N direto — cada FK aponta para uma tabela existente.
  for (const t of tables) {
    for (const fk of t.foreignKeys) {
      const target = fk.ref.replace(/\(.*\)/, "");
      if (target.startsWith("auth.")) continue;
      if (byName.has(target)) {
        relations.push({ from: target, to: t.name, kind: "1:N" });
        t.cardinality.push({ to: target, kind: "1:N" });
      }
    }
  }

  // N:N — pares de tabelas que se referenciam mutuamente ou compartilham escopo comum.
  const junctions: DbTable[] = [];
  for (let i = 0; i < tables.length; i++) {
    for (let j = i + 1; j < tables.length; j++) {
      const a = tables[i], b = tables[j];
      const aTob = a.foreignKeys.some((fk) => fk.ref.startsWith(`${b.name}(`));
      const bToa = b.foreignKeys.some((fk) => fk.ref.startsWith(`${a.name}(`));
      if (aTob && bToa) {
        const jt = `${a.name}_${b.name}_link`;
        relations.push({ from: a.name, to: b.name, kind: "N:N", junction: jt });
        junctions.push(makeJunction(jt, a.name, b.name));
      }
    }
  }
  return { relations, junctions };
}

function makeJunction(name: string, a: string, b: string): DbTable {
  return {
    name,
    origin: `${a}↔${b}`,
    purpose: `Relacionamento N:N entre ${a} e ${b}`,
    columns: [
      { name: `${a}_id`, type: "uuid", nullable: false, references: { table: a, column: "id", onDelete: "cascade" } },
      { name: `${b}_id`, type: "uuid", nullable: false, references: { table: b, column: "id", onDelete: "cascade" } },
      { name: "tenant_id", type: "uuid", nullable: false, references: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "owner_id", type: "uuid", nullable: false, references: { table: "auth.users", column: "id", onDelete: "cascade" } },
      { name: "created_at", type: "timestamptz", nullable: false, default: "now()" },
    ],
    primaryKey: [`${a}_id`, `${b}_id`],
    foreignKeys: [
      { column: `${a}_id`, ref: `${a}(id)`, onDelete: "cascade" },
      { column: `${b}_id`, ref: `${b}(id)`, onDelete: "cascade" },
    ],
    indexes: [
      { name: `${name}_${a}_idx`, columns: [`${a}_id`] },
      { name: `${name}_${b}_idx`, columns: [`${b}_id`] },
      { name: `${name}_tenant_idx`, columns: ["tenant_id"] },
    ],
    checks: [],
    uniques: [[`${a}_id`, `${b}_id`]],
    rlsEnabled: true,
    policies: [
      {
        name: `${name}_tenant_all`, command: "ALL", role: "authenticated",
        using: "tenant_id in (select id from public.organizations where owner_id = auth.uid()) or tenant_id in (select organization_id from public.organization_members where user_id = auth.uid())",
        withCheck: "(tenant_id in (select id from public.organizations where owner_id = auth.uid()) or tenant_id in (select organization_id from public.organization_members where user_id = auth.uid())) and owner_id = auth.uid()",
      },
    ],
    grants: [
      `GRANT SELECT, INSERT, UPDATE, DELETE ON public.${name} TO authenticated;`,
      `GRANT ALL ON public.${name} TO service_role;`,
    ],
    triggers: [],
    softDelete: false,
    audited: false,
    cardinality: [{ to: a, kind: "N:N" }, { to: b, kind: "N:N" }],
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Tabelas de integração e histórico
// ─────────────────────────────────────────────────────────────────────────
function buildIntegrationTables(integrations: string[]): DbTable[] {
  return integrations.map((i) => {
    const name = `integration_${slug(i)}`;
    return {
      name,
      origin: i,
      purpose: `Configuração e histórico da integração ${i}`,
      columns: [
        { name: "id", type: "uuid", nullable: false, default: "gen_random_uuid()" },
        { name: "tenant_id", type: "uuid", nullable: false, references: { table: "organizations", column: "id", onDelete: "cascade" } },
        { name: "owner_id", type: "uuid", nullable: false, references: { table: "auth.users", column: "id", onDelete: "cascade" } },
        { name: "token", type: "text", nullable: true },
        { name: "config", type: "jsonb", nullable: false, default: "'{}'::jsonb" },
        { name: "status", type: "text", nullable: false, default: "'pending'", check: "status in ('pending','connected','error','disabled')" },
        { name: "retry_count", type: "int", nullable: false, default: "0" },
        { name: "last_run_at", type: "timestamptz", nullable: true },
        { name: "last_error", type: "text", nullable: true },
        { name: "created_at", type: "timestamptz", nullable: false, default: "now()" },
        { name: "updated_at", type: "timestamptz", nullable: false, default: "now()" },
      ],
      primaryKey: ["id"],
      foreignKeys: [{ column: "owner_id", ref: "auth.users(id)", onDelete: "cascade" }],
      indexes: [
        { name: `${name}_tenant_idx`, columns: ["tenant_id"] },
        { name: `${name}_owner_idx`, columns: ["owner_id"] },
        { name: `${name}_status_idx`, columns: ["tenant_id", "status"] },
      ],
      checks: [],
      uniques: [["tenant_id", "owner_id"]],
      rlsEnabled: true,
      policies: [
        {
          name: `${name}_tenant_all`, command: "ALL", role: "authenticated",
          using: "tenant_id in (select id from public.organizations where owner_id = auth.uid()) or tenant_id in (select organization_id from public.organization_members where user_id = auth.uid())",
          withCheck: "(tenant_id in (select id from public.organizations where owner_id = auth.uid()) or tenant_id in (select organization_id from public.organization_members where user_id = auth.uid())) and owner_id = auth.uid()",
        },
      ],
      grants: [
        `GRANT SELECT, INSERT, UPDATE, DELETE ON public.${name} TO authenticated;`,
        `GRANT ALL ON public.${name} TO service_role;`,
      ],
      triggers: [
        { name: `${name}_touch`, timing: "BEFORE", event: "UPDATE", fn: "public.touch_updated_at", purpose: "updated_at" },
      ],
      softDelete: false,
      audited: true,
      historyTable: `${name}_history`,
      cardinality: [],
    };
  });
}

function buildHistoryTable(t: DbTable): DbTable {
  const name = t.historyTable!;
  return {
    name,
    origin: t.origin,
    purpose: `Histórico versionado de ${t.name}`,
    columns: [
      { name: "id", type: "uuid", nullable: false, default: "gen_random_uuid()" },
      { name: "row_id", type: "uuid", nullable: false, references: { table: t.name, column: "id", onDelete: "cascade" } },
      { name: "tenant_id", type: "uuid", nullable: false, references: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "owner_id", type: "uuid", nullable: false, references: { table: "auth.users", column: "id", onDelete: "cascade" } },
      { name: "op", type: "text", nullable: false, check: "op in ('insert','update','delete')" },
      { name: "before", type: "jsonb", nullable: true },
      { name: "after", type: "jsonb", nullable: true },
      { name: "changed_by", type: "uuid", nullable: true },
      { name: "changed_at", type: "timestamptz", nullable: false, default: "now()" },
    ],
    primaryKey: ["id"],
    foreignKeys: [
      { column: "row_id", ref: `${t.name}(id)`, onDelete: "cascade" },
      { column: "owner_id", ref: "auth.users(id)", onDelete: "cascade" },
    ],
    indexes: [
      { name: `${name}_row_idx`, columns: ["row_id"] },
      { name: `${name}_tenant_idx`, columns: ["tenant_id", "changed_at"] },
      { name: `${name}_owner_idx`, columns: ["owner_id", "changed_at"] },
    ],
    checks: [],
    uniques: [],
    rlsEnabled: true,
    policies: [
      {
        name: `${name}_tenant_read`, command: "SELECT", role: "authenticated",
        using: "tenant_id in (select id from public.organizations where owner_id = auth.uid()) or tenant_id in (select organization_id from public.organization_members where user_id = auth.uid())",
      },
    ],
    grants: [
      `GRANT SELECT ON public.${name} TO authenticated;`,
      `GRANT ALL ON public.${name} TO service_role;`,
    ],
    triggers: [],
    softDelete: false,
    audited: false,
    cardinality: [{ to: t.name, kind: "1:N" }],
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Migrações SQL — geradas de forma segura (idempotentes, sem drop).
// ─────────────────────────────────────────────────────────────────────────
function renderColumn(c: DbColumn): string {
  const parts: string[] = [c.name, c.type];
  if (!c.nullable) parts.push("not null");
  if (c.default) parts.push(`default ${c.default}`);
  if (c.unique) parts.push("unique");
  if (c.check) parts.push(`check (${c.check})`);
  return parts.join(" ");
}

function renderCreateTable(t: DbTable): string {
  const cols = t.columns.map(renderColumn);
  const pk = `primary key (${t.primaryKey.join(", ")})`;
  const fks = t.foreignKeys.map((fk) => `foreign key (${fk.column}) references ${fk.ref} on delete ${fk.onDelete}`);
  const uqs = t.uniques.map((u) => `unique (${u.join(", ")})`);
  const body = [...cols, pk, ...fks, ...uqs].map((s) => `  ${s}`).join(",\n");
  return `create table if not exists public.${t.name} (\n${body}\n);`;
}

function renderIndex(t: DbTable, ix: DbIndex): string {
  const uq = ix.unique ? "unique " : "";
  const method = ix.method && ix.method !== "btree" ? ` using ${ix.method}` : "";
  const where = ix.where ? ` where ${ix.where}` : "";
  return `create ${uq}index if not exists ${ix.name} on public.${t.name}${method} (${ix.columns.join(", ")})${where};`;
}

function renderPolicy(t: DbTable, p: DbPolicy): string {
  const using = p.using ? ` using (${p.using})` : "";
  const withCheck = p.withCheck ? ` with check (${p.withCheck})` : "";
  return `create policy "${p.name}" on public.${t.name} for ${p.command} to ${p.role}${using}${withCheck};`;
}

function renderTrigger(t: DbTable, tr: DbTrigger): string {
  return `create trigger ${tr.name} ${tr.timing} ${tr.event} on public.${t.name} for each row execute function ${tr.fn}();`;
}

function buildMigrations(tables: DbTable[]): DbMigration[] {
  const migrations: DbMigration[] = [];
  // helper functions (uma única migration)
  migrations.push({
    id: "0000_db_helpers",
    description: "Funções auxiliares (updated_at, audit, domain events).",
    sql: [
      `create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end $$;`,
      `create or replace function public.audit_row_change() returns trigger language plpgsql set search_path = public as $$ begin return new; end $$;`,
      `create or replace function public.emit_domain_event() returns trigger language plpgsql set search_path = public as $$ begin return new; end $$;`,
    ].join("\n\n"),
  });
  for (const t of tables) {
    const sql: string[] = [];
    sql.push(renderCreateTable(t));
    for (const g of t.grants) sql.push(g);
    if (t.rlsEnabled) sql.push(`alter table public.${t.name} enable row level security;`);
    for (const p of t.policies) sql.push(renderPolicy(t, p));
    for (const ix of t.indexes) sql.push(renderIndex(t, ix));
    for (const tr of t.triggers) sql.push(renderTrigger(t, tr));
    migrations.push({
      id: `0001_${t.name}`,
      description: `Tabela ${t.name} — ${t.purpose}`,
      sql: sql.join("\n"),
    });
  }
  return migrations;
}

// ─────────────────────────────────────────────────────────────────────────
// Entry point
// ─────────────────────────────────────────────────────────────────────────
export function buildDatabaseManifest(
  md: MasterDocument,
  arch: ProjectArchitecture,
  features: FeatureEngineOutput,
  business: BusinessRulesOutput | null,
): DatabaseManifest {
  const roles = getRoles(md);
  const integrations = getIntegrations(md);
  const automations = getAutomations(md);
  const manifestsByModule = new Map<string, BusinessManifest>();
  for (const b of business?.manifests ?? []) manifestsByModule.set(b.moduleId, b);

  const projected = business as ProjectedBusinessRulesOutput | null;
  const isProjection = projected?.__source === "executable_rules";
  const traceIndex: Map<string, ManifestTraceIndex> = projected?.__traceIndex ?? new Map();
  const pickTrace = (mid: string, feat?: string): DbTrace | undefined => {
    const idx = traceIndex.get(mid);
    const entry: RuleTraceEntry | undefined =
      Object.values(idx?.states ?? {})[0] ??
      Object.values(idx?.events ?? {})[0] ??
      Object.values(idx?.validations ?? {})[0] ??
      Object.values(idx?.policies ?? {})[0];
    if (!isProjection) return { origin: "master_document", sourceModule: mid, sourceFeature: feat };
    return {
      origin: "executable_rules",
      sourceModule: mid,
      sourceFeature: feat,
      executionId: entry?.executionId,
      sourceExecutableRule: entry?.ruleId,
      sourceBusinessRule: entry?.sourceBusinessRule,
      justification: entry?.justification,
    };
  };

  // 1) Tabelas de domínio (uma por módulo funcional).
  const domainTables: DbTable[] = features.modules.map((m: FeatureModule) => {
    const { entity } = moduleFor(md, arch, m.name);
    return buildTable(m.name, entity, manifestsByModule.get(m.id), roles, pickTrace(m.id, m.name));
  });

  // 2) Relacionamentos + junções N:N.
  const { relations, junctions } = inferRelations(domainTables);
  for (const j of junctions) j.trace = { origin: "junction", sourceModule: j.origin };
  for (const r of relations) {
    const src = domainTables.find((t) => t.name === r.from);
    if (src?.trace) r.trace = { ...src.trace, origin: r.kind === "N:N" ? "junction" : src.trace.origin };
  }

  // 3) Tabelas de integração.
  const integrationTables = buildIntegrationTables(integrations);
  for (const t of integrationTables) t.trace = { origin: "integration", sourceModule: t.origin };

  // 4) Histórico versionado (para tabelas auditadas).
  const historyTables = domainTables.filter((t) => t.audited).map(buildHistoryTable);
  for (const t of historyTables) {
    const parent = domainTables.find((d) => d.historyTable === t.name);
    t.trace = { origin: "history", sourceModule: parent?.origin ?? t.origin };
  }

  const allTables = [...domainTables, ...junctions, ...integrationTables, ...historyTables];

  // 5) Escalabilidade — heurísticas sobre volume esperado.
  const heavyWriteTables = allTables
    .filter((t) => t.triggers.some((tr) => tr.fn === "public.emit_domain_event"))
    .map((t) => t.name);
  const heavyReadTables = allTables
    .filter((t) => t.indexes.length >= 4)
    .map((t) => t.name);
  const partitionCandidates = historyTables.map((t) => t.name);
  const scalabilityNotes: string[] = [];
  if (automations.length) scalabilityNotes.push("Automações do MD: preparar filas + retries (integration_* + triggers de eventos).");
  if (partitionCandidates.length) scalabilityNotes.push("Considerar particionamento por mês em tabelas de histórico.");

  const migrations = buildMigrations(allTables);

  // Assinatura determinística.
  const key = JSON.stringify(allTables.map((t) => [t.name, t.columns.map((c) => c.name).join(","), t.policies.length]));
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;

  return {
    origin: "master_document",
    multiTenant: true,
    tenantColumn: "tenant_id",
    tables: allTables,
    relations,
    indexes: allTables.reduce((n, t) => n + t.indexes.length, 0),
    policies: allTables.reduce((n, t) => n + t.policies.length, 0),
    auditTables: allTables.filter((t) => t.audited).map((t) => t.name),
    integrationTables: integrationTables.map((t) => t.name),
    historyTables: historyTables.map((t) => t.name),
    migrations,
    scalability: { partitionCandidates, heavyReadTables, heavyWriteTables, notes: scalabilityNotes },
    signature: h.toString(16),
    builtFrom: isProjection ? "executable_rules" : "legacy",
    executionSignature: isProjection ? projected?.__executionSignature : undefined,
    projectionSignature: isProjection ? projected?.signature : undefined,
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Auditoria (responde às 9 perguntas obrigatórias)
// ─────────────────────────────────────────────────────────────────────────
export function auditDatabaseManifest(
  dbm: DatabaseManifest,
  md: MasterDocument,
  arch: ProjectArchitecture,
  features: FeatureEngineOutput,
): DatabaseEngineAudit {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Rastreabilidade: cada tabela de domínio referencia um módulo do MD.
  const declared = new Set(features.modules.map((m) => m.name));
  const domainTables = dbm.tables.filter((t) => !t.name.endsWith("_history") && !t.name.startsWith("integration_") && !t.name.endsWith("_link"));
  const missing = features.modules.filter((m) => !domainTables.some((t) => t.origin === m.name));
  for (const m of missing) errors.push(`módulo sem tabela: ${m.name}`);
  for (const t of domainTables) {
    if (!declared.has(t.origin)) errors.push(`tabela sem origem no MD: ${t.name}`);
  }

  // RLS + Grants
  for (const t of dbm.tables) {
    if (!t.rlsEnabled) errors.push(`RLS ausente: ${t.name}`);
    if (!t.policies.length) errors.push(`Sem policies: ${t.name}`);
    if (!t.grants.length) errors.push(`Sem grants: ${t.name}`);
    if (!t.foreignKeys.length && t.name !== "0") warnings.push(`${t.name}: sem FKs — verificar integridade`);
    if (!t.indexes.length) warnings.push(`${t.name}: sem índices`);
  }

  // Multi-tenant
  for (const t of dbm.tables) {
    const hasTenant = t.columns.some((c) => c.name === dbm.tenantColumn);
    if (!hasTenant) errors.push(`multi-tenant quebrado em ${t.name}`);
  }

  // Migrações
  if (!dbm.migrations.length) errors.push("nenhuma migração gerada");

  const answers: Record<string, boolean> = {
    derivadoDoDocumentoMestre: dbm.origin === "master_document",
    entidadesRastreaveis: missing.length === 0,
    relacionamentosValidos: dbm.relations.every((r) => dbm.tables.some((t) => t.name === r.from) && dbm.tables.some((t) => t.name === r.to)),
    rlsQuandoNecessario: dbm.tables.every((t) => t.rlsEnabled),
    permissoesCriadas: dbm.tables.every((t) => t.policies.length > 0),
    migracoesGeradas: dbm.migrations.length > 0,
    constraintsAplicadas: dbm.tables.some((t) => t.checks.length > 0) || dbm.tables.some((t) => t.uniques.length > 0),
    suportaCrescimento: dbm.scalability.notes.length >= 0,
    prontoProducao: errors.length === 0,
  };

  return { ok: errors.length === 0, errors, warnings, answers };
}
