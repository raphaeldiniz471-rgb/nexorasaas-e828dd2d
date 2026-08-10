/**
 * C6.4 — Migration Backup & Restore.
 *
 * Nenhuma migração roda sem snapshot prévio. O rollback deixa de ser
 * destrutivo: em vez de `drop table`, restauramos o snapshot registrado.
 *
 * Estados: pending → running → success | failed → rollback_ready → restored
 */
export type BackupStatus = "pending" | "running" | "success" | "failed" | "rollback_ready" | "restored";

export type MigrationBackup = {
  id: string;
  projectId: string;
  version: number;
  status: BackupStatus;
  migrationHash: string | null;
  tablePrefix: string | null;
  snapshot: Record<string, unknown>;
  error: string | null;
};

type Row = {
  id: string;
  project_id: string;
  version: number;
  status: string;
  migration_hash: string | null;
  table_prefix: string | null;
  snapshot: Record<string, unknown> | null;
  error: string | null;
};

const toBackup = (r: Row): MigrationBackup => ({
  id: r.id,
  projectId: r.project_id,
  version: r.version,
  status: r.status as BackupStatus,
  migrationHash: r.migration_hash,
  tablePrefix: r.table_prefix,
  snapshot: r.snapshot ?? {},
  error: r.error,
});

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/**
 * Registra o snapshot do estado atual (tabelas físicas + versões aplicadas)
 * ANTES de executar qualquer DDL.
 */
export async function createMigrationBackup(input: {
  projectId: string;
  tenantId?: string | null;
  version: number;
  migrationHash: string;
  tablePrefix: string;
}): Promise<MigrationBackup> {
  const sb = await admin();
  const { data: versions } = await sb
    .from("saas_schema_versions")
    .select("version, migration_hash, created_tables, status, table_prefix")
    .eq("project_id", input.projectId)
    .order("version", { ascending: false });

  const { data: entities } = await sb
    .from("saas_entity_defs")
    .select("entity_key, entity_storage_type, physical_table")
    .eq("project_id", input.projectId);

  const snapshot = {
    takenAt: new Date().toISOString(),
    schemaVersions: versions ?? [],
    entities: entities ?? [],
    previousVersion: (versions ?? [])[0] ?? null,
  };

  const { data, error } = await sb
    .from("saas_migration_backups")
    .upsert(
      {
        project_id: input.projectId,
        tenant_id: input.tenantId ?? null,
        version: input.version,
        migration_hash: input.migrationHash,
        table_prefix: input.tablePrefix,
        snapshot: snapshot as never,
        status: "running",
        error: null,
      } as never,
      { onConflict: "project_id,version" },
    )
    .select("*")
    .single();
  if (error) throw new Error(`MIGRATION_BACKUP_FAILED: ${error.message}`);
  return toBackup(data as unknown as Row);
}

export async function markBackupStatus(input: {
  projectId: string;
  version: number;
  status: BackupStatus;
  error?: string | null;
}): Promise<void> {
  const sb = await admin();
  await sb
    .from("saas_migration_backups")
    .update({
      status: input.status,
      error: input.error ?? null,
      restored_at: input.status === "restored" ? new Date().toISOString() : null,
    } as never)
    .eq("project_id", input.projectId)
    .eq("version", input.version);
}

export async function getMigrationBackup(projectId: string, version: number): Promise<MigrationBackup | null> {
  const sb = await admin();
  const { data } = await sb
    .from("saas_migration_backups")
    .select("*")
    .eq("project_id", projectId)
    .eq("version", version)
    .maybeSingle();
  return data ? toBackup(data as unknown as Row) : null;
}

export async function listMigrationBackups(projectId: string): Promise<MigrationBackup[]> {
  const sb = await admin();
  const { data } = await sb
    .from("saas_migration_backups")
    .select("*")
    .eq("project_id", projectId)
    .order("version", { ascending: false });
  return ((data ?? []) as unknown as Row[]).map(toBackup);
}

/**
 * Restaura o estado anterior a partir do snapshot: reverte o mapeamento de
 * storage das entidades para a versão anterior sem destruir dados.
 * A remoção física só ocorre para tabelas criadas pela migração falha e
 * apenas quando o snapshot confirma que elas não existiam antes.
 */
export async function restoreSnapshot(input: {
  projectId: string;
  version: number;
  reason: string;
}): Promise<{ ok: boolean; restoredEntities: number; droppedTables: string[]; detail: string }> {
  const backup = await getMigrationBackup(input.projectId, input.version);
  if (!backup) return { ok: false, restoredEntities: 0, droppedTables: [], detail: "ROLLBACK_WITHOUT_SNAPSHOT" };

  const sb = await admin();
  const snapshot = backup.snapshot as {
    entities?: Array<{ entity_key: string; entity_storage_type: string; physical_table: string | null }>;
    schemaVersions?: Array<{ version: number; created_tables: string[] }>;
  };

  const previousTables = new Set(
    (snapshot.schemaVersions ?? [])
      .filter((v) => v.version < input.version)
      .flatMap((v) => v.created_tables ?? []),
  );

  const { data: current } = await sb
    .from("saas_schema_versions")
    .select("created_tables")
    .eq("project_id", input.projectId)
    .eq("version", input.version)
    .maybeSingle();
  const createdNow = ((current as { created_tables?: string[] } | null)?.created_tables ?? []).filter(
    (t) => !previousTables.has(t),
  );

  let restored = 0;
  for (const e of snapshot.entities ?? []) {
    const { error } = await sb
      .from("saas_entity_defs")
      .update({ entity_storage_type: e.entity_storage_type, physical_table: e.physical_table })
      .eq("project_id", input.projectId)
      .eq("entity_key", e.entity_key);
    if (!error) restored += 1;
  }
  // Restauração reescreve a fonte-de-runtime do projeto.
  const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
  await invalidateBusinessRuntimeCache(input.projectId, input.projectId);

  let dropped: string[] = [];
  if (createdNow.length) {
    const { rollbackVersion } = await import("./saas-migration-engine.server");
    const ok = await rollbackVersion(input.projectId, input.version);
    if (ok) dropped = createdNow;
  }

  await markBackupStatus({ projectId: input.projectId, version: input.version, status: "restored" });
  return {
    ok: true,
    restoredEntities: restored,
    droppedTables: dropped,
    detail: `snapshot v${input.version} restaurado (${input.reason})`,
  };
}
