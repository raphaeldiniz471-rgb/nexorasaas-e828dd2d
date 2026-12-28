/**
 * AUTH INTEGRITY GATE.
 *
 * Detecta contas inconsistentes após cadastro/login:
 * - usuário sem profile
 * - usuário sem organização (tenant)
 * - usuário sem saas_user
 * - organização sem owner
 * - membro sem role
 *
 * Consultado pelo production readiness (bloco AUTH).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

type Supa = SupabaseClient<any, any, any>;

export type AuthIntegrityCode =
  | "USER_WITHOUT_PROFILE"
  | "USER_WITHOUT_TENANT"
  | "USER_WITHOUT_SAAS_USER"
  | "ORGANIZATION_WITHOUT_OWNER"
  | "MEMBER_WITHOUT_ROLE";

export type AuthIntegrityFinding = { code: AuthIntegrityCode; subject: string; evidence: string };

export type AuthIntegrityAudit = { ok: boolean; findings: AuthIntegrityFinding[] };

/** Audita a integridade da identidade de um usuário autenticado. */
export async function auditAuthIdentity(supabase: Supa, userId: string): Promise<AuthIntegrityAudit> {
  const findings: AuthIntegrityFinding[] = [];

  const { data: profile } = await supabase.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (!profile) findings.push({ code: "USER_WITHOUT_PROFILE", subject: userId, evidence: "profiles ausente" });

  const { data: membership } = await supabase
    .from("organization_members")
    .select("id, role, organization_id, saas_user_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (!membership) {
    findings.push({ code: "USER_WITHOUT_TENANT", subject: userId, evidence: "organization_members ausente" });
    return { ok: false, findings };
  }

  const m = membership as { id: string; role: string | null; organization_id: string; saas_user_id: string | null };
  if (!m.role) findings.push({ code: "MEMBER_WITHOUT_ROLE", subject: m.id, evidence: "role nulo" });
  if (!m.saas_user_id) findings.push({ code: "USER_WITHOUT_SAAS_USER", subject: userId, evidence: "saas_user_id nulo" });

  const { data: org } = await supabase
    .from("organizations")
    .select("id, owner_id")
    .eq("id", m.organization_id)
    .maybeSingle();
  if (!org || !(org as { owner_id?: string }).owner_id) {
    findings.push({ code: "ORGANIZATION_WITHOUT_OWNER", subject: m.organization_id, evidence: "owner_id ausente" });
  }

  return { ok: findings.length === 0, findings };
}
