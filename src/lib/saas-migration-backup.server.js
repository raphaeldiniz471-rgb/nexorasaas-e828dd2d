const toBackup = (r) => ({
    id: r.id,
    projectId: r.project_id,
    version: r.version,
    status: r.status,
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
export async function createMigrationBackup(input) {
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
        .upsert({
        project_id: input.projectId,
        tenant_id: input.tenantId ?? null,
        version: input.version,
        migration_hash: input.migrationHash,
        table_prefix: input.tablePrefix,
        snapshot: snapshot,
        status: "running",
        error: null,
    }, { onConflict: "project_id,version" })
        .select("*")
        .single();
    if (error)
        throw new Error(`MIGRATION_BACKUP_FAILED: ${error.message}`);
    return toBackup(data);
}
export async function markBackupStatus(input) {
    const sb = await admin();
    await sb
        .from("saas_migration_backups")
        .update({
        status: input.status,
        error: input.error ?? null,
        restored_at: input.status === "restored" ? new Date().toISOString() : null,
    })
        .eq("project_id", input.projectId)
        .eq("version", input.version);
}
export async function getMigrationBackup(projectId, version) {
    const sb = await admin();
    const { data } = await sb
        .from("saas_migration_backups")
        .select("*")
        .eq("project_id", projectId)
        .eq("version", version)
        .maybeSingle();
    return data ? toBackup(data) : null;
}
export async function listMigrationBackups(projectId) {
    const sb = await admin();
    const { data } = await sb
        .from("saas_migration_backups")
        .select("*")
        .eq("project_id", projectId)
        .order("version", { ascending: false });
    return (data ?? []).map(toBackup);
}
/**
 * Restaura o estado anterior a partir do snapshot: reverte o mapeamento de
 * storage das entidades para a versão anterior sem destruir dados.
 * A remoção física só ocorre para tabelas criadas pela migração falha e
 * apenas quando o snapshot confirma que elas não existiam antes.
 */
export async function restoreSnapshot(input) {
    const backup = await getMigrationBackup(input.projectId, input.version);
    if (!backup)
        return { ok: false, restoredEntities: 0, droppedTables: [], detail: "ROLLBACK_WITHOUT_SNAPSHOT" };
    const sb = await admin();
    const snapshot = backup.snapshot;
    const previousTables = new Set((snapshot.schemaVersions ?? [])
        .filter((v) => v.version < input.version)
        .flatMap((v) => v.created_tables ?? []));
    const { data: current } = await sb
        .from("saas_schema_versions")
        .select("created_tables")
        .eq("project_id", input.projectId)
        .eq("version", input.version)
        .maybeSingle();
    const createdNow = (current?.created_tables ?? []).filter((t) => !previousTables.has(t));
    let restored = 0;
    for (const e of snapshot.entities ?? []) {
        const { error } = await sb
            .from("saas_entity_defs")
            .update({ entity_storage_type: e.entity_storage_type, physical_table: e.physical_table })
            .eq("project_id", input.projectId)
            .eq("entity_key", e.entity_key);
        if (!error)
            restored += 1;
    }
    // Restauração reescreve a fonte-de-runtime do projeto.
    const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
    await invalidateBusinessRuntimeCache(input.projectId, input.projectId);
    let dropped = [];
    if (createdNow.length) {
        const { rollbackVersion } = await import("./saas-migration-engine.server");
        const ok = await rollbackVersion(input.projectId, input.version);
        if (ok)
            dropped = createdNow;
    }
    await markBackupStatus({ projectId: input.projectId, version: input.version, status: "restored" });
    return {
        ok: true,
        restoredEntities: restored,
        droppedTables: dropped,
        detail: `snapshot v${input.version} restaurado (${input.reason})`,
    };
}
