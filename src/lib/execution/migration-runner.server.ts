/**
 * NEXORA EXECUTION ENGINE V1 — MIGRATION RUNNER REAL.
 *
 * Executa o SQL derivado do contrato contra o PostgreSQL real, em schema
 * isolado por aplicação (app_<id>). Registra histórico, impede duplicação por
 * checksum e valida a estrutura efetivamente criada.
 */
import type { ApplicationContract } from "./contract";
import { generateMigration, validateMigrationSql } from "./sql-generator";
import { step, recordExecutionStep, type ExecutionContextIds, type ExecutionStepResult } from "./execution-record.server";

export type MigrationOutcome = {
  status: "APPLIED" | "ALREADY_APPLIED" | "FAILED" | "SKIPPED";
  schema: string;
  migrationName: string;
  checksum: string;
  sql: string;
  executionTimeMs: number;
  error?: string;
  createdTables: string[];
};

export async function runApplicationMigrations(
  contract: ApplicationContract,
  ids: ExecutionContextIds,
  opts: { execute?: boolean; extraSql?: string[] } = {},
): Promise<{ outcome: MigrationOutcome; step: ExecutionStepResult }> {
  const startedAt = new Date().toISOString();
  const schema = contract.metadata.schema;
  const generated = generateMigration(contract);
  // SQL das Domain Rules (emitters conhecidos) entra na MESMA migration.
  const extras = (opts.extraSql ?? []).filter(Boolean);
  const migration = extras.length
    ? {
        ...generated,
        sql: `${generated.sql}\n\n-- DOMAIN RULES\n${extras.join("\n")}`,
        checksum: `${generated.checksum}_rules${extras.length}`,
      }
    : generated;
  const validation = validateMigrationSql(migration.sql);

  const base: MigrationOutcome = {
    status: "FAILED",
    schema,
    migrationName: migration.name,
    checksum: migration.checksum,
    sql: migration.sql,
    executionTimeMs: 0,
    createdTables: [],
  };

  if (!validation.ok) {
    const outcome = { ...base, error: validation.errors.join(" | ") };
    const s = step("migration", "FAILED", {
      stderr: outcome.error,
      diagnostics: validation.errors.map((message) => ({ message, category: "DATABASE_ERROR" as const })),
    }, startedAt);
    await recordExecutionStep(ids, s);
    return { outcome, step: s };
  }

  if (opts.execute === false) {
    const outcome = { ...base, status: "SKIPPED" as const };
    const s = step("migration", "SKIPPED", { stdout: "execução de migration desabilitada para esta run" }, startedAt);
    return { outcome, step: s };
  }

  const t0 = Date.now();
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const existing = await supabaseAdmin
      .from("application_migrations")
      .select("id,status")
      .eq("application_id", ids.applicationId)
      .eq("checksum", migration.checksum)
      .maybeSingle();

    if (existing.data && (existing.data as any).status === "APPLIED") {
      const outcome = { ...base, status: "ALREADY_APPLIED" as const, executionTimeMs: Date.now() - t0 };
      const s = step("migration", "PASSED", { stdout: `migration ${migration.name} já aplicada (checksum ${migration.checksum})` }, startedAt);
      await recordExecutionStep(ids, s);
      return { outcome, step: s };
    }

    await supabaseAdmin.from("application_migrations").upsert(
      {
        application_id: ids.applicationId,
        project_id: ids.projectId,
        user_id: ids.userId ?? null,
        trace_id: ids.traceId,
        migration_name: migration.name,
        checksum: migration.checksum,
        sql_text: migration.sql,
        status: "RUNNING",
      } as any,
      { onConflict: "application_id,checksum" } as any,
    );

    const applied = await supabaseAdmin.rpc("nexora_apply_application_migration" as any, {
      _schema: schema,
      _sql: migration.sql,
    } as any);

    if (applied.error) throw new Error(applied.error.message);

    const described = await supabaseAdmin.rpc("nexora_describe_application_schema" as any, { _schema: schema } as any);
    const createdTables = described.data && typeof described.data === "object" ? Object.keys(described.data as any) : [];

    const missing = contract.entities.map((e) => e.name).filter((t) => !createdTables.includes(t));
    const executionTimeMs = Date.now() - t0;

    if (missing.length) {
      await supabaseAdmin
        .from("application_migrations")
        .update({ status: "FAILED", error: `estrutura ausente: ${missing.join(", ")}`, execution_time: executionTimeMs } as any)
        .eq("application_id", ids.applicationId)
        .eq("checksum", migration.checksum);
      const outcome = { ...base, error: `MIGRATION_VERIFY: tabelas ausentes ${missing.join(", ")}`, executionTimeMs, createdTables };
      const s = step("migration", "FAILED", {
        stderr: outcome.error,
        diagnostics: [{ message: outcome.error!, category: "DATABASE_ERROR" }],
      }, startedAt);
      await recordExecutionStep(ids, s);
      return { outcome, step: s };
    }

    await supabaseAdmin
      .from("application_migrations")
      .update({ status: "APPLIED", applied_at: new Date().toISOString(), execution_time: executionTimeMs, error: null } as any)
      .eq("application_id", ids.applicationId)
      .eq("checksum", migration.checksum);

    const outcome: MigrationOutcome = { ...base, status: "APPLIED", executionTimeMs, createdTables };
    const s = step("migration", "PASSED", { stdout: `schema ${schema}: ${createdTables.join(", ")}`, exitCode: 0 }, startedAt);
    await recordExecutionStep(ids, s);
    return { outcome, step: s };
  } catch (e) {
    const executionTimeMs = Date.now() - t0;
    const message = (e as Error).message;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("application_migrations")
        .update({ status: "FAILED", error: message, execution_time: executionTimeMs } as any)
        .eq("application_id", ids.applicationId)
        .eq("checksum", migration.checksum);
    } catch {
      /* ignore */
    }
    const outcome = { ...base, error: message, executionTimeMs };
    const s = step("migration", "FAILED", {
      stderr: message,
      diagnostics: [{ message, category: "DATABASE_ERROR" }],
    }, startedAt);
    await recordExecutionStep(ids, s);
    return { outcome, step: s };
  }
}

/** Rollback quando tecnicamente possível: derruba o schema isolado da app. */
export async function rollbackApplicationSchema(contract: ApplicationContract): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const res = await supabaseAdmin.rpc("nexora_apply_application_migration" as any, {
      _schema: contract.metadata.schema,
      _sql: `DROP SCHEMA IF EXISTS ${contract.metadata.schema} CASCADE;`,
    } as any);
    return !res.error;
  } catch {
    return false;
  }
}
