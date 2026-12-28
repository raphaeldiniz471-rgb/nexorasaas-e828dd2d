/**
 * C6.3 — SaaS Environment Engine (staging isolado).
 *
 * Ambientes são físicos no runtime: `environment_id` acompanha tenant_id em
 * todos os dados dos SaaS gerados. Staging/sandbox NUNCA reutiliza dados de
 * produção — o clone copia apenas estrutura e usuários sintéticos de teste.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { logOperation } from "./saas-release-engine.server";

export type EnvironmentKind = "production" | "staging" | "sandbox";

export type SaasEnvironment = {
  id: string;
  projectId: string;
  tenantId: string;
  kind: EnvironmentKind;
  environmentId: string;
  isSandbox: boolean;
  sourceEnvironmentId: string | null;
  metadata: Record<string, unknown>;
};

type Row = {
  id: string;
  project_id: string;
  tenant_id: string;
  kind: string;
  environment_key: string;
  is_sandbox: boolean;
  source_environment_id: string | null;
  metadata: Record<string, unknown> | null;
};

const toEnv = (r: Row): SaasEnvironment => ({
  id: r.id,
  projectId: r.project_id,
  tenantId: r.tenant_id,
  kind: r.kind as EnvironmentKind,
  environmentId: r.environment_key,
  isSandbox: r.is_sandbox,
  sourceEnvironmentId: r.source_environment_id,
  metadata: r.metadata ?? {},
});

export async function ensureEnvironment(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  kind: EnvironmentKind;
  environmentId?: string;
  isSandbox?: boolean;
  metadata?: Record<string, unknown>;
}): Promise<SaasEnvironment> {
  const key = args.environmentId ?? args.kind;
  const { data: existing } = await args.supabase
    .from("saas_environments")
    .select("*")
    .eq("project_id", args.projectId)
    .eq("environment_key", key)
    .maybeSingle();
  if (existing) return toEnv(existing as Row);

  const { data, error } = await args.supabase
    .from("saas_environments")
    .insert({
      project_id: args.projectId,
      tenant_id: args.tenantId,
      kind: args.kind,
      environment_key: key,
      is_sandbox: args.isSandbox ?? args.kind !== "production",
      metadata: (args.metadata ?? {}) as never,
    } as never)
    .select("*")
    .single();
  if (error) throw new Error(`ENVIRONMENT_CREATE_FAILED: ${error.message}`);
  return toEnv(data as Row);
}

export async function listEnvironments(args: {
  supabase: SupabaseClient;
  projectId: string;
}): Promise<SaasEnvironment[]> {
  const { data } = await args.supabase
    .from("saas_environments")
    .select("*")
    .eq("project_id", args.projectId)
    .order("created_at", { ascending: true });
  return ((data ?? []) as Row[]).map(toEnv);
}

export type SandboxResult = {
  environment: SaasEnvironment;
  sandboxTenantId: string;
  users: number;
  copiedRecords: 0;
};

/**
 * Cria um ambiente sandbox isolado: tenant próprio, usuários de teste e banco
 * lógico vazio. Nenhum dado real de produção é copiado (por contrato).
 */
export async function cloneSandboxEnvironment(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  label?: string;
  actorId?: string | null;
}): Promise<SandboxResult> {
  const suffix = Date.now().toString(36);
  const envKey = `sandbox-${suffix}`;

  // Tenant sandbox dedicado (isolamento total das políticas de produção).
  const { data: org } = await args.supabase
    .from("organizations")
    .select("name, owner_id")
    .eq("id", args.tenantId)
    .maybeSingle();
  const owner = (org as { name?: string; owner_id?: string } | null) ?? {};

  const { data: sandboxOrg, error: orgErr } = await args.supabase
    .from("organizations")
    .insert({
      project_id: args.projectId,
      owner_id: owner.owner_id ?? args.actorId ?? null,
      name: `${owner.name ?? "SaaS"} — Sandbox`,
      slug: `sandbox-${args.projectId.replace(/-/g, "").slice(0, 10)}-${suffix}`,
      is_primary: false,
      settings: { kind: "sandbox", source_tenant: args.tenantId } as never,
    } as never)
    .select("id")
    .single();
  if (orgErr) throw new Error(`SANDBOX_TENANT_FAILED: ${orgErr.message}`);
  const sandboxTenantId = (sandboxOrg as { id: string }).id;

  const environment = await ensureEnvironment({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: sandboxTenantId,
    kind: "sandbox",
    environmentId: envKey,
    isSandbox: true,
    metadata: { label: args.label ?? "sandbox", sourceTenantId: args.tenantId },
  });

  // Usuários sandbox: identidades sintéticas, sem vínculo com usuários reais.
  const sandboxUsers = [
    { email: `owner+${suffix}@sandbox.local`, name: "Sandbox Owner", role: "owner" },
    { email: `admin+${suffix}@sandbox.local`, name: "Sandbox Admin", role: "admin" },
  ];
  let created = 0;
  for (const u of sandboxUsers) {
    const { error } = await args.supabase.from("saas_users").insert({
      organization_id: sandboxTenantId,
      email: u.email,
      name: u.name,
      // status NÃO é definido aqui: estado é autoridade do banco/Runtime.
      environment_id: envKey,
      metadata: { origin: "sandbox_clone", role: u.role } as never,
    } as never);
    if (!error) created += 1;
  }

  await args.supabase.rpc("saas_seed_default_roles", { _org_id: sandboxTenantId });

  await logOperation({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: args.tenantId,
    operation: "deploy_completed",
    status: "info",
    message: `sandbox criado (${envKey})`,
    metadata: { sandboxTenantId, users: created, dataCopied: false },
    actorId: args.actorId ?? null,
  });

  return { environment, sandboxTenantId, users: created, copiedRecords: 0 };
}

/** Verifica se um ambiente não-produção está lendo dados de produção. */
export async function assertEnvironmentIsolation(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  environmentId: string;
}): Promise<{ ok: boolean; detail: string }> {
  if (args.environmentId === "production") return { ok: true, detail: "produção" };
  const { count } = await args.supabase
    .from("saas_records")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", args.tenantId)
    .eq("environment_id", "production");
  const leaked = count ?? 0;
  return leaked > 0
    ? { ok: false, detail: `${leaked} registros de produção visíveis no ambiente ${args.environmentId}` }
    : { ok: true, detail: `ambiente ${args.environmentId} isolado` };
}
