/** Verificação real (banco): organização + owner + membership + vínculo. */
export async function auditTenantProvisioningDb(args) {
    const { supabase, projectId } = args;
    const findings = [];
    const errors = [];
    let organizationId = null;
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
        const o = org;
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
        if (!proj || proj.organization_id !== o.id) {
            findings.push({
                code: "PROJECT_WITHOUT_TENANT",
                file: `ai_builder_projects.${projectId}`,
                evidence: "projeto não referencia a organização principal",
            });
        }
    }
    catch (e) {
        errors.push(e.message);
    }
    return { ok: findings.length === 0 && errors.length === 0, projectId, organizationId, findings, errors };
}
/** Verificação estrutural do spec — usada no pipeline (sem acesso ao banco). */
export function auditTenantProvisioningSpec(spec) {
    const s = (spec ?? {});
    const tp = s.tenantProvisioning;
    const findings = [];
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
