/**
 * C4 — SaaS Migration Execution Engine.
 *
 * Transforma o DatabaseManifest declarativo em infraestrutura FÍSICA real.
 * Nunca executa SQL livre: cada statement é gerado aqui a partir do manifesto,
 * validado localmente e re-validado dentro da função `nx_exec_saas_migration`
 * (SECURITY DEFINER, apenas service_role), que aplica tudo em transação única
 * e registra o histórico em `saas_schema_versions`.
 */
import { createHash } from "crypto";
import type { DatabaseManifest, DbIndex, DbPolicy, DbTable } from "./database-engine.server";

export type MaterializationPlan = {
  projectId: string;
  organizationId: string | null;
  version: number;
  tablePrefix: string;
  migrationHash: string;
  /** logical entity name → physical table name */
  tableMap: Record<string, string>;
  statements: string[];
  errors: string[];
};

export type MaterializationResult = {
  ok: boolean;
  version: number;
  tablePrefix: string;
  migrationHash: string;
  createdTables: string[];
  tableMap: Record<string, string>;
  error?: string;
  rolledBack?: boolean;
};

const IDENT = /^[a-z][a-z0-9_]*$/;

export function tablePrefixFor(projectId: string): string {
  return `sx_${projectId.replace(/-/g, "").slice(0, 12).toLowerCase()}_`;
}

function physical(prefix: string, logical: string): string {
  return `${prefix}${logical.toLowerCase().replace(/[^a-z0-9_]/g, "_")}`.slice(0, 60);
}

function renderColumn(prefix: string, t: DbTable, c: DbTable["columns"][number]): string {
  const parts = [c.name, c.type];
  if (!c.nullable) parts.push("not null");
  if (c.default) parts.push(`default ${c.default}`);
  if (c.unique) parts.push("unique");
  if (c.check) parts.push(`check (${c.check})`);
  void t;
  void prefix;
  return parts.join(" ");
}

function renderCreateTable(prefix: string, t: DbTable, map: Record<string, string>): string {
  const cols = t.columns.map((c) => `  ${renderColumn(prefix, t, c)}`);
  const pk = t.primaryKey.length ? `  primary key (${t.primaryKey.join(", ")})` : "";
  const fks = t.foreignKeys
    .map((fk) => {
      const [refTable, refCol = "id"] = String(fk.ref).split("(").join(" ").replace(")", "").split(/[\s.]+/).filter(Boolean).slice(-2);
      const target = map[refTable] ?? map[String(fk.ref).split("(")[0].trim()] ?? null;
      if (!target) return null;
      return `  foreign key (${fk.column}) references public.${target}(${IDENT.test(refCol) ? refCol : "id"}) on delete ${fk.onDelete}`;
    })
    .filter((v): v is string => Boolean(v));
  const uqs = t.uniques.map((u) => `  unique (${u.join(", ")})`);
  const body = [...cols, pk, ...fks, ...uqs].filter(Boolean).join(",\n");
  return `create table if not exists public.${map[t.name]} (\n${body}\n)`;
}

function renderIndex(table: string, ix: DbIndex, prefix: string): string {
  const uq = ix.unique ? "unique " : "";
  const method = ix.method && ix.method !== "btree" ? ` using ${ix.method}` : "";
  const where = ix.where ? ` where ${ix.where}` : "";
  const name = `${prefix}${ix.name}`.slice(0, 60);
  return `create ${uq}index if not exists ${name} on public.${table}${method} (${ix.columns.join(", ")})${where}`;
}

function renderPolicy(table: string, p: DbPolicy): string {
  const using = p.using ? ` using (${p.using})` : "";
  const withCheck = p.withCheck ? ` with check (${p.withCheck})` : "";
  return `create policy "${p.name}" on public.${table} for ${p.command} to ${p.role}${using}${withCheck}`;
}

/**
 * Constrói o plano determinístico de materialização. Não toca no banco.
 */
export function buildMaterializationPlan(input: {
  projectId: string;
  organizationId?: string | null;
  manifest: DatabaseManifest;
  version?: number;
  tenantColumn?: string;
}): MaterializationPlan {
  const errors: string[] = [];
  const prefix = tablePrefixFor(input.projectId);
  const tenantColumn = input.tenantColumn ?? input.manifest.tenantColumn ?? "tenant_id";
  const tables = input.manifest.tables ?? [];
  const map: Record<string, string> = {};
  for (const t of tables) {
    if (!IDENT.test(t.name)) {
      errors.push(`nome de tabela inválido: ${t.name}`);
      continue;
    }
    map[t.name] = physical(prefix, t.name);
  }

  const statements: string[] = [];
  for (const t of tables) {
    const phys = map[t.name];
    if (!phys) continue;
    const hasTenant = t.columns.some((c) => c.name === tenantColumn);
    if (!hasTenant) {
      errors.push(`tabela ${t.name} sem coluna de tenant (${tenantColumn})`);
      continue;
    }
    if (!t.rlsEnabled) errors.push(`tabela ${t.name} sem RLS habilitado`);
    if (!t.policies.length) errors.push(`tabela ${t.name} sem políticas de acesso`);
    if (!t.indexes.some((ix) => ix.columns.includes(tenantColumn))) {
      t.indexes.push({ name: `${t.name}_${tenantColumn}_idx`, columns: [tenantColumn] });
    }

    statements.push(renderCreateTable(prefix, t, map));
    statements.push(`grant select, insert, update, delete on public.${phys} to authenticated`);
    statements.push(`grant select, insert, update, delete on public.${phys} to service_role`);
    statements.push(`alter table public.${phys} enable row level security`);
    for (const p of t.policies) statements.push(renderPolicy(phys, p));
    for (const ix of t.indexes) statements.push(renderIndex(phys, ix, prefix));
    if (t.columns.some((c) => c.name === "updated_at")) {
      statements.push(
        `create trigger ${prefix}${t.name}_touch before update on public.${phys} for each row execute function public.touch_updated_at()`,
      );
    }
  }

  const migrationHash = createHash("sha256").update(statements.join("\n;\n")).digest("hex").slice(0, 32);

  return {
    projectId: input.projectId,
    organizationId: input.organizationId ?? null,
    version: input.version ?? 1,
    tablePrefix: prefix,
    migrationHash,
    tableMap: map,
    statements,
    errors,
  };
}

type AdminClient = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
  from: (t: string) => {
    select: (c: string) => {
      eq: (col: string, v: unknown) => {
        order: (c: string, o: { ascending: boolean }) => Promise<{ data: unknown; error: { message: string } | null }>;
      };
    };
  };
};

async function admin(): Promise<AdminClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as AdminClient;
}

/**
 * Executa o plano em transação (a função SQL é atômica: erro → rollback total).
 * Em falha, ainda tenta o rollback explícito da versão para limpar resíduos.
 */
export async function applyMaterializationPlan(plan: MaterializationPlan): Promise<MaterializationResult> {
  const base: MaterializationResult = {
    ok: false,
    version: plan.version,
    tablePrefix: plan.tablePrefix,
    migrationHash: plan.migrationHash,
    createdTables: [],
    tableMap: plan.tableMap,
  };
  if (plan.errors.length) return { ...base, error: plan.errors.join("; ") };
  if (!plan.statements.length) return { ...base, error: "plano vazio: nenhuma tabela materializável" };

  // C6.4 — MIGRATION_WITHOUT_BACKUP: snapshot obrigatório antes do DDL.
  const { createMigrationBackup, markBackupStatus } = await import("./saas-migration-backup.server");
  try {
    await createMigrationBackup({
      projectId: plan.projectId,
      tenantId: plan.organizationId,
      version: plan.version,
      migrationHash: plan.migrationHash,
      tablePrefix: plan.tablePrefix,
    });
  } catch (e) {
    return { ...base, error: `MIGRATION_WITHOUT_BACKUP: ${(e as Error).message}` };
  }

  const sb = await admin();
  const { data, error } = await sb.rpc("nx_exec_saas_migration", {
    _project_id: plan.projectId,
    _organization_id: plan.organizationId,
    _version: plan.version,
    _migration_hash: plan.migrationHash,
    _table_prefix: plan.tablePrefix.replace(/_$/, ""),
    _statements: plan.statements,
  });

  if (error) {
    await markBackupStatus({ projectId: plan.projectId, version: plan.version, status: "failed", error: error.message });
    const { restoreSnapshot } = await import("./saas-migration-backup.server");
    const restored = await restoreSnapshot({ projectId: plan.projectId, version: plan.version, reason: error.message }).catch(() => null);
    return { ...base, error: error.message, rolledBack: Boolean(restored?.ok) };
  }
  await markBackupStatus({ projectId: plan.projectId, version: plan.version, status: "success" });
  const payload = (data ?? {}) as { created_tables?: string[] };
  return { ...base, ok: true, createdTables: payload.created_tables ?? [] };
}

export async function rollbackVersion(projectId: string, version: number): Promise<boolean> {
  const sb = await admin();
  const { error } = await sb.rpc("nx_rollback_saas_migration", { _project_id: projectId, _version: version });
  return !error;
}

export async function listSchemaVersions(projectId: string) {
  const sb = await admin();
  const { data, error } = await sb
    .from("saas_schema_versions")
    .select("id, version, migration_hash, status, created_tables, rollback_available, executed_at, error")
    .eq("project_id", projectId)
    .order("version", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Array<{
    id: string;
    version: number;
    migration_hash: string;
    status: string;
    created_tables: string[];
    rollback_available: boolean;
    executed_at: string | null;
    error: string | null;
  }>;
}

/** Materializa e registra o storage físico das entidades (modo PRO). */
export async function materializeProject(input: {
  projectId: string;
  organizationId?: string | null;
  manifest: DatabaseManifest;
  version?: number;
}): Promise<MaterializationResult> {
  const plan = buildMaterializationPlan(input);
  const result = await applyMaterializationPlan(plan);
  if (!result.ok) return result;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  for (const [logical, phys] of Object.entries(plan.tableMap)) {
    await supabaseAdmin
      .from("saas_entity_defs")
      .update({ entity_storage_type: "PHYSICAL", physical_table: phys })
      .eq("project_id", input.projectId)
      .eq("entity_key", logical);
  }
  // Storage type mudou (EAV → PHYSICAL): o Runtime cacheado ficou obsoleto.
  const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
  await invalidateBusinessRuntimeCache(input.projectId, input.projectId);
  return result;
}
