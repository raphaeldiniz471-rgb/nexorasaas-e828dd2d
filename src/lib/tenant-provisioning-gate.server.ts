/**
 * C1.1 — Tenant Provisioning Gate.
 *
 * Bloqueia entrega de qualquer SaaS sem tenant principal provisionado.
 *
 * Dois modos:
 *  - `auditTenantProvisioningDb` — verificação real no banco (organization,
 *    owner, membership, vínculo com o projeto).
 *  - `auditTenantProvisioningSpec` — verificação estrutural do spec, usada
 *    pelo pipeline (que roda antes/independente de persistência).
 *
 * Códigos bloqueantes:
 * - PROJECT_WITHOUT_TENANT
 * - TENANT_WITHOUT_OWNER
 * - ORGANIZATION_WITHOUT_MEMBERSHIP
 * - SAAS_READY_WITHOUT_TENANT
 */
import type { SupabaseClient } from "@supabase/supabase-js";

type Supa = SupabaseClient<any, any, any>;

export type TenantProvisioningFinding = {
  code:
    | "PROJECT_WITHOUT_TENANT"
    | "TENANT_WITHOUT_OWNER"
    | "ORGANIZATION_WITHOUT_MEMBERSHIP"
    | "SAAS_READY_WITHOUT_TENANT";
  file: string;
  evidence: string;
};

export type TenantProvisioningAudit = {
  ok: boolean;
  projectId: string | null;
  organizationId: string | null;
  findings: TenantProvisioningFinding[];
  errors: string[];
};

/** Verificação real (banco): organização + owner + membership + vínculo. */
export async function auditTenantProvisioningDb(args: {
  supabase: Supa;
  projectId: string;
}): Promise<TenantProvisioningAudit> {
  const { supabase, projectId } = args;
  const findings: TenantProvisioningFinding[] = [];
  const errors: string[] = [];
  let organizationId: string | null = null;

  try {
    const { data: org } = await supabase
      .from("organizations")
      .select("id, owner_id")
      .eq("project_id", projectId)
      .eq("is_primary", true)
      .maybeSingle();

    if (!org) {
      findings.push({
        code: "PROJECT_WITHOUT_TENANT",
        file: `ai_builder_projects.${projectId}`,
        evidence: "nenhuma organização principal vinculada ao projeto",
      });
      return { ok: false, projectId, organizationId: null, findings, errors };
    }

    const o = org as { id: string; owner_id: string | null };
    organizationId = o.id;

    if (!o.owner_id) {
      findings.push({
        code: "TENANT_WITHOUT_OWNER",
        file: `organizations.${o.id}`,
        evidence: "organização sem owner_id",
      });
    }

    const { data: mem } = await supabase
      .from("organization_members")
      .select("id, role")
      .eq("organization_id", o.id)
      .eq("user_id", o.owner_id ?? "")
      .maybeSingle();

    if (!mem) {
      findings.push({
        code: "ORGANIZATION_WITHOUT_MEMBERSHIP",
        file: `organization_members.${o.id}`,
        evidence: "owner sem membership na própria organização",
      });
    }

    const { data: proj } = await supabase
      .from("ai_builder_projects")
      .select("organization_id")
      .eq("id", projectId)
      .maybeSingle();

    if (!proj || (proj as { organization_id: string | null }).organization_id !== o.id) {
      findings.push({
        code: "PROJECT_WITHOUT_TENANT",
        file: `ai_builder_projects.${projectId}`,
        evidence: "projeto não referencia a organização principal",
      });
    }
  } catch (e) {
    errors.push((e as Error).message);
  }

  return { ok: findings.length === 0 && errors.length === 0, projectId, organizationId, findings, errors };
}

/** Verificação estrutural do spec — usada no pipeline (sem acesso ao banco). */
export function auditTenantProvisioningSpec(spec: unknown): TenantProvisioningAudit {
  const s = (spec ?? {}) as {
    tenantProvisioning?: { organizationId?: string; ownerId?: string; ownerMembershipId?: string; projectId?: string };
    projectId?: string;
  };
  const tp = s.tenantProvisioning;
  const findings: TenantProvisioningFinding[] = [];

  if (!tp || !tp.organizationId) {
    findings.push({
      code: "SAAS_READY_WITHOUT_TENANT",
      file: "spec.tenantProvisioning",
      evidence: "spec entregue sem tenant provisionado (organizationId ausente)",
    });
    return { ok: false, projectId: tp?.projectId ?? s.projectId ?? null, organizationId: null, findings, errors: [] };
  }
  if (!tp.ownerId) {
    findings.push({
      code: "TENANT_WITHOUT_OWNER",
      file: "spec.tenantProvisioning",
      evidence: "tenant sem ownerId",
    });
  }
  if (!tp.ownerMembershipId) {
    findings.push({
      code: "ORGANIZATION_WITHOUT_MEMBERSHIP",
      file: "spec.tenantProvisioning",
      evidence: "tenant sem membership do owner",
    });
  }

  return {
    ok: findings.length === 0,
    projectId: tp.projectId ?? s.projectId ?? null,
    organizationId: tp.organizationId,
    findings,
    errors: [],
  };
}
