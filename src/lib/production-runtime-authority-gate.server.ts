/**
 * C6.7 — Production Runtime Authority Gate.
 *
 * Bloqueia entrega quando o runtime de produção não é derivado de uma release
 * imutável, quando domínio/staging/migração/rollback/health não cumprem o
 * contrato de produção. Não altera Business Runtime — apenas audita.
 *
 * Códigos:
 *  RUNTIME_USING_DRAFT | DOMAIN_WITHOUT_RELEASE | STAGING_USING_PRODUCTION_DATA
 *  MIGRATION_WITHOUT_BACKUP | ROLLBACK_WITHOUT_SNAPSHOT | DEPLOY_WITHOUT_HEALTH_CHECK
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { join } from "path";

export type ProductionAuthorityFinding = { code: string; detail: string };
export type ProductionAuthorityResult = {
  ok: boolean;
  findings: ProductionAuthorityFinding[];
  answers: Record<string, boolean>;
};

const LIB = join(process.cwd(), "src", "lib");
const read = (f: string): string => {
  try {
    return readFileSync(join(LIB, f), "utf8");
  } catch {
    return "";
  }
};

/**
 * Auditoria estática (roda no pipeline, sem banco): garante que a arquitetura
 * C6 existe e está cabeada — release runtime, domain router, sandbox,
 * backup de migração, restore e autoridade de promoção.
 */
export function auditProductionRuntimeAuthorityStatic(): ProductionAuthorityResult {
  const findings: ProductionAuthorityFinding[] = [];
  const fail = (code: string, detail: string) => findings.push({ code, detail });

  const releaseRuntime = read("saas-release-runtime.server.ts");
  const domainRouter = read("domain-runtime-router.server.ts");
  const envEngine = read("saas-environment-engine.server.ts");
  const migrationEngine = read("saas-migration-engine.server.ts");
  const backup = read("saas-migration-backup.server.ts");
  const authority = read("saas-promotion-authority.server.ts");
  const pipeline = read("saas-deployment-pipeline.server.ts");

  const runtimeFromRelease =
    releaseRuntime.includes("getActiveRelease") && releaseRuntime.includes("RELEASE_WITHOUT_SNAPSHOT");
  if (!runtimeFromRelease) fail("RUNTIME_USING_DRAFT", "runtime público não resolve release promovida");

  const domainOk = domainRouter.includes("active_release_id") && domainRouter.includes("DOMAIN_ALREADY_BOUND");
  if (!domainOk) fail("DOMAIN_WITHOUT_RELEASE", "domain router sem vínculo exclusivo domínio → release");

  const stagingOk = envEngine.includes("cloneSandboxEnvironment") && envEngine.includes("assertEnvironmentIsolation");
  if (!stagingOk) fail("STAGING_USING_PRODUCTION_DATA", "sandbox/staging sem isolamento de ambiente");

  const backupOk = migrationEngine.includes("createMigrationBackup") && backup.includes("restoreSnapshot");
  if (!backupOk) fail("MIGRATION_WITHOUT_BACKUP", "migração executa DDL sem snapshot prévio");

  const restoreOk = backup.includes("ROLLBACK_WITHOUT_SNAPSHOT");
  if (!restoreOk) fail("ROLLBACK_WITHOUT_SNAPSHOT", "restore não valida existência do snapshot");

  const healthOk = pipeline.includes("monitorRelease") && authority.includes("requireApproval");
  if (!healthOk) fail("DEPLOY_WITHOUT_HEALTH_CHECK", "promoção sem health check ou sem autoridade de aprovação");

  return {
    ok: findings.length === 0,
    findings,
    answers: {
      runtime_from_release: runtimeFromRelease,
      domain_bound_to_release: domainOk,
      staging_isolated: stagingOk,
      migration_backup: backupOk,
      restore_snapshot: restoreOk,
      health_and_approval: healthOk,
    },
  };
}

/** Auditoria operacional (com banco): estado real do projeto publicado. */
export async function auditProductionRuntimeAuthority(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId?: string | null;
  requireDomain?: boolean;
}): Promise<ProductionAuthorityResult> {
  const base = auditProductionRuntimeAuthorityStatic();
  const findings = [...base.findings];
  const answers = { ...base.answers };
  const fail = (code: string, detail: string) => findings.push({ code, detail });

  const { data: releases } = await args.supabase
    .from("saas_releases")
    .select("id, version, status, manifest")
    .eq("project_id", args.projectId)
    .eq("status", "production")
    .order("version", { ascending: false })
    .limit(1);
  const prod = (releases ?? [])[0] as { id: string; version: number; manifest: Record<string, unknown> | null } | undefined;
  answers.has_production_release = Boolean(prod);

  if (prod) {
    const snapshot = (prod.manifest ?? {}).snapshot as Record<string, unknown> | undefined;
    if (!snapshot) fail("RUNTIME_USING_DRAFT", `release v${prod.version} sem snapshot congelado`);
    answers.production_snapshot = Boolean(snapshot);
  }

  const { data: routes } = await args.supabase
    .from("saas_domain_routes")
    .select("domain, active_release_id, status")
    .eq("project_id", args.projectId);
  const list = (routes ?? []) as Array<{ domain: string; active_release_id: string | null; status: string }>;
  const orphan = list.filter((r) => r.status !== "disabled" && !r.active_release_id);
  if (orphan.length) fail("DOMAIN_WITHOUT_RELEASE", orphan.map((r) => r.domain).join(", "));
  if (args.requireDomain && !list.length) fail("DOMAIN_WITHOUT_RELEASE", "nenhum domínio vinculado ao projeto");
  answers.domains_bound = orphan.length === 0;

  const { data: health } = await args.supabase
    .from("saas_health_checks")
    .select("id, status, created_at")
    .eq("project_id", args.projectId)
    .order("created_at", { ascending: false })
    .limit(1);
  const lastHealth = (health ?? [])[0] as { status: string } | undefined;
  if (prod && !lastHealth) fail("DEPLOY_WITHOUT_HEALTH_CHECK", "release em produção sem health check registrado");
  answers.health_checked = Boolean(lastHealth);

  const { data: schema } = await args.supabase
    .from("saas_schema_versions")
    .select("version, status")
    .eq("project_id", args.projectId)
    .order("version", { ascending: false })
    .limit(1);
  const lastSchema = (schema ?? [])[0] as { version: number; status: string } | undefined;
  if (lastSchema) {
    const { data: bk } = await args.supabase
      .from("saas_migration_backups")
      .select("version, status")
      .eq("project_id", args.projectId)
      .eq("version", lastSchema.version)
      .maybeSingle();
    if (!bk) fail("MIGRATION_WITHOUT_BACKUP", `migração v${lastSchema.version} sem snapshot registrado`);
    answers.migration_backed_up = Boolean(bk);
  }

  return { ok: findings.length === 0, findings, answers };
}
