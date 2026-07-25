/**
 * C6.1 — SaaS Release Runtime (release como fonte de execução).
 *
 * O runtime público NUNCA lê o spec de desenvolvimento: resolve o projeto pelo
 * domínio ou project_id, carrega a release ativa (promovida) e entrega um
 * snapshot imutável para o Business Runtime Factory.
 *
 * Request → Domain Resolver → Active Release → Snapshot → Runtime Factory
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { getActiveRelease, type ReleaseEnvironment, type SaasReleaseRecord } from "./saas-release-engine.server";
import { createHash } from "crypto";

export type ReleaseSnapshot = {
  releaseId: string;
  projectId: string;
  tenantId: string;
  environmentId: string;
  environment: ReleaseEnvironment;
  version: number;
  buildHash: string | null;
  runtimeSignature: string;
  masterDocumentVersion: number | null;
  executableRulesVersion: string | null;
  projectionVersion: string | null;
  schemaVersion: number | null;
  frontendManifest: Record<string, unknown>;
  executableRules: unknown[];
  spec: Record<string, unknown>;
};

export type RuntimeResolution =
  | { ok: true; snapshot: ReleaseSnapshot }
  | { ok: false; code: "PROJECT_NOT_FOUND" | "NO_ACTIVE_RELEASE" | "RELEASE_WITHOUT_SNAPSHOT"; detail: string };

/** Assinatura determinística do runtime servido (para auditoria/rollback). */
export function runtimeSignature(input: {
  releaseId: string;
  buildHash: string | null;
  schemaVersion: number | null;
  rulesCount: number;
}): string {
  return createHash("sha256")
    .update(`${input.releaseId}|${input.buildHash ?? ""}|${input.schemaVersion ?? ""}|${input.rulesCount}`)
    .digest("hex")
    .slice(0, 24);
}

const asRecord = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/**
 * Carrega o snapshot imutável de uma release. O manifesto do release é a
 * fonte; o spec de desenvolvimento só é consultado como *fallback histórico*
 * quando a release foi criada antes do snapshot completo (nunca em produção).
 */
export async function loadReleaseSnapshot(args: {
  supabase: SupabaseClient;
  release: SaasReleaseRecord;
  environmentId?: string;
}): Promise<ReleaseSnapshot | null> {
  const manifest = asRecord(args.release.manifest);
  const snapshot = asRecord(manifest.snapshot);
  const frontendManifest = asRecord(snapshot.frontendManifest ?? manifest.frontendManifest ?? manifest);
  const executableRules = Array.isArray(snapshot.executableRules) ? (snapshot.executableRules as unknown[]) : [];
  const spec = asRecord(snapshot.spec);

  if (!Object.keys(frontendManifest).length && !executableRules.length) return null;

  return {
    releaseId: args.release.id,
    projectId: args.release.projectId,
    tenantId: args.release.tenantId,
    environmentId: args.environmentId ?? args.release.environment,
    environment: args.release.environment,
    version: args.release.version,
    buildHash: args.release.buildHash,
    runtimeSignature: runtimeSignature({
      releaseId: args.release.id,
      buildHash: args.release.buildHash,
      schemaVersion: args.release.schemaVersion,
      rulesCount: executableRules.length,
    }),
    masterDocumentVersion: (snapshot.masterDocumentVersion as number | null) ?? null,
    executableRulesVersion: (snapshot.executableRulesVersion as string | null) ?? null,
    projectionVersion: (snapshot.projectionVersion as string | null) ?? null,
    schemaVersion: args.release.schemaVersion,
    frontendManifest,
    executableRules,
    spec,
  };
}

/** Constrói o snapshot que será congelado dentro do release no momento do build. */
export function buildReleaseSnapshotPayload(spec: Record<string, unknown>): Record<string, unknown> {
  const frontend = asRecord(spec.frontend);
  const rules = (spec.executableRules as unknown[] | undefined) ?? (asRecord(spec.businessRules).rules as unknown[] | undefined) ?? [];
  const rulesHash = createHash("sha256").update(JSON.stringify(rules ?? [])).digest("hex").slice(0, 16);
  return {
    frontendManifest: asRecord(frontend.manifest ?? spec.frontendManifest ?? frontend),
    executableRules: rules,
    executableRulesVersion: rulesHash,
    projectionVersion: (asRecord(spec.ruleProjection).version as string | undefined) ?? rulesHash,
    masterDocumentVersion: (asRecord(spec.masterDocument).version as number | undefined) ?? null,
    databaseSchemaVersion: (asRecord(spec.materialization).version as number | undefined) ?? null,
    spec,
    frozenAt: new Date().toISOString(),
  };
}

/**
 * Resolve o runtime público a partir do project_id (ou de um domínio já
 * resolvido). Retorna erro explícito em vez de cair para o spec draft.
 */
export async function resolveRuntimeByProject(args: {
  supabase: SupabaseClient;
  projectId: string;
  environment?: ReleaseEnvironment;
  environmentId?: string;
}): Promise<RuntimeResolution> {
  const release = await getActiveRelease({
    supabase: args.supabase,
    projectId: args.projectId,
    environment: args.environment ?? "production",
  });
  if (!release) {
    return { ok: false, code: "NO_ACTIVE_RELEASE", detail: `projeto ${args.projectId} sem release promovida` };
  }
  const snapshot = await loadReleaseSnapshot({ supabase: args.supabase, release, environmentId: args.environmentId });
  if (!snapshot) {
    return { ok: false, code: "RELEASE_WITHOUT_SNAPSHOT", detail: `release v${release.version} sem snapshot imutável` };
  }
  return { ok: true, snapshot };
}

/** Resolve o runtime a partir de um hostname real (domínio Nexora ou próprio). */
export async function resolveRuntimeByHostname(args: {
  supabase: SupabaseClient;
  hostname: string;
}): Promise<RuntimeResolution> {
  const { resolveDomainRoute } = await import("./domain-runtime-router.server");
  const route = await resolveDomainRoute({ supabase: args.supabase, hostname: args.hostname });
  if (!route.ok) return { ok: false, code: "PROJECT_NOT_FOUND", detail: route.detail };

  if (route.route.activeReleaseId) {
    const { data } = await args.supabase
      .from("saas_releases")
      .select("*")
      .eq("id", route.route.activeReleaseId)
      .maybeSingle();
    if (data) {
      const r = data as Record<string, unknown>;
      const release: SaasReleaseRecord = {
        id: r.id as string,
        projectId: r.project_id as string,
        tenantId: r.tenant_id as string,
        version: r.version as number,
        environment: r.environment as ReleaseEnvironment,
        status: r.status as SaasReleaseRecord["status"],
        buildHash: (r.build_hash as string | null) ?? null,
        runtimeVersion: (r.runtime_version as string | null) ?? null,
        schemaVersion: (r.schema_version as number | null) ?? null,
        manifest: asRecord(r.manifest),
        gates: asRecord(r.gates),
        rollbackOf: (r.rollback_of as number | null) ?? null,
        createdBy: (r.created_by as string | null) ?? null,
        createdAt: r.created_at as string,
        publishedAt: (r.published_at as string | null) ?? null,
      };
      if (release.status !== "production" && release.status !== "staging") {
        return { ok: false, code: "NO_ACTIVE_RELEASE", detail: `release apontada não está promovida (${release.status})` };
      }
      const snapshot = await loadReleaseSnapshot({
        supabase: args.supabase,
        release,
        environmentId: route.route.environmentId,
      });
      if (!snapshot) return { ok: false, code: "RELEASE_WITHOUT_SNAPSHOT", detail: `release v${release.version} sem snapshot` };
      return { ok: true, snapshot };
    }
  }

  return resolveRuntimeByProject({
    supabase: args.supabase,
    projectId: route.route.projectId,
    environment: route.route.environmentId === "staging" ? "staging" : "production",
    environmentId: route.route.environmentId,
  });
}
